from django.conf import settings
from django.contrib.auth.hashers import check_password
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.services import log_audit
from apps.bookings.serializers import PinReleaseSerializer
from apps.bookings.services import (
    generate_one_time_code,
    get_cached_idempotent_response,
    payment_adapter,
    save_idempotent_response,
)
from .models import Product, ServiceListing, ShopOrder
from .serializers import (
    ProductSerializer,
    ServiceListingSerializer,
    ShopOrderCreateSerializer,
    ShopOrderSerializer,
)


class ProductListCreateView(generics.ListCreateAPIView):
    serializer_class = ProductSerializer
    ordering = ["-created_at"]

    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsAuthenticated()]

    def get_queryset(self):
        qs = Product.objects.select_related("merchant")
        area = self.request.query_params.get("area")
        if area and area != "All":
            qs = qs.filter(shop_area=area)
        category = self.request.query_params.get("category")
        if category and category != "All":
            qs = qs.filter(category=category)
        return qs

    def perform_create(self, serializer):
        if not self.request.user.has_role("merchant"):
            raise PermissionDenied("Activate the 'merchant' role before adding products.")
        serializer.save(merchant=self.request.user)


class ServiceListCreateView(generics.ListCreateAPIView):
    serializer_class = ServiceListingSerializer
    ordering = ["-created_at"]

    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsAuthenticated()]

    def get_queryset(self):
        qs = ServiceListing.objects.select_related("provider").exclude(status="paused")
        area = self.request.query_params.get("area")
        if area and area != "All":
            qs = qs.filter(service_area=area)
        category = self.request.query_params.get("category")
        if category and category != "All":
            qs = qs.filter(category=category)
        return qs

    def perform_create(self, serializer):
        if not self.request.user.has_role("fundi_crew"):
            raise PermissionDenied("Activate the 'fundi_crew' role before adding services.")
        serializer.save(provider=self.request.user)


class ShopOrderCreateView(APIView):
    def post(self, request):
        key = (request.headers.get("Idempotency-Key") or "").strip()[:120]
        if not key:
            return Response({"detail": "Idempotency-Key header is required."}, status=400)
        endpoint = "shop_order_create"
        cached = get_cached_idempotent_response(request.user, key, endpoint)
        if cached:
            return Response(cached.response_body, status=cached.response_status)

        serializer = ShopOrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        with transaction.atomic():
            if data.get("product_id"):
                product = get_object_or_404(Product.objects.select_for_update(), pk=data["product_id"])
                if product.merchant_id == request.user.id:
                    return Response({"detail": "You cannot order your own product."}, status=400)
                qty = data["quantity"]
                if product.stock < qty:
                    return Response({"detail": "Insufficient stock."}, status=409)
                delivery_fee = product.delivery_fee if product.delivery_type == "flat" else 0
                total = product.price * qty + delivery_fee
                product.stock -= qty
                product.save(update_fields=["stock"])
                seller = product.merchant
                service = None
                is_service = False
            else:
                service = get_object_or_404(ServiceListing.objects.exclude(status="paused"), pk=data["service_id"])
                if service.provider_id == request.user.id:
                    return Response({"detail": "You cannot book your own service."}, status=400)
                product = None
                qty = 1
                delivery_fee = 0
                total = service.base_price
                seller = service.provider
                is_service = True

            if total > 0:
                try:
                    payment_adapter.post_entry(
                        user=request.user,
                        entry_type="hold",
                        amount=-total,
                        reference=f"order:{key}:{request.user.id}",
                        note="Trusted Fund hold for Shop order",
                    )
                except ValueError as exc:
                    return Response({"detail": str(exc)}, status=status.HTTP_402_PAYMENT_REQUIRED)

            raw_code, code_hash = generate_one_time_code()
            order = ShopOrder.objects.create(
                buyer=request.user,
                seller=seller,
                product=product,
                service=service,
                quantity=qty,
                total_amount=total,
                delivery_fee=delivery_fee,
                reserved_amount=total // 2,
                delivery_code_hash=code_hash,
                payout_destination=data["payout_destination"],
                scheduled_for=data.get("scheduled_for", ""),
                is_service=is_service,
                status="in_transit",
            )
            body = {"order": ShopOrderSerializer(order).data, "delivery_code": raw_code}
            save_idempotent_response(request.user, key, endpoint, 201, body)

        log_audit(actor=request.user, action="order.created", target_type="ShopOrder", target_id=order.id, request=request)
        return Response(body, status=status.HTTP_201_CREATED)


class ShopOrderDeliverView(APIView):
    throttle_scope = "pin_attempt"

    def post(self, request, pk):
        order = get_object_or_404(ShopOrder, pk=pk)
        if order.seller_id != request.user.id:
            return Response({"detail": "Only the Merchant or Fundi can enter the Delivery Code."}, status=403)
        if order.status != "in_transit":
            return Response({"detail": "Order is not awaiting delivery confirmation."}, status=409)

        serializer = PinReleaseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            order = ShopOrder.objects.select_for_update().get(pk=order.pk)
            if order.code_attempts >= settings.NEXA_RULES["MAX_PIN_ATTEMPTS"]:
                return Response({"detail": "Delivery Code locked after too many attempts."}, status=429)
            if not check_password(serializer.validated_data["code"], order.delivery_code_hash):
                order.code_attempts += 1
                order.save(update_fields=["code_attempts"])
                return Response({"detail": "Invalid Delivery Code."}, status=400)

            if order.total_amount > 0:
                payment_adapter.post_entry(
                    user=request.user,
                    entry_type="release",
                    amount=order.total_amount,
                    reference=f"order_release:{order.id}",
                    note="Trusted Fund released via Delivery Code",
                )
            order.status = "delivered"
            order.save(update_fields=["status"])

        log_audit(actor=request.user, action="order.delivered", target_type="ShopOrder", target_id=order.id, request=request)
        return Response(ShopOrderSerializer(order).data)
