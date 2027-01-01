from rest_framework import serializers
from .models import (
    ListingReport,
    Offer,
    OfferUnit,
    PaidCommunity,
    Place,
    UNIT_TYPE_CHOICES,
    ViewingReview,
)


class PlaceMatchSerializer(serializers.Serializer):
    broad_area = serializers.CharField(max_length=80)
    plot_number = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    building_name = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")


class OfferUnitPublicSerializer(serializers.ModelSerializer):
    monthly_rent = serializers.SerializerMethodField()
    deposit = serializers.SerializerMethodField()

    class Meta:
        model = OfferUnit
        fields = ["unit_type", "monthly_rent", "deposit", "quantity", "availability"]

    def _is_unlocked(self):
        return bool(self.context.get("unlocked", False))

    def get_monthly_rent(self, obj):
        if not self._is_unlocked() and obj.offer.rent_visibility == "location_only":
            return obj.monthly_rent
        if not self._is_unlocked() and obj.offer.rent_visibility == "location_and_rent":
            return None
        return obj.monthly_rent

    def get_deposit(self, obj):
        if not self._is_unlocked() and (
            obj.offer.hide_deposit or obj.offer.rent_visibility == "location_and_rent"
        ):
            return None
        return obj.deposit


class OfferPublicSerializer(serializers.ModelSerializer):
    """Strict public serializer: never leaks exact_address, gps_*, or private_caretaker_phone."""

    building_name = serializers.CharField(source="place.building_name", read_only=True)
    plot_number = serializers.CharField(source="place.plot_number", read_only=True)
    broad_area = serializers.CharField(source="place.broad_area", read_only=True)
    landmarks = serializers.JSONField(source="place.landmarks", read_only=True)
    amenities = serializers.JSONField(source="place.amenities", read_only=True)
    image_url = serializers.CharField(source="place.image_url", read_only=True)
    media_uris = serializers.JSONField(source="place.media_uris", read_only=True)
    video_uri = serializers.CharField(source="place.video_uri", read_only=True)
    owner_name = serializers.CharField(source="owner.name", read_only=True)
    owner_handle = serializers.CharField(source="owner.handle", read_only=True)
    units = OfferUnitPublicSerializer(many=True, read_only=True)
    verification_claims = serializers.SerializerMethodField()
    is_unlocked = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = [
            "id",
            "place",
            "kind",
            "posted_by_role",
            "owner",
            "owner_name",
            "owner_handle",
            "verified",
            "building_name",
            "plot_number",
            "broad_area",
            "landmarks",
            "amenities",
            "image_url",
            "media_uris",
            "video_uri",
            "caption",
            "stars_count",
            "availability",
            "status",
            "flag_count",
            "verification_claims",
            "confirmed_at",
            "confirmation_expires_at",
            "last_heartbeat_at",
            "unlock_fee",
            "rent_visibility",
            "hide_deposit",
            "viewing_fee",
            "permission_attested",
            "nightly_rate",
            "cleaning_fee",
            "max_guests",
            "available_dates",
            "guest_rules",
            "cancellation_terms",
            "units",
            "is_unlocked",
        ]
        read_only_fields = fields

    def get_verification_claims(self, obj):
        return {
            "phoneChecked": obj.claim_phone_checked,
            "idChecked": obj.claim_id_checked,
            "caretakerPermission": obj.claim_caretaker_permission,
            "propertyVisited": obj.claim_property_visited,
        }

    def get_is_unlocked(self, obj):
        return False


class OfferUnlockedSerializer(OfferPublicSerializer):
    """Returned ONLY to the offer owner or a user with a verified UnlockGrant/EscrowBooking."""

    exact_address = serializers.CharField(source="place.exact_address", read_only=True)
    gps_label = serializers.CharField(source="place.gps_label", read_only=True)
    gps_lat = serializers.DecimalField(source="place.gps_lat", max_digits=9, decimal_places=6, read_only=True)
    gps_lng = serializers.DecimalField(source="place.gps_lng", max_digits=9, decimal_places=6, read_only=True)

    class Meta(OfferPublicSerializer.Meta):
        fields = OfferPublicSerializer.Meta.fields + [
            "exact_address",
            "gps_label",
            "gps_lat",
            "gps_lng",
        ]
        read_only_fields = fields

    def get_is_unlocked(self, obj):
        return True


class OfferUnitWriteSerializer(serializers.Serializer):
    unit_type = serializers.ChoiceField(choices=[c[0] for c in UNIT_TYPE_CHOICES])
    monthly_rent = serializers.IntegerField(min_value=0)
    deposit = serializers.IntegerField(min_value=0, default=0)
    quantity = serializers.IntegerField(min_value=1, default=1)
    availability = serializers.ChoiceField(choices=["available", "taken"], default="available")


class OfferDraftCreateSerializer(serializers.Serializer):
    place_id = serializers.UUIDField(required=False, allow_null=True)
    building_name = serializers.CharField(max_length=160)
    plot_number = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    broad_area = serializers.CharField(max_length=80)
    landmarks = serializers.ListField(child=serializers.DictField(), required=False, default=list)
    exact_address = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    gps_label = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    amenities = serializers.ListField(child=serializers.CharField(), required=False, default=list)
    image_url = serializers.URLField(required=False, allow_blank=True, default="")
    media_uris = serializers.ListField(child=serializers.URLField(), required=False, default=list)
    video_uri = serializers.URLField(required=False, allow_blank=True, default="")

    kind = serializers.ChoiceField(choices=["rent", "stay"], default="rent")
    posted_by_role = serializers.ChoiceField(choices=["scout", "host", "airbnb_host"])
    caption = serializers.CharField(required=False, allow_blank=True, default="")
    unlock_fee = serializers.IntegerField(min_value=0, default=0)
    rent_visibility = serializers.ChoiceField(choices=["location_only", "location_and_rent"], default="location_only")
    hide_deposit = serializers.BooleanField(default=False)
    viewing_fee = serializers.IntegerField(min_value=0, default=0)
    private_caretaker_phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    permission_attested = serializers.BooleanField(default=False)
    units = OfferUnitWriteSerializer(many=True, required=False, default=list)

    nightly_rate = serializers.IntegerField(min_value=0, required=False, allow_null=True)
    cleaning_fee = serializers.IntegerField(min_value=0, default=0)
    max_guests = serializers.IntegerField(min_value=1, required=False, allow_null=True)

    def validate(self, attrs):
        role = attrs["posted_by_role"]
        kind = attrs["kind"]
        if role == "scout":
            if kind == "stay":
                raise serializers.ValidationError("Scouts cannot list Airbnb stays.")
            if not (100 <= attrs["unlock_fee"] <= 200):
                raise serializers.ValidationError("Scout unlock fee must be between KES 100 and 200.")
        if role == "airbnb_host" and kind != "stay":
            raise serializers.ValidationError("Airbnb Hosts must create stay offers.")
        if not attrs.get("building_name", "").strip():
            raise serializers.ValidationError("Add a building name or lane/landmark label.")
        return attrs


class ListingReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = ListingReport
        fields = ["id", "offer", "reason", "note", "evidence_uri", "status", "created_at"]
        read_only_fields = ["id", "offer", "status", "created_at"]


class PaidCommunitySerializer(serializers.ModelSerializer):
    scout_name = serializers.CharField(source="scout.name", read_only=True)

    class Meta:
        model = PaidCommunity
        fields = [
            "id",
            "name",
            "broad_area",
            "scout",
            "scout_name",
            "monthly_fee",
            "members_count",
            "listings_count",
            "perk_summary",
        ]
        read_only_fields = fields


class ViewingReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = ViewingReview
        fields = [
            "id",
            "booking_id",
            "offer",
            "scout",
            "availability_accurate",
            "punctual",
            "matched_listing",
            "comment",
            "scout_response",
            "created_at",
        ]
        read_only_fields = ["id", "offer", "scout", "scout_response", "created_at"]
