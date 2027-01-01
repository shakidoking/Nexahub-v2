from datetime import timedelta

from django.contrib.auth.hashers import make_password
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import RoleActivation, User
from apps.bookings.models import EscrowBooking, UnlockGrant
from apps.bookings.services import compute_fee_quote, payment_adapter
from apps.bookings.tasks import expire_unanswered_viewing_holds
from apps.chat.services import is_permitted_pair, mask_phone_numbers
from apps.listings.models import ListingReport, Offer, OfferUnit, Place
from apps.listings.serializers import OfferPublicSerializer, OfferUnlockedSerializer
from apps.market.models import Product, ShopOrder


class SecurityAndBusinessRulesTests(TestCase):
    def setUp(self):
        self.scout = User.objects.create_user(phone="+254700000001", name="Scout Sam", handle="scout_sam")
        self.host = User.objects.create_user(phone="+254700000004", name="Grace Host", handle="grace_host")
        self.merchant = User.objects.create_user(phone="+254700000005", name="Shop Mama", handle="shop_mama")
        self.seeker1 = User.objects.create_user(phone="+254700000002", name="Seeker One", handle="seeker_1")
        self.seeker2 = User.objects.create_user(phone="+254700000003", name="Seeker Two", handle="seeker_2")
        RoleActivation.objects.create(user=self.scout, role="scout")
        RoleActivation.objects.create(user=self.host, role="host")
        RoleActivation.objects.create(user=self.merchant, role="merchant")
        RoleActivation.objects.create(user=self.seeker1, role="seeker")
        RoleActivation.objects.create(user=self.seeker2, role="seeker")

        self.place = Place.objects.create(
            building_name="Sunrise Court",
            plot_number="G44-12",
            broad_area="Githurai 44",
            exact_address="Plot 12, Behind Main Stage",
            gps_label="-1.201234, 36.912345",
        )
        self.offer = Offer.objects.create(
            place=self.place,
            kind="rent",
            posted_by_role="scout",
            owner=self.scout,
            status="live",
            availability="available",
            unlock_fee=150,
            viewing_fee=400,
            rent_visibility="location_and_rent",
            hide_deposit=True,
            private_caretaker_phone="+254799999999",
        )
        OfferUnit.objects.create(offer=self.offer, unit_type="Bedsitter", monthly_rent=7500, deposit=7500)

    def test_public_serializer_never_leaks_locked_fields(self):
        data = OfferPublicSerializer(self.offer, context={"unlocked": False}).data
        self.assertNotIn("exact_address", data)
        self.assertNotIn("gps_label", data)
        self.assertNotIn("gps_lat", data)
        self.assertNotIn("private_caretaker_phone", data)
        self.assertIsNone(data["units"][0]["monthly_rent"])
        self.assertIsNone(data["units"][0]["deposit"])

    def test_unlocked_serializer_reveals_location_and_pricing_without_caretaker_phone(self):
        data = OfferUnlockedSerializer(self.offer, context={"unlocked": True}).data
        self.assertEqual(data["exact_address"], "Plot 12, Behind Main Stage")
        self.assertEqual(data["units"][0]["monthly_rent"], 7500)
        self.assertEqual(data["units"][0]["deposit"], 7500)
        self.assertNotIn("private_caretaker_phone", data)

    def test_chat_blocks_seeker_to_seeker_and_masks_phones(self):
        self.assertFalse(is_permitted_pair("seeker", "seeker"))
        self.assertTrue(is_permitted_pair("seeker", "scout"))
        masked, changed = mask_phone_numbers("Call me on 0712 345 678 or +254712345678")
        self.assertTrue(changed)
        self.assertNotIn("0712", masked)
        self.assertNotIn("+254", masked)

    def test_fee_quote_credits_unlock_and_airbnb_hold(self):
        q = compute_fee_quote(
            kind="rent", viewing_fee=400, nightly_rate=0, cleaning_fee=0, unlock_fee=150, unlock_paid=True
        )
        self.assertEqual(q.unlock_credit, 150)
        self.assertEqual(q.total_fee, 250)
        self.assertEqual(q.hold_amount, 100)
        self.assertEqual(q.balance_due, 150)

        ab = compute_fee_quote(
            kind="stay", viewing_fee=0, nightly_rate=3000, cleaning_fee=500, unlock_fee=0, unlock_paid=False
        )
        self.assertEqual(ab.hold_amount, 350)

    def test_two_unique_flags_pause_listing_without_auto_refund(self):
        client = APIClient()
        client.force_authenticate(user=self.seeker1)
        r1 = client.post(f"/api/v1/listings/{self.offer.id}/report/", {"reason": "Taken"}, format="json")
        self.assertEqual(r1.status_code, 201)
        self.assertFalse(r1.data["listing_paused"])

        client.force_authenticate(user=self.seeker2)
        r2 = client.post(f"/api/v1/listings/{self.offer.id}/report/", {"reason": "Wrong photos"}, format="json")
        self.assertEqual(r2.status_code, 201)
        self.assertTrue(r2.data["listing_paused"])
        self.offer.refresh_from_db()
        self.assertEqual(self.offer.availability, "paused")
        self.assertEqual(self.offer.status, "paused")
        self.assertTrue(ListingReport.objects.filter(offer=self.offer, status="under_review").exists())

    def test_unlock_idempotency_prevents_double_charge(self):
        client = APIClient()
        client.force_authenticate(user=self.seeker1)
        headers = {"HTTP_IDEMPOTENCY_KEY": "idem-unlock-1"}
        r1 = client.post(f"/api/v1/listings/{self.offer.id}/unlock/", {}, format="json", **headers)
        r2 = client.post(f"/api/v1/listings/{self.offer.id}/unlock/", {}, format="json", **headers)
        self.assertEqual(r1.status_code, 201)
        self.assertEqual(r2.status_code, 201)
        self.assertEqual(UnlockGrant.objects.filter(user=self.seeker1, offer=self.offer).count(), 1)
        self.assertEqual(payment_adapter.get_balance(self.seeker1), 50000 - 150)

    def test_pin_lockout_after_five_wrong_attempts(self):
        booking = EscrowBooking.objects.create(
            offer=self.offer,
            seeker=self.seeker1,
            kind="viewing",
            scheduled_for="Tomorrow 10am",
            raw_total_fee=400,
            total_fee=400,
            hold_amount=100,
            balance_due=300,
            amount_held=400,
            reply_deadline_at=timezone.now() + timedelta(hours=2),
            check_in_pin_hash=make_password("123456"),
            stage_status="paid",
        )
        client = APIClient()
        client.force_authenticate(user=self.scout)
        for _ in range(5):
            resp = client.post(f"/api/v1/bookings/{booking.id}/release/", {"code": "000000"}, format="json")
            self.assertEqual(resp.status_code, 400)
        locked = client.post(f"/api/v1/bookings/{booking.id}/release/", {"code": "123456"}, format="json")
        self.assertEqual(locked.status_code, 429)

    def test_feed_cursor_pagination_prioritizes_host_over_scout(self):
        Offer.objects.create(
            place=self.place,
            kind="rent",
            posted_by_role="host",
            owner=self.host,
            status="live",
            availability="available",
            unlock_fee=0,
            viewing_fee=0,
        )
        client = APIClient()
        resp = client.get("/api/v1/listings/?area=Githurai%2044")
        self.assertEqual(resp.status_code, 200)
        roles = [row["posted_by_role"] for row in resp.data["results"]]
        self.assertEqual(roles, ["host", "scout"])

    def test_chat_api_blocks_seeker_pair_and_masks_phone_server_side(self):
        client = APIClient()
        client.force_authenticate(user=self.seeker1)
        blocked = client.post(
            "/api/v1/chat/threads/",
            {
                "counterpart_id": str(self.seeker2.id),
                "counterpart_role": "seeker",
                "channel": "home",
                "title": "Should Fail",
            },
            format="json",
        )
        self.assertEqual(blocked.status_code, 403)

        ok_thread = client.post(
            "/api/v1/chat/threads/",
            {
                "counterpart_id": str(self.scout.id),
                "counterpart_role": "scout",
                "channel": "home",
                "title": "Sunrise Court",
            },
            format="json",
        )
        self.assertEqual(ok_thread.status_code, 201)
        tid = ok_thread.data["id"]

        msg = client.post(
            f"/api/v1/chat/threads/{tid}/messages/",
            {"text": "Call 0712345678 outside app"},
            format="json",
        )
        self.assertEqual(msg.status_code, 201)
        self.assertTrue(msg.data["masked_phone"])
        self.assertNotIn("0712345678", msg.data["text"])

    def test_shop_order_delivery_code_release_and_lockout(self):
        product = Product.objects.create(
            merchant=self.merchant,
            title="Gas Cooker",
            category="Appliances",
            price=2500,
            stock=3,
            shop_area="Githurai 44",
            delivery_type="flat",
            delivery_fee=200,
        )
        client = APIClient()
        client.force_authenticate(user=self.seeker1)
        created = client.post(
            "/api/v1/orders/",
            {"product_id": str(product.id), "quantity": 1},
            format="json",
            HTTP_IDEMPOTENCY_KEY="idem-order-1",
        )
        self.assertEqual(created.status_code, 201)
        order_id = created.data["order"]["id"]
        code = created.data["delivery_code"]
        product.refresh_from_db()
        self.assertEqual(product.stock, 2)

        client.force_authenticate(user=self.merchant)
        released = client.post(f"/api/v1/orders/{order_id}/deliver/", {"code": code}, format="json")
        self.assertEqual(released.status_code, 200)
        self.assertEqual(released.data["status"], "delivered")

        bad_order = ShopOrder.objects.create(
            buyer=self.seeker1,
            seller=self.merchant,
            product=product,
            total_amount=2700,
            delivery_code_hash=make_password("654321"),
            status="in_transit",
        )
        for _ in range(5):
            r = client.post(f"/api/v1/orders/{bad_order.id}/deliver/", {"code": "000000"}, format="json")
            self.assertEqual(r.status_code, 400)
        locked = client.post(f"/api/v1/orders/{bad_order.id}/deliver/", {"code": "654321"}, format="json")
        self.assertEqual(locked.status_code, 429)

    def test_expired_viewing_hold_auto_refunds_after_two_hours(self):
        payment_adapter.post_entry(
            user=self.seeker1, entry_type="hold", amount=-100, reference="test-hold-1", note="hold"
        )
        booking = EscrowBooking.objects.create(
            offer=self.offer,
            seeker=self.seeker1,
            kind="viewing",
            scheduled_for="Today",
            raw_total_fee=400,
            total_fee=400,
            hold_amount=100,
            balance_due=300,
            amount_held=100,
            reply_deadline_at=timezone.now() - timedelta(minutes=5),
            stage_status="pending_hold",
            status="held",
        )
        refunded_count = expire_unanswered_viewing_holds()
        self.assertEqual(refunded_count, 1)
        booking.refresh_from_db()
        self.assertEqual(booking.stage_status, "unconfirmed")
        self.assertEqual(booking.status, "refunded")
        self.assertEqual(booking.amount_held, 0)
        self.assertEqual(payment_adapter.get_balance(self.seeker1), 50000)

    def test_google_oauth_enforces_state_cookie_single_use_and_nonce(self):
        from unittest.mock import patch
        from django.conf import settings as django_settings
        from django.test import override_settings
        from apps.accounts.models import OAuthState

        client = APIClient()
        with override_settings(GOOGLE_OAUTH_CLIENT_ID_WEB="test-web-client-id"):
            start = client.post("/api/v1/auth/google/start/", {}, format="json")
            self.assertEqual(start.status_code, 200)
            state = start.data["state"]
            nonce = start.data["nonce"]
            cookie = start.cookies.get("nexahub_oauth_state")
            self.assertIsNotNone(cookie)
            self.assertEqual(cookie.value, state)
            self.assertTrue(cookie["httponly"])

            # 1) Wrong/missing state is blocked.
            bad_state = client.post(
                "/api/v1/auth/google/verify/",
                {"state": "attacker-forged-state", "id_token": "fake"},
                format="json",
            )
            self.assertEqual(bad_state.status_code, 403)

            # 2) Valid state + matching nonce creates user without auto-verifying phone/ID.
            valid_claims = {
                "iss": django_settings.GOOGLE_OAUTH_ALLOWED_ISSUERS[0],
                "aud": "test-web-client-id",
                "exp": str(int(timezone.now().timestamp()) + 300),
                "email_verified": "true",
                "email": "dave.test@example.com",
                "name": "Dave Test",
                "sub": "google-sub-123",
                "nonce": nonce,
            }
            with patch("apps.accounts.google_auth._fetch_tokeninfo", return_value=valid_claims):
                ok = client.post(
                    "/api/v1/auth/google/verify/",
                    {"state": state, "id_token": "valid-token"},
                    format="json",
                )
            self.assertEqual(ok.status_code, 200)
            self.assertIn("access", ok.data)
            self.assertIn("refresh", ok.data)
            self.assertEqual(ok.data["user"]["email"], "dave.test@example.com")
            self.assertFalse(ok.data["user"]["phone_checked"])
            self.assertFalse(ok.data["user"]["id_checked"])

            # 3) Replay of consumed state is blocked.
            with patch("apps.accounts.google_auth._fetch_tokeninfo", return_value=valid_claims):
                replay = client.post(
                    "/api/v1/auth/google/verify/",
                    {"state": state, "id_token": "valid-token"},
                    format="json",
                )
            self.assertEqual(replay.status_code, 403)

            # 4) Expired state is blocked.
            s2 = client.post("/api/v1/auth/google/start/", {}, format="json")
            OAuthState.objects.update(expires_at=timezone.now() - timedelta(minutes=1))
            expired = client.post(
                "/api/v1/auth/google/verify/",
                {"state": s2.data["state"], "id_token": "valid-token"},
                format="json",
            )
            self.assertEqual(expired.status_code, 403)

            # 5) Mismatched nonce is blocked.
            s3 = client.post("/api/v1/auth/google/start/", {}, format="json")
            wrong_nonce_claims = {**valid_claims, "nonce": "wrong-nonce"}
            with patch("apps.accounts.google_auth._fetch_tokeninfo", return_value=wrong_nonce_claims):
                bad_nonce = client.post(
                    "/api/v1/auth/google/verify/",
                    {"state": s3.data["state"], "id_token": "valid-token"},
                    format="json",
                )
            self.assertEqual(bad_nonce.status_code, 403)

            # 6) Unverified email is blocked.
            s4 = client.post("/api/v1/auth/google/start/", {}, format="json")
            unverified_claims = {**valid_claims, "nonce": s4.data["nonce"], "email_verified": "false"}
            with patch("apps.accounts.google_auth._fetch_tokeninfo", return_value=unverified_claims):
                bad_email = client.post(
                    "/api/v1/auth/google/verify/",
                    {"state": s4.data["state"], "id_token": "valid-token"},
                    format="json",
                )
            self.assertEqual(bad_email.status_code, 403)

            # 7) Wrong audience (aud) is blocked.
            s5 = client.post("/api/v1/auth/google/start/", {}, format="json")
            bad_aud_claims = {**valid_claims, "nonce": s5.data["nonce"], "aud": "other-app-client-id"}
            with patch("apps.accounts.google_auth._fetch_tokeninfo", return_value=bad_aud_claims):
                bad_aud = client.post(
                    "/api/v1/auth/google/verify/",
                    {"state": s5.data["state"], "id_token": "valid-token"},
                    format="json",
                )
            self.assertEqual(bad_aud.status_code, 403)
