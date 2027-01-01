import json
import secrets
from django.core.serializers.json import DjangoJSONEncoder
from dataclasses import dataclass

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import transaction

from .models import IdempotencyKey, WalletLedger


@dataclass
class FeeQuote:
    raw_total_fee: int
    unlock_credit: int
    total_fee: int
    hold_amount: int
    balance_due: int


def compute_fee_quote(*, kind: str, viewing_fee: int, nightly_rate: int, cleaning_fee: int, unlock_fee: int, unlock_paid: bool) -> FeeQuote:
    """Server-authoritative mirror of mockAdapter.booking.computeFeeQuote."""
    is_airbnb = kind in ("stay", "airbnb")
    raw_total = (nightly_rate or 0) + (cleaning_fee or 0) if is_airbnb else (viewing_fee or 0)
    unlock_credit = min(unlock_fee, raw_total) if (not is_airbnb and unlock_paid and unlock_fee > 0) else 0
    total_fee = max(0, raw_total - unlock_credit)
    if is_airbnb:
        hold_amount = round(total_fee * settings.NEXA_RULES["AIRBNB_HOLD_RATE"])
    else:
        hold_amount = min(settings.NEXA_RULES["MAX_VIEWING_HOLD"], total_fee)
    balance_due = max(0, total_fee - hold_amount)
    return FeeQuote(raw_total, unlock_credit, total_fee, hold_amount, balance_due)


def generate_one_time_code() -> tuple[str, str]:
    raw = f"{secrets.randbelow(1_000_000):06d}"
    return raw, make_password(raw)


class PaymentProviderAdapter:
    """Clean boundary for future licensed payment provider (IntaSend/M-Pesa) after EARB clearance."""

    def get_balance(self, user) -> int:
        last = WalletLedger.objects.filter(user=user).order_by("-created_at").first()
        if last:
            return last.balance_after
        if settings.ENABLE_DEMO_WALLET:
            entry = WalletLedger.objects.create(
                user=user,
                entry_type="seed",
                amount=settings.DEMO_WALLET_START_BALANCE,
                balance_after=settings.DEMO_WALLET_START_BALANCE,
                reference=f"seed:{user.id}",
                note="Prototype demo balance (no live money)",
            )
            return entry.balance_after
        return 0

    def post_entry(self, *, user, entry_type: str, amount: int, reference: str, note: str = "") -> WalletLedger:
        """Must be called inside transaction.atomic(). Uses row locking to prevent race conditions."""
        last = WalletLedger.objects.select_for_update().filter(user=user).order_by("-created_at").first()
        current = last.balance_after if last else self.get_balance(user)
        new_balance = current + amount
        if new_balance < 0:
            raise ValueError("Insufficient wallet balance.")
        return WalletLedger.objects.create(
            user=user,
            entry_type=entry_type,
            amount=amount,
            balance_after=new_balance,
            reference=reference,
            note=note,
        )


payment_adapter = PaymentProviderAdapter()


def get_cached_idempotent_response(user, key: str, endpoint: str):
    if not key:
        return None
    return IdempotencyKey.objects.filter(user=user, key=key, endpoint=endpoint).first()


def save_idempotent_response(user, key: str, endpoint: str, status_code: int, body: dict):
    if not key:
        return
    safe_body = json.loads(json.dumps(body, cls=DjangoJSONEncoder))
    IdempotencyKey.objects.get_or_create(
        user=user,
        key=key,
        endpoint=endpoint,
        defaults={"response_status": status_code, "response_body": safe_body},
    )
