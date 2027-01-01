from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import RoleActivation, User, UserSettings
from apps.listings.models import Offer, OfferUnit, PaidCommunity, Place
from apps.listings.views import bump_feed_cache
from apps.market.models import Product, ServiceListing


class Command(BaseCommand):
    help = "Seed idempotent local demo data for Githurai 44, Kasarani, and Kahawa West."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force",
            action="store_true",
            help="Allow running even when DJANGO_DEBUG=false.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force"]:
            raise CommandError("Refusing to seed demo data when DEBUG=False. Pass --force to override.")

        now = timezone.now()
        expires = now + timedelta(hours=settings.NEXA_RULES["CONFIRMATION_TTL_HOURS"])

        users = {}
        user_specs = [
            ("seeker", "+254700100001", "Amina Seeker", "amina_demo", True, False, False),
            ("scout", "+254700100002", "Brian Scout", "brian_g44", True, True, True),
            ("host", "+254700100003", "Grace Landlord", "grace_plots", True, True, True),
            ("airbnb_host", "+254700100004", "Kevin Stays", "kevin_kasarani", True, True, True),
            ("merchant", "+254700100005", "Mama Njeri Mart", "njeri_mart", True, True, True),
            ("fundi_crew", "+254700100006", "Juma Fundi Crew", "juma_fundi", True, False, False),
        ]
        for role, phone, name, handle, phone_ok, id_ok, verified in user_specs:
            user, _ = User.objects.get_or_create(
                phone=phone,
                defaults={
                    "name": name,
                    "handle": handle,
                    "active_role": role,
                    "phone_checked": phone_ok,
                    "id_checked": id_ok,
                    "is_verified": verified,
                },
            )
            RoleActivation.objects.get_or_create(user=user, role="seeker")
            RoleActivation.objects.get_or_create(user=user, role=role)
            UserSettings.objects.get_or_create(user=user, defaults=UserSettings.default_sections(user))
            users[role] = user

        # Places (buildings/plots shared across offers)
        p_g44, _ = Place.objects.get_or_create(
            broad_area="Githurai 44",
            plot_number="G44-108",
            defaults={
                "building_name": "Progressive Flats",
                "landmarks": [
                    {"category": "Stage", "name": "Githurai 44 Main Stage"},
                    {"category": "Supermarket", "name": "Naivas Githurai"},
                ],
                "exact_address": "Plot 108, Off Mwihoko Road, Githurai 44",
                "gps_label": "-1.201450, 36.915220",
                "gps_lat": Decimal("-1.201450"),
                "gps_lng": Decimal("36.915220"),
                "amenities": ["24/7 Water", "Token Electricity", "Security / CCTV", "Garbage Collection"],
            },
        )
        p_kasarani, _ = Place.objects.get_or_create(
            broad_area="Kasarani",
            plot_number="KSR-42B",
            defaults={
                "building_name": "Seasons Court",
                "landmarks": [
                    {"category": "Shopping", "name": "TRM Mall"},
                    {"category": "Stage", "name": "Seasons Bus Stop"},
                ],
                "exact_address": "Plot 42B, Kasarani-Mwiki Road",
                "gps_label": "-1.224810, 36.898110",
                "gps_lat": Decimal("-1.224810"),
                "gps_lng": Decimal("36.898110"),
                "amenities": ["Borehole Water", "Lift", "Parking", "Wi-Fi", "Hot Shower", "Gate Guard"],
            },
        )
        p_kahawa, _ = Place.objects.get_or_create(
            broad_area="Kahawa West",
            plot_number="KW-215",
            defaults={
                "building_name": "Jua Kali Gardens",
                "landmarks": [
                    {"category": "School", "name": "Kahawa Barracks Primary"},
                    {"category": "Hospital", "name": "Jacaranda Maternity"},
                ],
                "exact_address": "Plot 215, Kamiti Road Lane 3, Kahawa West",
                "gps_label": "-1.183920, 36.906440",
                "gps_lat": Decimal("-1.183920"),
                "gps_lng": Decimal("36.906440"),
                "amenities": ["24/7 Water", "Perimeter Wall", "Tiled Floors", "Laundry Area"],
            },
        )

        # Offers: Githurai 44 Scout offer (hidden rent & deposit) + Host offer on SAME Place
        o_g44_scout, _ = Offer.objects.get_or_create(
            place=p_g44,
            owner=users["scout"],
            kind="rent",
            defaults={
                "posted_by_role": "scout",
                "verified": True,
                "caption": "Freshly painted single rooms and bedsitters, 4 min walk to Githurai 44 stage.",
                "availability": "available",
                "status": "live",
                "claim_phone_checked": True,
                "claim_id_checked": True,
                "claim_caretaker_permission": True,
                "claim_property_visited": True,
                "confirmed_at": now,
                "confirmation_expires_at": expires,
                "last_heartbeat_at": now,
                "unlock_fee": 100,
                "rent_visibility": "location_and_rent",
                "hide_deposit": True,
                "viewing_fee": 300,
                "private_caretaker_phone": "+254700999001",
                "permission_attested": True,
            },
        )
        OfferUnit.objects.get_or_create(
            offer=o_g44_scout, unit_type="Single Room", defaults={"monthly_rent": 3500, "deposit": 3500, "quantity": 2}
        )
        OfferUnit.objects.get_or_create(
            offer=o_g44_scout, unit_type="Bedsitter", defaults={"monthly_rent": 6500, "deposit": 6500, "quantity": 1}
        )

        o_g44_host, _ = Offer.objects.get_or_create(
            place=p_g44,
            owner=users["host"],
            kind="rent",
            defaults={
                "posted_by_role": "host",
                "verified": True,
                "caption": "Direct from landlord: vacant bedsitter, zero viewing fee, free exact pin.",
                "availability": "available",
                "status": "live",
                "claim_phone_checked": True,
                "claim_id_checked": True,
                "claim_caretaker_permission": True,
                "claim_property_visited": True,
                "confirmed_at": now,
                "confirmation_expires_at": expires,
                "last_heartbeat_at": now,
                "unlock_fee": 0,
                "rent_visibility": "location_only",
                "hide_deposit": False,
                "viewing_fee": 0,
                "permission_attested": True,
            },
        )
        OfferUnit.objects.get_or_create(
            offer=o_g44_host, unit_type="Bedsitter", defaults={"monthly_rent": 6500, "deposit": 6500, "quantity": 1}
        )

        # Kasarani Scout rental + Airbnb stay
        o_kas_scout, _ = Offer.objects.get_or_create(
            place=p_kasarani,
            owner=users["scout"],
            kind="rent",
            defaults={
                "posted_by_role": "scout",
                "verified": True,
                "caption": "Spacious 1BR and 2BR units near Seasons stage with borehole water and lift.",
                "availability": "available",
                "status": "live",
                "claim_phone_checked": True,
                "claim_id_checked": True,
                "claim_caretaker_permission": True,
                "claim_property_visited": True,
                "confirmed_at": now,
                "confirmation_expires_at": expires,
                "last_heartbeat_at": now,
                "unlock_fee": 150,
                "rent_visibility": "location_only",
                "hide_deposit": False,
                "viewing_fee": 400,
                "private_caretaker_phone": "+254700999002",
                "permission_attested": True,
            },
        )
        OfferUnit.objects.get_or_create(
            offer=o_kas_scout, unit_type="1-Bedroom", defaults={"monthly_rent": 14000, "deposit": 14000, "quantity": 2}
        )
        OfferUnit.objects.get_or_create(
            offer=o_kas_scout, unit_type="2-Bedroom", defaults={"monthly_rent": 22000, "deposit": 22000, "quantity": 1}
        )

        Offer.objects.get_or_create(
            place=p_kasarani,
            owner=users["airbnb_host"],
            kind="stay",
            defaults={
                "posted_by_role": "airbnb_host",
                "verified": True,
                "caption": "Cozy furnished studio near TRM with fast Wi-Fi and self check-in.",
                "availability": "available",
                "status": "live",
                "claim_phone_checked": True,
                "claim_id_checked": True,
                "claim_caretaker_permission": True,
                "claim_property_visited": True,
                "confirmed_at": now,
                "confirmation_expires_at": expires,
                "last_heartbeat_at": now,
                "unlock_fee": 0,
                "viewing_fee": 0,
                "nightly_rate": 3500,
                "cleaning_fee": 500,
                "max_guests": 2,
                "available_dates": "Mon–Sun",
                "guest_rules": "No smoking indoors. Quiet hours after 10 PM.",
                "cancellation_terms": "Free cancel up to 24h before check-in.",
            },
        )

        # Kahawa West direct Landlord offer
        o_kw_host, _ = Offer.objects.get_or_create(
            place=p_kahawa,
            owner=users["host"],
            kind="rent",
            defaults={
                "posted_by_role": "host",
                "verified": True,
                "caption": "Quiet tiled bedsitters along Kamiti Road. Owner managed.",
                "availability": "available",
                "status": "live",
                "claim_phone_checked": True,
                "claim_id_checked": True,
                "claim_caretaker_permission": True,
                "claim_property_visited": True,
                "confirmed_at": now,
                "confirmation_expires_at": expires,
                "last_heartbeat_at": now,
                "unlock_fee": 0,
                "rent_visibility": "location_only",
                "hide_deposit": False,
                "viewing_fee": 0,
                "permission_attested": True,
            },
        )
        OfferUnit.objects.get_or_create(
            offer=o_kw_host, unit_type="Bedsitter", defaults={"monthly_rent": 7500, "deposit": 7500, "quantity": 3}
        )

        # Paid Community
        PaidCommunity.objects.get_or_create(
            name="Githurai 44 Verified Rooms",
            broad_area="Githurai 44",
            scout=users["scout"],
            defaults={
                "monthly_fee": 250,
                "members_count": 48,
                "listings_count": 104,
                "perk_summary": "Direct GPS pins and early vacancy alerts in Githurai 44.",
            },
        )

        # Market Products (separate from housing)
        products = [
            ("2-Burner Table Gas Cooker", "Appliances", "New", 2800, 12, "Githurai 44", "flat", 200),
            ("32\" Frameless Smart TV", "TVs & Electronics", "Refurbished", 13500, 4, "Kasarani", "free", 0),
            ("5x6 Mahogany Bedframe", "Furniture", "New", 11500, 5, "Kahawa West", "flat", 500),
        ]
        for title, cat, cond, price, stock, area, dtype, dfee in products:
            Product.objects.get_or_create(
                merchant=users["merchant"],
                title=title,
                defaults={
                    "category": cat,
                    "condition": cond,
                    "price": price,
                    "stock": stock,
                    "shop_area": area,
                    "delivery_type": dtype,
                    "delivery_fee": dfee,
                    "description": f"Available for local pickup or delivery in {area}.",
                },
            )

        # Market Services (Fundi)
        services = [
            ("Emergency Plumbing & Leak Repair", "Repairs & Fundi", "Githurai 44", "on_site", "hourly", 600, "Mon–Sat, 8am–6pm"),
            ("Laptop & Phone Screen Fix", "Repairs & Fundi", "Kasarani", "in_shop", "fixed", 1500, "Tue–Sun, 9am–7pm"),
            ("Bedsitter Move-Out Deep Cleaning", "Cleaning", "Kahawa West", "both", "quote", 2000, "Daily by appointment"),
        ]
        for title, cat, area, smode, pmode, price, avail in services:
            ServiceListing.objects.get_or_create(
                provider=users["fundi_crew"],
                title=title,
                defaults={
                    "category": cat,
                    "service_area": area,
                    "service_mode": smode,
                    "pricing_mode": pmode,
                    "base_price": price,
                    "availability_label": avail,
                    "description": f"Trusted local Fundi crew serving {area} and nearby estates.",
                    "status": "live",
                },
            )

        bump_feed_cache()
        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {User.objects.count()} users, {Place.objects.count()} places, "
                f"{Offer.objects.count()} offers, {Product.objects.count()} products, "
                f"{ServiceListing.objects.count()} services."
            )
        )
