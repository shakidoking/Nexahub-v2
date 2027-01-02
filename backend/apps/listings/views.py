import hashlib
import json
from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.db.models import Case, F, IntegerField, Q, When
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.services import log_audit
from apps.bookings.models import EscrowBooking, UnlockGrant
from .models import ListingReport, ListingStar, Offer, OfferUnit, PaidCommunity, Place
from .serializers import (
    ListingReportSerializer,
    OfferDraftCreateSerializer,
    OfferPublicSerializer,
    OfferUnlockedSerializer,
    PaidCommunitySerializer,
    PlaceMatchSerializer,
)

FEED_CACHE_VERSION_KEY = "listings_feed_version"


def bump_feed_cache():
    try:
        cache.incr(FEED_CACHE_VERSION_KEY)
    except ValueError:
        cache.set(FEED_CACHE_VERSION_KEY, 2, timeout=None)


def _match_place(broad_area: str, plot_number: str = "", building_name: str = ""):
    norm_plot = (plot_number or "").strip()
    norm_name = (building_name or "").strip()
    if not norm_plot and not norm_name:
        return None
    qs = Place.objects.filter(broad_area=broad_area)
    if norm_plot:
        hit = qs.filter(plot_number__iexact=norm_plot).first()
        if hit:
            return hit
    if norm_name:
        return qs.filter(building_name__iexact=norm_name).first()
    return None


def _user_has_unlock(user, offer: Offer) -> bool:
    if not user or not user.is_authenticated:
        return False
    if user.is_staff or offer.owner_id == user.id:
        return True
    if UnlockGrant.objects.filter(user=user, offer=offer, refunded_at__isnull=True).exists():
        return True
    return EscrowBooking.objects.filter(
        seeker=user,
        offer=offer,
        status__in=("held", "released"),
    ).exists()


class PlaceMatchView(APIView):
    def post(self, request):
        serializer = PlaceMatchSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        place = _match_place(**serializer.validated_data)
        if not place:
            return Response({"matched": False, "place": None})
        return Response(
            {
                "matched": True,
                "place": {
                    "id": str(place.id),
                    "building_name": place.building_name,
                    "plot_number": place.plot_number,
                    "broad_area": place.broad_area,
                    "amenities": place.amenities,
                    "landmarks": place.landmarks,
                },
            }
        )


class OfferListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = OfferPublicSerializer
    ordering = ["-priority", "-confirmed_at", "-created_at"]

    def get_queryset(self):
        params = self.request.query_params
        qs = (
            Offer.objects.select_related("place", "owner")
            .prefetch_related("units")
            .exclude(availability="paused")
            .exclude(status__in=("draft", "rejected", "paused"))
            # Host / Airbnb Host offers take priority over conflicting Scout offers on the same Place.
            .annotate(
                priority=Case(
                    When(posted_by_role__in=("host", "airbnb_host"), then=2),
                    default=1,
                    output_field=IntegerField(),
                )
            )
        )

        top_tab = params.get("top_tab")
        if top_tab == "airbnbs":
            qs = qs.filter(kind="stay")

        area = params.get("area")
        if area and area != "All":
            qs = qs.filter(broad_area_cached=area)

        unit_type = params.get("unit_type")
        if unit_type and unit_type != "All":
            qs = qs.filter(units__unit_type=unit_type)

        min_rent = params.get("min_rent")
        if min_rent and min_rent.isdigit():
            qs = qs.filter(Q(kind="stay") | Q(units__monthly_rent__gte=int(min_rent)))

        max_rent = params.get("max_rent")
        if max_rent and max_rent.isdigit():
            mr = int(max_rent)
            qs = qs.filter(
                Q(kind="stay", nightly_rate__lte=mr) | Q(kind="rent", units__monthly_rent__lte=mr)
            )

        if params.get("fresh_only") == "true":
            cutoff = timezone.now() - timedelta(days=3)
            qs = qs.filter(last_heartbeat_at__gte=cutoff)

        if params.get("verified_visit_only") == "true":
            qs = qs.filter(claim_property_visited=True)

        q = (params.get("query") or "").strip()
        if q:
            qs = qs.filter(
                Q(broad_area_cached__icontains=q)
                | Q(place__building_name__icontains=q)
                | Q(units__unit_type__icontains=q)
            )

        return qs.distinct()

    def list(self, request, *args, **kwargs):
        version = cache.get(FEED_CACHE_VERSION_KEY, 1)
        cache_key_raw = json.dumps(dict(request.query_params), sort_keys=True)
        cache_key = f"feed:v{version}:{hashlib.sha256(cache_key_raw.encode()).hexdigest()}"
        if not request.user.is_authenticated:
            cached = cache.get(cache_key)
            if cached is not None:
                return Response(cached)
        response = super().list(request, *args, **kwargs)
        if not request.user.is_authenticated and response.status_code == 200:
            cache.set(cache_key, response.data, timeout=45)
        return response


class OfferDetailView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk):
        offer = get_object_or_404(
            Offer.objects.select_related("place", "owner").prefetch_related("units"),
            pk=pk,
        )
        is_owner_or_staff = request.user.is_authenticated and (
            request.user.is_staff or offer.owner_id == request.user.id
        )
        if not is_owner_or_staff and (
            offer.availability == "paused" or offer.status in ("draft", "rejected", "paused")
        ):
            return Response({"detail": "Listing not found."}, status=status.HTTP_404_NOT_FOUND)
        unlocked = _user_has_unlock(request.user, offer)
        serializer_cls = OfferUnlockedSerializer if unlocked else OfferPublicSerializer
        return Response(serializer_cls(offer, context={"unlocked": unlocked}).data)


class OfferDraftCreateView(APIView):
    def post(self, request):
        serializer = OfferDraftCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        role = data["posted_by_role"]

        if not request.user.has_role(role):
            return Response(
                {"detail": f"Activate the '{role}' role before creating this listing."},
                status=status.HTTP_403_FORBIDDEN,
            )

        with transaction.atomic():
            place = None
            if data.get("place_id"):
                place = Place.objects.filter(pk=data["place_id"]).first()
            if not place:
                place = _match_place(data["broad_area"], data.get("plot_number", ""), data["building_name"])
            if not place:
                place = Place.objects.create(
                    building_name=data["building_name"],
                    plot_number=data.get("plot_number", ""),
                    broad_area=data["broad_area"],
                    landmarks=data.get("landmarks", []),
                    exact_address=data.get("exact_address", ""),
                    gps_label=data.get("gps_label", ""),
                    amenities=data.get("amenities", []),
                    image_url=data.get("image_url", ""),
                    media_uris=data.get("media_uris", []),
                    video_uri=data.get("video_uri", ""),
                )

            offer = Offer.objects.create(
                place=place,
                kind=data["kind"],
                posted_by_role=role,
                owner=request.user,
                verified=request.user.is_verified,
                caption=data.get("caption", ""),
                unlock_fee=data["unlock_fee"],
                rent_visibility=data["rent_visibility"],
                hide_deposit=data["hide_deposit"],
                viewing_fee=data["viewing_fee"],
                private_caretaker_phone=data.get("private_caretaker_phone", ""),
                permission_attested=data.get("permission_attested", False),
                claim_phone_checked=request.user.phone_checked,
                claim_id_checked=request.user.id_checked,
                claim_caretaker_permission=bool(data.get("permission_attested")),
                nightly_rate=data.get("nightly_rate"),
                cleaning_fee=data.get("cleaning_fee", 0),
                max_guests=data.get("max_guests"),
                status="draft",
            )
            for u in data.get("units", []):
                OfferUnit.objects.create(offer=offer, **u)

        log_audit(
            actor=request.user,
            action="offer.draft_created",
            target_type="Offer",
            target_id=offer.id,
            request=request,
        )
        return Response(
            OfferUnlockedSerializer(offer, context={"unlocked": True}).data,
            status=status.HTTP_201_CREATED,
        )


class OfferSubmitView(APIView):
    def post(self, request, pk):
        offer = get_object_or_404(Offer.objects.prefetch_related("units"), pk=pk, owner=request.user)
        if not offer.place.building_name.strip():
            return Response({"detail": "Add a building name or landmark label."}, status=400)
        if offer.kind == "rent" and offer.units.count() == 0:
            return Response({"detail": "Add at least one unit before submitting."}, status=400)

        # Mirror mockAdapter.listings.nextStatusOnSubmit
        next_status = "live" if offer.verified else "under_review"
        now = timezone.now()
        offer.status = next_status
        offer.confirmed_at = now
        offer.last_heartbeat_at = now
        offer.confirmation_expires_at = now + timedelta(hours=settings.NEXA_RULES["CONFIRMATION_TTL_HOURS"])
        offer.save(update_fields=["status", "confirmed_at", "last_heartbeat_at", "confirmation_expires_at", "updated_at"])
        bump_feed_cache()
        log_audit(
            actor=request.user,
            action="offer.submitted",
            target_type="Offer",
            target_id=offer.id,
            metadata={"status": next_status},
            request=request,
        )
        return Response({"id": str(offer.id), "status": offer.status})


class OfferConfirmAvailabilityView(APIView):
    def post(self, request, pk):
        offer = get_object_or_404(Offer, pk=pk, owner=request.user)
        now = timezone.now()
        offer.availability = "available"
        offer.confirmed_at = now
        offer.last_heartbeat_at = now
        offer.confirmation_expires_at = now + timedelta(hours=settings.NEXA_RULES["CONFIRMATION_TTL_HOURS"])
        offer.save(
            update_fields=["availability", "confirmed_at", "last_heartbeat_at", "confirmation_expires_at", "updated_at"]
        )
        bump_feed_cache()
        return Response({"id": str(offer.id), "confirmed_at": offer.confirmed_at, "availability": offer.availability})


class OfferStarView(APIView):
    def post(self, request, pk):
        offer = get_object_or_404(Offer, pk=pk)
        with transaction.atomic():
            star, created = ListingStar.objects.get_or_create(user=request.user, offer=offer)
            if not created:
                star.delete()
                Offer.objects.filter(pk=offer.pk, stars_count__gt=0).update(stars_count=F("stars_count") - 1)
                starred = False
            else:
                Offer.objects.filter(pk=offer.pk).update(stars_count=F("stars_count") + 1)
                starred = True
        offer.refresh_from_db(fields=["stars_count"])
        return Response({"starred": starred, "stars_count": offer.stars_count})


class OfferReportView(APIView):
    throttle_scope = "report"

    def post(self, request, pk):
        offer = get_object_or_404(Offer, pk=pk)
        serializer = ListingReportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            offer = Offer.objects.select_for_update().get(pk=offer.pk)
            if ListingReport.objects.filter(offer=offer, reporter=request.user).exists():
                return Response(
                    {"detail": "You have already flagged this listing."},
                    status=status.HTTP_409_CONFLICT,
                )
            report = serializer.save(offer=offer, reporter=request.user, status="open")
            offer.flag_count += 1
            paused = False
            if offer.flag_count >= settings.NEXA_RULES["FLAGS_TO_PAUSE"]:
                offer.availability = "paused"
                offer.status = "paused"
                report.status = "under_review"
                report.save(update_fields=["status"])
                paused = True
                bump_feed_cache()
            offer.save(update_fields=["flag_count", "availability", "status", "updated_at"])

        log_audit(
            actor=request.user,
            action="offer.reported",
            target_type="Offer",
            target_id=offer.id,
            metadata={
                "report_id": str(report.id),
                "flag_count": offer.flag_count,
                "paused": paused,
                # No silent auto-refund unless explicitly enabled (BACKEND_RULES.md Rules 4 & 10).
                "auto_refund_triggered": False,
            },
            request=request,
        )
        return Response(
            {
                "report": ListingReportSerializer(report).data,
                "flag_count": offer.flag_count,
                "listing_paused": paused,
                "staged_review_required": paused,
            },
            status=status.HTTP_201_CREATED,
        )


class PaidCommunityListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = PaidCommunitySerializer
    ordering = ["-members_count"]

    def get_queryset(self):
        qs = PaidCommunity.objects.select_related("scout")
        area = self.request.query_params.get("area")
        if area and area != "All":
            qs = qs.filter(broad_area=area)
        return qs
