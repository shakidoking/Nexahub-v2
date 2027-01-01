from rest_framework import serializers
from .models import EscrowBooking


class BookingQuoteRequestSerializer(serializers.Serializer):
    offer_id = serializers.UUIDField()


class BookingCreateSerializer(serializers.Serializer):
    offer_id = serializers.UUIDField()
    scheduled_for = serializers.CharField(max_length=80)
    thread_id = serializers.UUIDField(required=False, allow_null=True)


class BookingRespondSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=["accept", "adjust", "decline"])
    adjustment_note = serializers.CharField(required=False, allow_blank=True, default="")
    scheduled_for = serializers.CharField(max_length=80, required=False, allow_blank=True)


class PinReleaseSerializer(serializers.Serializer):
    code = serializers.RegexField(regex=r"^\d{6}$")


class EscrowBookingSerializer(serializers.ModelSerializer):
    building_name = serializers.CharField(source="offer.place.building_name", read_only=True)
    broad_area = serializers.CharField(source="offer.broad_area_cached", read_only=True)

    class Meta:
        model = EscrowBooking
        fields = [
            "id",
            "offer",
            "building_name",
            "broad_area",
            "thread_id",
            "kind",
            "scheduled_for",
            "raw_total_fee",
            "unlock_credit",
            "total_fee",
            "hold_amount",
            "balance_due",
            "amount_held",
            "unlock_credited",
            "reply_deadline_at",
            "is_reservation",
            "status",
            "stage_status",
            "adjustment_note",
            "created_at",
        ]
        read_only_fields = fields
