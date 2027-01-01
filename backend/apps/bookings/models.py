import uuid
from django.conf import settings
from django.db import models
from django.db.models import Q


BOOKING_STAGE_CHOICES = [
    ("pending_hold", "Awaiting Confirmation"),
    ("accepted", "Time Agreed · Pay Fee"),
    ("adjusted", "New Time / Fee Proposed"),
    ("paid", "Confirmed · Code Ready"),
    ("released", "Check-In Complete"),
    ("declined", "Declined"),
    ("unconfirmed", "No Reply · Expired"),
    ("cancelled", "Cancelled"),
    ("no_show", "No-Show Logged"),
    ("disputed", "Under Review"),
]


class UnlockGrant(models.Model):
    """Proof that a user unlocked exact location & hidden pricing on an Offer."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="unlock_grants")
    offer = models.ForeignKey("listings.Offer", on_delete=models.CASCADE, related_name="unlock_grants")
    amount_paid = models.PositiveIntegerField(default=0)
    refunded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "offer"], name="unique_user_offer_unlock"),
        ]


class EscrowBooking(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    offer = models.ForeignKey("listings.Offer", on_delete=models.CASCADE, related_name="bookings")
    seeker = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="bookings")
    thread_id = models.UUIDField(null=True, blank=True)
    kind = models.CharField(max_length=16, choices=[("viewing", "Viewing"), ("airbnb", "Airbnb")])
    scheduled_for = models.CharField(max_length=80)

    raw_total_fee = models.PositiveIntegerField()
    unlock_credit = models.PositiveIntegerField(default=0)
    total_fee = models.PositiveIntegerField()
    hold_amount = models.PositiveIntegerField()
    balance_due = models.PositiveIntegerField()
    amount_held = models.PositiveIntegerField(default=0)
    unlock_credited = models.BooleanField(default=False)

    reply_deadline_at = models.DateTimeField()
    is_reservation = models.BooleanField(default=False)

    # Hashed one-time Check-In PIN with brute-force lockout counter.
    check_in_pin_hash = models.CharField(max_length=128, blank=True, default="")
    pin_attempts = models.PositiveSmallIntegerField(default=0)

    status = models.CharField(
        max_length=16,
        choices=[("held", "Held"), ("released", "Released"), ("refunded", "Refunded")],
        default="held",
    )
    stage_status = models.CharField(max_length=20, choices=BOOKING_STAGE_CHOICES, default="pending_hold")
    adjustment_note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["seeker", "-created_at"]),
            models.Index(
                fields=["stage_status", "reply_deadline_at"],
                condition=Q(stage_status="pending_hold"),
                name="idx_pending_hold_deadline",
            ),
        ]


class WalletLedger(models.Model):
    """Append-only Trusted Fund / demo wallet ledger."""

    ENTRY_TYPES = [
        ("seed", "Demo Seed"),
        ("credit", "Credit"),
        ("debit", "Debit"),
        ("hold", "Hold"),
        ("release", "Release"),
        ("refund", "Refund"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ledger_entries")
    entry_type = models.CharField(max_length=16, choices=ENTRY_TYPES)
    amount = models.IntegerField()  # positive adds, negative deducts
    balance_after = models.IntegerField()
    reference = models.CharField(max_length=120, db_index=True)
    note = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["user", "-created_at"])]
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValueError("WalletLedger entries are append-only.")
        super().save(*args, **kwargs)


class IdempotencyKey(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="idempotency_keys")
    key = models.CharField(max_length=120)
    endpoint = models.CharField(max_length=120)
    response_status = models.PositiveSmallIntegerField()
    response_body = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "key", "endpoint"], name="unique_user_idempotency_key"),
        ]
