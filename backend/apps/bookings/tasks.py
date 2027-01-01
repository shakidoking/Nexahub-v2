from datetime import timedelta

from celery import shared_task
from django.db import transaction
from django.utils import timezone

from apps.audit.services import log_audit, notify
from apps.listings.models import Offer
from apps.listings.views import bump_feed_cache
from .models import EscrowBooking, IdempotencyKey
from .services import payment_adapter


@shared_task
def expire_unanswered_viewing_holds() -> int:
    """Auto-mark pending_hold bookings unconfirmed and refund hold after 2h reply window."""
    now = timezone.now()
    expired_ids = list(
        EscrowBooking.objects.filter(stage_status="pending_hold", reply_deadline_at__lte=now).values_list("id", flat=True)
    )
    refunded = 0
    for bid in expired_ids:
        with transaction.atomic():
            booking = (
                EscrowBooking.objects.select_for_update()
                .select_related("seeker", "offer__place")
                .filter(pk=bid, stage_status="pending_hold")
                .first()
            )
            if not booking:
                continue
            if booking.amount_held > 0:
                payment_adapter.post_entry(
                    user=booking.seeker,
                    entry_type="refund",
                    amount=booking.amount_held,
                    reference=f"refund:expired:{booking.id}",
                    note="Auto-refund: Scout did not reply within 2 hours",
                )
            booking.amount_held = 0
            booking.status = "refunded"
            booking.stage_status = "unconfirmed"
            booking.save(update_fields=["amount_held", "status", "stage_status", "updated_at"])
            refunded += 1
        notify(
            user=booking.seeker,
            channel="home",
            title="Viewing hold refunded",
            body=f"No reply within 2 hours for {booking.offer.place.building_name}. Your hold was refunded.",
            booking_id=booking.id,
        )
        log_audit(
            action="booking.expired_auto_refund",
            target_type="EscrowBooking",
            target_id=booking.id,
        )
    return refunded


@shared_task
def expire_stale_confirmations() -> int:
    now = timezone.now()
    updated = Offer.objects.filter(
        status="live",
        availability="available",
        confirmation_expires_at__lte=now,
    ).update(status="needs_update")
    if updated:
        bump_feed_cache()
    return updated


@shared_task
def prune_expired_idempotency_keys(max_age_hours: int = 24) -> int:
    """Drop old cached idempotency responses (including one-time delivery codes) after TTL."""
    cutoff = timezone.now() - timedelta(hours=max_age_hours)
    deleted, _ = IdempotencyKey.objects.filter(created_at__lt=cutoff).delete()
    return deleted
