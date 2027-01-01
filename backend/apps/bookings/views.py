from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.services import log_audit, notify
from apps.listings.models import Offer, ViewingReview
from apps.listings.serializers import ViewingReviewSerializer
from .models import EscrowBooking, UnlockGrant
from .serializers import (
    BookingCreateSerializer,
    BookingQuoteRequestSerializer,
    BookingRespondSerializer,
    EscrowBookingSerializer,
    PinReleaseSerializer,
)
from .services import (
    compute_fee_quote,
    generate_one_time_code,
    get_cached_idempotent_response,
    payment_adapter,
    save_idempotent_response,
)


def _idempotency_key(request) -> str:
    return (request.headers.get("Idempotency-Key") or "").strip()[:120]


class OfferUnlockView(APIView):
    def post(self, request, pk):
        offer = get_object_or_404(Offer.objects.select_related("place"), pk=pk)
        key = _idempotency_key(request)
        endpoint = f"unlock:{offer.id}"
        if not key:
            return Response({"detail": "Idempotency-Key header is required."}, status=status.HTTP_400_BAD_REQUEST)

        cached = get_cached_idempotent_response(request.user, key, endpoint)
        if cached:
            return Response(cached.response_body, status=cached.response_status)

        with transaction.atomic():
            existing = UnlockGrant.objects.filter(user=request.user, offer=offer).first()
            if existing:
                body = {"unlocked": True, "amount_paid": existing.amount_paid, "already_unlocked": True}
                save_idempotent_response(request.user, key, endpoint, 200, body)
                return Response(body, status=200)

            fee = offer.unlock_fee
            if fee > 0:
                try:
                    payment_adapter.post_entry(
                        user=request.user,
                        entry_type="debit",
                        amount=-fee,
                        reference=f"unlock:{offer.id}:{request.user.id}",
                        note=f"Location unlock for {offer.place.building_name}",
                    )
                except ValueError as exc:
                    return Response({"detail": str(exc)}, status=status.HTTP_402_PAYMENT_REQUIRED)

            grant = UnlockGrant.objects.create(user=request.user, offer=offer, amount_paid=fee)
            body = {"unlocked": True, "amount_paid": grant.amount_paid, "already_unlocked": False}
            save_idempotent_response(request.user, key, endpoint, 201, body)

        log_audit(
            actor=request.user,
            action="offer.unlocked",
            target_type="Offer",
            target_id=offer.id,
            metadata={"amount_paid": fee},
            request=request,
        )
        return Response(body, status=status.HTTP_201_CREATED)


class BookingQuoteView(APIView):
    def post(self, request):
        serializer = BookingQuoteRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        offer = get_object_or_404(Offer, pk=serializer.validated_data["offer_id"])
        unlock_paid = UnlockGrant.objects.filter(
            user=request.user, offer=offer, refunded_at__isnull=True
        ).exists()
        quote = compute_fee_quote(
            kind=offer.kind,
            viewing_fee=offer.viewing_fee,
            nightly_rate=offer.nightly_rate or 0,
            cleaning_fee=offer.cleaning_fee or 0,
            unlock_fee=offer.unlock_fee,
            unlock_paid=unlock_paid,
        )
        return Response(
            {
                "raw_total_fee": quote.raw_total_fee,
                "unlock_credit": quote.unlock_credit,
                "total_fee": quote.total_fee,
                "hold_amount": quote.hold_amount,
                "balance_due": quote.balance_due,
                "unlock_paid": unlock_paid,
            }
        )


class BookingListCreateView(generics.ListCreateAPIView):
    serializer_class = EscrowBookingSerializer
    ordering = ["-created_at"]

    def get_queryset(self):
        return (
            EscrowBooking.objects.select_related("offer__place")
            .filter(Q(seeker=self.request.user) | Q(offer__owner=self.request.user))
        )

    def create(self, request, *args, **kwargs):
        serializer = BookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        offer = get_object_or_404(Offer.objects.select_related("place", "owner"), pk=serializer.validated_data["offer_id"])
        if offer.owner_id == request.user.id:
            return Response({"detail": "You cannot book your own listing."}, status=400)

        key = _idempotency_key(request)
        endpoint = f"booking_create:{offer.id}"
        if not key:
            return Response({"detail": "Idempotency-Key header is required."}, status=400)
        cached = get_cached_idempotent_response(request.user, key, endpoint)
        if cached:
            return Response(cached.response_body, status=cached.response_status)

        with transaction.atomic():
            unlock_paid = UnlockGrant.objects.filter(
                user=request.user, offer=offer, refunded_at__isnull=True
            ).exists()
            quote = compute_fee_quote(
                kind=offer.kind,
                viewing_fee=offer.viewing_fee,
                nightly_rate=offer.nightly_rate or 0,
                cleaning_fee=offer.cleaning_fee or 0,
                unlock_fee=offer.unlock_fee,
                unlock_paid=unlock_paid,
            )
            if quote.hold_amount > 0:
                try:
                    payment_adapter.post_entry(
                        user=request.user,
                        entry_type="hold",
                        amount=-quote.hold_amount,
                        reference=f"hold:{offer.id}:{request.user.id}:{key}",
                        note=f"Commitment hold for {offer.place.building_name}",
                    )
                except ValueError as exc:
                    return Response({"detail": str(exc)}, status=status.HTTP_402_PAYMENT_REQUIRED)

            deadline = timezone.now() + timedelta(hours=settings.NEXA_RULES["SCOUT_REPLY_WINDOW_HOURS"])
            booking = EscrowBooking.objects.create(
                offer=offer,
                seeker=request.user,
                thread_id=serializer.validated_data.get("thread_id"),
                kind="airbnb" if offer.kind == "stay" else "viewing",
                scheduled_for=serializer.validated_data["scheduled_for"],
                raw_total_fee=quote.raw_total_fee,
                unlock_credit=quote.unlock_credit,
                total_fee=quote.total_fee,
                hold_amount=quote.hold_amount,
                balance_due=quote.balance_due,
                amount_held=quote.hold_amount,
                unlock_credited=quote.unlock_credit > 0,
                reply_deadline_at=deadline,
                is_reservation=(offer.kind == "stay"),
                status="held",
                stage_status="pending_hold",
            )
            body = EscrowBookingSerializer(booking).data
            save_idempotent_response(request.user, key, endpoint, 201, body)

        notify(
            user=offer.owner,
            channel="home",
            title="New viewing request",
            body=f"Reply within 2 hours to confirm availability for {offer.place.building_name}.",
            booking_id=booking.id,
        )
        log_audit(actor=request.user, action="booking.created", target_type="EscrowBooking", target_id=booking.id, request=request)
        return Response(body, status=status.HTTP_201_CREATED)


class BookingRespondView(APIView):
    def post(self, request, pk):
        booking = get_object_or_404(EscrowBooking.objects.select_related("offer", "seeker"), pk=pk)
        if booking.offer.owner_id != request.user.id:
            return Response({"detail": "Only the listing owner can respond."}, status=403)
        if booking.stage_status not in ("pending_hold", "adjusted"):
            return Response({"detail": "Booking is not awaiting a response."}, status=409)

        serializer = BookingRespondSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        action = serializer.validated_data["action"]

        with transaction.atomic():
            booking = EscrowBooking.objects.select_for_update().get(pk=booking.pk)
            if action == "accept":
                booking.stage_status = "accepted"
            elif action == "adjust":
                booking.stage_status = "adjusted"
                booking.adjustment_note = serializer.validated_data.get("adjustment_note", "")
                if serializer.validated_data.get("scheduled_for"):
                    booking.scheduled_for = serializer.validated_data["scheduled_for"]
            else:
                booking.stage_status = "declined"
                booking.status = "refunded"
                if booking.amount_held > 0:
                    payment_adapter.post_entry(
                        user=booking.seeker,
                        entry_type="refund",
                        amount=booking.amount_held,
                        reference=f"refund:decline:{booking.id}",
                        note="Booking declined hold refund",
                    )
                    booking.amount_held = 0
            booking.save()

        log_audit(
            actor=request.user,
            action=f"booking.{action}",
            target_type="EscrowBooking",
            target_id=booking.id,
            request=request,
        )
        return Response(EscrowBookingSerializer(booking).data)


class BookingPayView(APIView):
    """Collect remaining balanceDue and return the one-time Check-In PIN strictly to the seeker."""

    def post(self, request, pk):
        booking = get_object_or_404(EscrowBooking.objects.select_related("offer__place"), pk=pk, seeker=request.user)
        if booking.stage_status != "accepted":
            return Response({"detail": "Booking must be accepted before paying balance."}, status=409)

        with transaction.atomic():
            booking = EscrowBooking.objects.select_for_update().get(pk=booking.pk)
            if booking.balance_due > 0:
                try:
                    payment_adapter.post_entry(
                        user=request.user,
                        entry_type="hold",
                        amount=-booking.balance_due,
                        reference=f"balance:{booking.id}",
                        note=f"Escrow balance for {booking.offer.place.building_name}",
                    )
                except ValueError as exc:
                    return Response({"detail": str(exc)}, status=status.HTTP_402_PAYMENT_REQUIRED)
            raw_pin, pin_hash = generate_one_time_code()
            booking.amount_held += booking.balance_due
            booking.check_in_pin_hash = pin_hash
            booking.pin_attempts = 0
            booking.stage_status = "paid"
            booking.save()

        log_audit(actor=request.user, action="booking.paid", target_type="EscrowBooking", target_id=booking.id, request=request)
        return Response({"booking": EscrowBookingSerializer(booking).data, "check_in_pin": raw_pin})


class BookingReleaseView(APIView):
    """Scout/Host submits the seeker's one-time Check-In PIN to release Trusted Fund."""

    throttle_scope = "pin_attempt"

    def post(self, request, pk):
        booking = get_object_or_404(EscrowBooking.objects.select_related("offer"), pk=pk)
        if booking.offer.owner_id != request.user.id:
            return Response({"detail": "Only the Scout or Host can enter the Check-In PIN."}, status=403)
        if booking.stage_status != "paid":
            return Response({"detail": "Booking is not ready for PIN release."}, status=409)

        serializer = PinReleaseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            booking = EscrowBooking.objects.select_for_update().get(pk=booking.pk)
            if booking.pin_attempts >= settings.NEXA_RULES["MAX_PIN_ATTEMPTS"]:
                return Response({"detail": "PIN locked after too many attempts. Contact support."}, status=429)
            if not check_password(serializer.validated_data["code"], booking.check_in_pin_hash):
                booking.pin_attempts += 1
                booking.save(update_fields=["pin_attempts"])
                return Response({"detail": "Invalid Check-In PIN."}, status=400)

            payout = booking.amount_held
            if payout > 0:
                payment_adapter.post_entry(
                    user=request.user,
                    entry_type="release",
                    amount=payout,
                    reference=f"release:{booking.id}",
                    note="Trusted Fund released via Check-In PIN",
                )
            booking.amount_held = 0
            booking.status = "released"
            booking.stage_status = "released"
            booking.save()

        log_audit(
            actor=request.user,
            action="booking.pin_released",
            target_type="EscrowBooking",
            target_id=booking.id,
            metadata={"payout": payout},
            request=request,
        )
        return Response(EscrowBookingSerializer(booking).data)


class ViewingReviewCreateView(APIView):
    def post(self, request, pk):
        booking = get_object_or_404(EscrowBooking.objects.select_related("offer"), pk=pk, seeker=request.user)
        if booking.stage_status != "released":
            return Response({"detail": "Reviews are only allowed after Check-In PIN release."}, status=409)
        if ViewingReview.objects.filter(booking_id=booking.id).exists():
            return Response({"detail": "You already reviewed this viewing."}, status=409)

        serializer = ViewingReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = serializer.save(
            booking_id=booking.id,
            offer=booking.offer,
            scout=booking.offer.owner,
            reviewer=request.user,
        )
        return Response(ViewingReviewSerializer(review).data, status=status.HTTP_201_CREATED)
