import uuid
from django.conf import settings
from django.db import models
from django.db.models import Q


UNIT_TYPE_CHOICES = [
    ("Single Room", "Single Room"),
    ("Double Room", "Double Room"),
    ("Bedsitter", "Bedsitter"),
    ("1-Bedroom", "1-Bedroom"),
    ("2-Bedroom", "2-Bedroom"),
    ("3-Bedroom", "3-Bedroom"),
]

OFFER_KIND_CHOICES = [
    ("rent", "Rent"),
    ("stay", "Airbnb Stay"),
]

POSTED_BY_ROLE_CHOICES = [
    ("scout", "Scout"),
    ("host", "Landlord / Host"),
    ("airbnb_host", "Airbnb Host"),
]

AVAILABILITY_CHOICES = [
    ("available", "Available"),
    ("taken", "Taken"),
    ("paused", "Paused"),
]

LISTING_STATUS_CHOICES = [
    ("draft", "Draft"),
    ("under_review", "Under Review"),
    ("live", "Live"),
    ("needs_update", "Needs Update"),
    ("paused", "Paused"),
    ("rejected", "Rejected"),
]

RENT_VISIBILITY_CHOICES = [
    ("location_only", "Location Only"),
    ("location_and_rent", "Location + Rent"),
]

DISPUTE_STATUS_CHOICES = [
    ("open", "Open"),
    ("under_review", "Under Review"),
    ("refunded", "Refunded"),
    ("dismissed", "Dismissed"),
    ("appealed", "Appealed"),
]


class Place(models.Model):
    """Physical building or plot shared across Scout/Host/Airbnb offers."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    building_name = models.CharField(max_length=160)
    plot_number = models.CharField(max_length=80, blank=True, default="")
    broad_area = models.CharField(max_length=80, db_index=True)
    landmarks = models.JSONField(default=list, blank=True)
    exact_address = models.CharField(max_length=255, blank=True, default="")
    gps_label = models.CharField(max_length=160, blank=True, default="")
    gps_lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    gps_lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    amenities = models.JSONField(default=list, blank=True)
    image_url = models.URLField(max_length=500, blank=True, default="")
    media_uris = models.JSONField(default=list, blank=True)
    video_uri = models.URLField(max_length=500, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["broad_area", "plot_number"]),
            models.Index(fields=["broad_area", "building_name"]),
        ]

    def __str__(self):
        return f"{self.building_name} ({self.broad_area})"


class Offer(models.Model):
    """Commercial rent or short-stay offer attached to a Place."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    place = models.ForeignKey(Place, on_delete=models.CASCADE, related_name="offers")
    broad_area_cached = models.CharField(max_length=80, db_index=True)
    kind = models.CharField(max_length=16, choices=OFFER_KIND_CHOICES, default="rent")
    posted_by_role = models.CharField(max_length=20, choices=POSTED_BY_ROLE_CHOICES)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="offers")
    verified = models.BooleanField(default=False)

    caption = models.TextField(blank=True, default="")
    stars_count = models.PositiveIntegerField(default=0)
    availability = models.CharField(max_length=16, choices=AVAILABILITY_CHOICES, default="available")
    status = models.CharField(max_length=20, choices=LISTING_STATUS_CHOICES, default="draft")
    flag_count = models.PositiveSmallIntegerField(default=0)

    # Separate verification claims (never implied as a tenancy guarantee)
    claim_phone_checked = models.BooleanField(default=False)
    claim_id_checked = models.BooleanField(default=False)
    claim_caretaker_permission = models.BooleanField(default=False)
    claim_property_visited = models.BooleanField(default=False)

    # Freshness confirmation (not a reservation)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    confirmation_expires_at = models.DateTimeField(null=True, blank=True)
    last_heartbeat_at = models.DateTimeField(null=True, blank=True)

    # Pricing & privacy
    unlock_fee = models.PositiveIntegerField(default=0)
    rent_visibility = models.CharField(max_length=20, choices=RENT_VISIBILITY_CHOICES, default="location_only")
    hide_deposit = models.BooleanField(default=False)
    viewing_fee = models.PositiveIntegerField(default=0)
    # STRICTLY INTERNAL — never expose via public or seeker serializers.
    private_caretaker_phone = models.CharField(max_length=20, blank=True, default="")
    permission_attested = models.BooleanField(default=False)

    # Airbnb-specific fields
    nightly_rate = models.PositiveIntegerField(null=True, blank=True)
    cleaning_fee = models.PositiveIntegerField(default=0)
    max_guests = models.PositiveSmallIntegerField(null=True, blank=True)
    available_dates = models.CharField(max_length=160, blank=True, default="")
    guest_rules = models.TextField(blank=True, default="")
    cancellation_terms = models.TextField(blank=True, default="")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["broad_area_cached", "status", "availability", "-confirmed_at"]),
            models.Index(fields=["kind", "status", "availability"]),
            models.Index(fields=["owner", "-created_at"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(posted_by_role="scout", unlock_fee__gte=100, unlock_fee__lte=200)
                | ~Q(posted_by_role="scout"),
                name="scout_unlock_fee_100_200",
            ),
            models.CheckConstraint(
                condition=~Q(posted_by_role="scout") | Q(kind="rent"),
                name="scout_cannot_list_airbnb",
            ),
        ]

    def save(self, *args, **kwargs):
        self.broad_area_cached = self.place.broad_area
        super().save(*args, **kwargs)


class OfferUnit(models.Model):
    offer = models.ForeignKey(Offer, on_delete=models.CASCADE, related_name="units")
    unit_type = models.CharField(max_length=24, choices=UNIT_TYPE_CHOICES)
    monthly_rent = models.PositiveIntegerField()
    deposit = models.PositiveIntegerField(default=0)
    quantity = models.PositiveSmallIntegerField(default=1)
    availability = models.CharField(
        max_length=16,
        choices=[("available", "Available"), ("taken", "Taken")],
        default="available",
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["offer", "unit_type"], name="unique_offer_unit_type"),
        ]
        indexes = [
            models.Index(fields=["unit_type", "availability", "monthly_rent"]),
        ]


class PaidCommunity(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=120)
    broad_area = models.CharField(max_length=80, db_index=True)
    scout = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="communities")
    monthly_fee = models.PositiveIntegerField()
    members_count = models.PositiveIntegerField(default=0)
    listings_count = models.PositiveIntegerField(default=0)
    perk_summary = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)


class ListingStar(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="starred_offers")
    offer = models.ForeignKey(Offer, on_delete=models.CASCADE, related_name="stars")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "offer"], name="unique_user_offer_star"),
        ]


class ListingReport(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    offer = models.ForeignKey(Offer, on_delete=models.CASCADE, related_name="reports")
    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="listing_reports")
    reason = models.CharField(max_length=120)
    note = models.TextField(blank=True, default="")
    evidence_uri = models.URLField(max_length=500, blank=True, default="")
    status = models.CharField(max_length=20, choices=DISPUTE_STATUS_CHOICES, default="open")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["offer", "reporter"], name="unique_reporter_per_offer"),
        ]
        indexes = [models.Index(fields=["status", "-created_at"])]


class ViewingReview(models.Model):
    """Structured anti-manipulation review allowed only after released booking."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    booking_id = models.UUIDField(unique=True)
    offer = models.ForeignKey(Offer, on_delete=models.CASCADE, related_name="reviews")
    scout = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="received_reviews")
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="written_reviews")
    availability_accurate = models.BooleanField()
    punctual = models.BooleanField()
    matched_listing = models.BooleanField()
    comment = models.TextField(blank=True, default="")
    scout_response = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
