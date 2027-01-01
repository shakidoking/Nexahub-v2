from rest_framework import serializers
from .models import Product, ServiceListing, ShopOrder


class ProductSerializer(serializers.ModelSerializer):
    merchant_name = serializers.CharField(source="merchant.name", read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "merchant",
            "merchant_name",
            "title",
            "category",
            "condition",
            "price",
            "stock",
            "shop_area",
            "rating",
            "delivery_type",
            "delivery_fee",
            "image_url",
            "media_uris",
            "video_uri",
            "description",
            "created_at",
        ]
        read_only_fields = ["id", "merchant", "merchant_name", "rating", "created_at"]


class ServiceListingSerializer(serializers.ModelSerializer):
    provider_name = serializers.CharField(source="provider.name", read_only=True)

    class Meta:
        model = ServiceListing
        fields = [
            "id",
            "provider",
            "provider_name",
            "title",
            "category",
            "description",
            "service_area",
            "service_mode",
            "pricing_mode",
            "base_price",
            "availability_label",
            "booking_note",
            "image_url",
            "media_uris",
            "video_uri",
            "rating",
            "status",
            "created_at",
        ]
        read_only_fields = ["id", "provider", "provider_name", "rating", "status", "created_at"]


class ShopOrderCreateSerializer(serializers.Serializer):
    product_id = serializers.UUIDField(required=False, allow_null=True)
    service_id = serializers.UUIDField(required=False, allow_null=True)
    quantity = serializers.IntegerField(min_value=1, max_value=50, default=1)
    payout_destination = serializers.ChoiceField(choices=["M-Pesa", "Nexa Wallet"], default="M-Pesa")
    scheduled_for = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        if bool(attrs.get("product_id")) == bool(attrs.get("service_id")):
            raise serializers.ValidationError("Specify exactly one of product_id or service_id.")
        return attrs


class ShopOrderSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShopOrder
        fields = [
            "id",
            "product",
            "service",
            "quantity",
            "total_amount",
            "delivery_fee",
            "reserved_amount",
            "payout_destination",
            "status",
            "scheduled_for",
            "is_service",
            "created_at",
        ]
        read_only_fields = fields
