import uuid
from django.conf import settings
from django.db import models


class Product(models.Model):
    CONDITION_CHOICES = [("New", "New"), ("Refurbished", "Refurbished"), ("Used", "Used")]
    DELIVERY_CHOICES = [("free", "Free"), ("flat", "Flat Fee")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    merchant = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="products")
    title = models.CharField(max_length=160)
    category = models.CharField(max_length=60, db_index=True)
    condition = models.CharField(max_length=20, choices=CONDITION_CHOICES, default="New")
    price = models.PositiveIntegerField()
    stock = models.PositiveIntegerField(default=0)
    shop_area = models.CharField(max_length=80, db_index=True)
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    delivery_type = models.CharField(max_length=10, choices=DELIVERY_CHOICES, default="free")
    delivery_fee = models.PositiveIntegerField(default=0)
    image_url = models.URLField(max_length=500, blank=True, default="")
    media_uris = models.JSONField(default=list, blank=True)
    video_uri = models.URLField(max_length=500, blank=True, default="")
    description = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["shop_area", "category", "price"])]
        ordering = ["-created_at"]


class ServiceListing(models.Model):
    MODE_CHOICES = [("on_site", "On Site"), ("in_shop", "In Shop"), ("both", "Both")]
    PRICING_CHOICES = [("fixed", "Fixed"), ("hourly", "Hourly"), ("quote", "Quote")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="services")
    title = models.CharField(max_length=160)
    category = models.CharField(max_length=60, db_index=True)
    description = models.TextField(blank=True, default="")
    service_area = models.CharField(max_length=80, db_index=True)
    service_mode = models.CharField(max_length=16, choices=MODE_CHOICES, default="on_site")
    pricing_mode = models.CharField(max_length=16, choices=PRICING_CHOICES, default="fixed")
    base_price = models.PositiveIntegerField(default=0)
    availability_label = models.CharField(max_length=120, blank=True, default="")
    booking_note = models.TextField(blank=True, default="")
    image_url = models.URLField(max_length=500, blank=True, default="")
    media_uris = models.JSONField(default=list, blank=True)
    video_uri = models.URLField(max_length=500, blank=True, default="")
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    status = models.CharField(max_length=20, default="live")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["service_area", "category", "status"])]
        ordering = ["-created_at"]


class ShopOrder(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="shop_orders")
    seller = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="seller_orders")
    product = models.ForeignKey(Product, null=True, blank=True, on_delete=models.SET_NULL, related_name="orders")
    service = models.ForeignKey(ServiceListing, null=True, blank=True, on_delete=models.SET_NULL, related_name="orders")
    quantity = models.PositiveSmallIntegerField(default=1)

    total_amount = models.PositiveIntegerField()
    delivery_fee = models.PositiveIntegerField(default=0)
    reserved_amount = models.PositiveIntegerField(default=0)  # 50% indicator shown to Merchant
    delivery_code_hash = models.CharField(max_length=128)
    code_attempts = models.PositiveSmallIntegerField(default=0)
    payout_destination = models.CharField(max_length=20, default="M-Pesa")
    status = models.CharField(
        max_length=16,
        choices=[("in_transit", "In Transit"), ("delivered", "Delivered"), ("cancelled", "Cancelled")],
        default="in_transit",
    )
    scheduled_for = models.CharField(max_length=80, blank=True, default="")
    is_service = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["buyer", "-created_at"]), models.Index(fields=["seller", "status"])]
        ordering = ["-created_at"]
