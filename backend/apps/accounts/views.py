import hashlib
import hmac
import secrets
import time
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction
from django.utils import timezone
from django.http import HttpResponse
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.audit.services import log_audit
from .google_auth import GoogleAuthError, allowed_google_client_ids, hash_state, verify_google_id_token
from .models import OAuthState, OtpChallenge, RoleActivation, User, UserSettings
from .serializers import (
    GoogleOAuthStartSerializer,
    GoogleOAuthVerifySerializer,
    MediaUploadSignatureSerializer,
    OtpRequestSerializer,
    OtpVerifySerializer,
    RoleActivateSerializer,
    UserProfileSerializer,
    UserSettingsSerializer,
)
from .sms import send_otp_sms


class OtpRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "otp_request"

    def post(self, request):
        serializer = OtpRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone = serializer.validated_data["phone"]

        code = f"{secrets.randbelow(1_000_000):06d}"
        OtpChallenge.objects.create(
            phone=phone,
            code_hash=make_password(code),
            expires_at=timezone.now() + timedelta(minutes=5),
        )
        sms_sent = send_otp_sms(phone=phone, code=code)
        allow_demo = settings.DEBUG or (not sms_sent and getattr(settings, "ALLOW_DEMO_OTP", False))
        if not sms_sent and not allow_demo:
            return Response(
                {"detail": "SMS OTP delivery is unavailable. Please verify Africa's Talking credentials or try again shortly."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        # Never return the OTP code when real SMS is active or ALLOW_DEMO_OTP=false in production.
        payload = {
            "status": "sent",
            "expires_in_seconds": 300,
            "sms_sent": sms_sent,
            "demo_mode": bool(not sms_sent and allow_demo),
        }
        if allow_demo:
            payload["dev_code"] = code
        return Response(payload, status=status.HTTP_200_OK)


class OtpVerifyView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "otp_verify"

    def post(self, request):
        serializer = OtpVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone = serializer.validated_data["phone"]
        code = serializer.validated_data["code"]
        name = serializer.validated_data.get("name", "").strip()

        with transaction.atomic():
            challenge = (
                OtpChallenge.objects.select_for_update()
                .filter(phone=phone, consumed_at__isnull=True)
                .order_by("-created_at")
                .first()
            )
            if not challenge or challenge.expires_at < timezone.now():
                return Response({"detail": "OTP expired or not found."}, status=status.HTTP_400_BAD_REQUEST)
            if challenge.attempts >= settings.NEXA_RULES["MAX_PIN_ATTEMPTS"]:
                return Response({"detail": "Too many attempts. Request a new OTP."}, status=status.HTTP_429_TOO_MANY_REQUESTS)

            if not check_password(code, challenge.code_hash):
                challenge.attempts += 1
                challenge.save(update_fields=["attempts"])
                return Response({"detail": "Invalid OTP code."}, status=status.HTTP_400_BAD_REQUEST)

            challenge.consumed_at = timezone.now()
            challenge.save(update_fields=["consumed_at"])

            user, created = User.objects.get_or_create(
                phone=phone,
                defaults={"name": name, "phone_checked": True, "active_role": "seeker"},
            )
            if not user.phone_checked:
                user.phone_checked = True
                user.save(update_fields=["phone_checked"])
            RoleActivation.objects.get_or_create(user=user, role="seeker")
            if not hasattr(user, "settings"):
                UserSettings.objects.create(user=user, **UserSettings.default_sections(user))

        refresh = RefreshToken.for_user(user)
        log_audit(
            actor=user,
            action="auth.otp_login",
            target_type="User",
            target_id=user.id,
            metadata={"created": created},
            request=request,
        )
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )


class GoogleOAuthStartView(APIView):
    """Issue single-use OAuth state & nonce to prevent Login CSRF."""

    permission_classes = [AllowAny]
    throttle_scope = "oauth_start"

    def post(self, request):
        serializer = GoogleOAuthStartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        raw_state = secrets.token_urlsafe(32)
        nonce = secrets.token_urlsafe(24)
        ttl = settings.OAUTH_STATE_TTL_SECONDS

        OAuthState.objects.create(
            provider="google",
            state_hash=hash_state(raw_state),
            nonce=nonce,
            code_challenge=serializer.validated_data.get("code_challenge", ""),
            redirect_uri=serializer.validated_data.get("redirect_uri", ""),
            expires_at=timezone.now() + timedelta(seconds=ttl),
        )

        resp = Response(
            {
                "state": raw_state,
                "nonce": nonce,
                "expires_in_seconds": ttl,
                "client_ids_configured": bool(allowed_google_client_ids()),
                "web_client_id": getattr(settings, "GOOGLE_OAUTH_CLIENT_ID_WEB", ""),
                "android_client_id": getattr(settings, "GOOGLE_OAUTH_CLIENT_ID_ANDROID", ""),
            },
            status=status.HTTP_200_OK,
        )
        resp.set_cookie(
            key=settings.OAUTH_STATE_COOKIE_NAME,
            value=raw_state,
            max_age=ttl,
            httponly=True,
            secure=not settings.DEBUG,
            samesite="Lax",
            path="/api/v1/auth/google/",
        )
        return resp


class GoogleOAuthCallbackView(APIView):
    """HTTPS redirect bridge forwarding Google OAuth response back into the mobile app."""

    permission_classes = [AllowAny]

    def get(self, request):
        html = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Returning to Nexa Hub...</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #F8F7F4; color: #0F172A; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; text-align: center; }
    .card { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; padding: 28px 24px; max-width: 340px; width: 100%; }
    a.btn { display: inline-block; margin-top: 16px; padding: 12px 20px; border-radius: 999px; background: #0F172A; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <h2 style="margin:0 0 8px;">Returning to Nexa Hub</h2>
    <p style="margin:0;color:#475569;font-size:14px;">Tap below if the app does not open automatically.</p>
    <a id="open-app" class="btn" href="nexahub://oauth-callback">Open Nexa Hub</a>
  </div>
  <script>
    (function () {
      var target = "nexahub://oauth-callback" + (window.location.hash || window.location.search || "");
      var link = document.getElementById("open-app");
      if (link) link.href = target;
      window.location.replace(target);
    })();
  </script>
</body>
</html>"""
        resp = HttpResponse(html, content_type="text/html; charset=utf-8")
        resp["Cache-Control"] = "no-store"
        return resp


class GoogleOAuthVerifyView(APIView):
    """Verify OAuth state (single-use + cookie match), nonce, and Google ID token."""

    permission_classes = [AllowAny]
    throttle_scope = "oauth_verify"

    def post(self, request):
        serializer = GoogleOAuthVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        submitted_state = serializer.validated_data["state"]
        id_token = serializer.validated_data["id_token"]
        cookie_name = settings.OAUTH_STATE_COOKIE_NAME
        cookie_state = request.COOKIES.get(cookie_name)

        def _reject(detail: str, code=status.HTTP_403_FORBIDDEN):
            error_resp = Response({"detail": detail}, status=code)
            error_resp.delete_cookie(cookie_name, path="/api/v1/auth/google/")
            return error_resp

        # Enforce constant-time cookie match whenever a cookie is carried (web/hybrid).
        if cookie_state and not hmac.compare_digest(cookie_state, submitted_state):
            return _reject("OAuth state mismatch. Request blocked.")

        with transaction.atomic():
            oauth_state = (
                OAuthState.objects.select_for_update()
                .filter(provider="google", state_hash=hash_state(submitted_state))
                .first()
            )
            if not oauth_state:
                return _reject("Invalid OAuth state.")
            if oauth_state.consumed_at is not None:
                return _reject("OAuth state has already been used.")
            if oauth_state.expires_at < timezone.now():
                return _reject("OAuth state has expired.")

            # Consume atomically before token verification so failed attempts cannot replay state.
            oauth_state.consumed_at = timezone.now()
            oauth_state.save(update_fields=["consumed_at"])
            expected_nonce = oauth_state.nonce

        try:
            claims = verify_google_id_token(id_token)
        except GoogleAuthError as exc:
            return _reject(str(exc), code=status.HTTP_403_FORBIDDEN)

        if not claims["nonce"] or not hmac.compare_digest(claims["nonce"], expected_nonce):
            return _reject("OAuth nonce mismatch. Request blocked.")

        with transaction.atomic():
            # Email sign-in never auto-grants phone_checked or id_checked.
            user, created = User.objects.get_or_create(
                email=claims["email"],
                defaults={"name": claims["name"], "active_role": "seeker"},
            )
            if not user.name and claims["name"]:
                user.name = claims["name"]
                user.save(update_fields=["name", "updated_at"])
            RoleActivation.objects.get_or_create(user=user, role="seeker")
            if not hasattr(user, "settings"):
                UserSettings.objects.create(user=user, **UserSettings.default_sections(user))

        refresh = RefreshToken.for_user(user)
        log_audit(
            actor=user,
            action="auth.google_login",
            target_type="User",
            target_id=user.id,
            metadata={"created": created},
            request=request,
        )
        ok_resp = Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )
        ok_resp.delete_cookie(cookie_name, path="/api/v1/auth/google/")
        return ok_resp


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        token = request.data.get("refresh")
        if not token:
            return Response({"detail": "Refresh token required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            RefreshToken(token).blacklist()
        except TokenError:
            return Response({"detail": "Invalid refresh token."}, status=status.HTTP_400_BAD_REQUEST)
        log_audit(actor=request.user, action="auth.logout", target_type="User", target_id=request.user.id, request=request)
        return Response({"status": "logged_out"})


class MeView(APIView):
    def get(self, request):
        return Response(UserProfileSerializer(request.user).data)


class MeSettingsView(APIView):
    def get(self, request):
        user_settings, _ = UserSettings.objects.get_or_create(
            user=request.user,
            defaults=UserSettings.default_sections(request.user),
        )
        return Response(UserSettingsSerializer(user_settings).data)

    def patch(self, request):
        user_settings, _ = UserSettings.objects.get_or_create(
            user=request.user,
            defaults=UserSettings.default_sections(request.user),
        )
        serializer = UserSettingsSerializer(user_settings, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class RoleActivateView(APIView):
    def post(self, request):
        serializer = RoleActivateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        role = serializer.validated_data["role"]
        set_active = serializer.validated_data["set_active"]

        # Deliberate role activation never auto-grants verification flags.
        RoleActivation.objects.get_or_create(user=request.user, role=role)
        if set_active and request.user.active_role != role:
            request.user.active_role = role
            request.user.save(update_fields=["active_role", "updated_at"])

        log_audit(
            actor=request.user,
            action="role.activate",
            target_type="User",
            target_id=request.user.id,
            metadata={"role": role, "set_active": set_active},
            request=request,
        )
        return Response(UserProfileSerializer(request.user).data)


class MediaUploadSignatureView(APIView):
    """Issue short-lived Cloudinary signed direct-upload params scoped to user."""

    def post(self, request):
        serializer = MediaUploadSignatureSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        if not settings.CLOUDINARY_API_SECRET or not settings.CLOUDINARY_CLOUD_NAME:
            return Response(
                {"detail": "Media uploads are not configured yet."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        timestamp = int(time.time())
        folder = f"nexahub/{serializer.validated_data['folder']}/{request.user.id}"
        params_to_sign = f"folder={folder}&timestamp={timestamp}{settings.CLOUDINARY_API_SECRET}"
        signature = hmac.new(
            settings.CLOUDINARY_API_SECRET.encode("utf-8"),
            params_to_sign.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

        return Response(
            {
                "cloud_name": settings.CLOUDINARY_CLOUD_NAME,
                "api_key": settings.CLOUDINARY_API_KEY,
                "timestamp": timestamp,
                "folder": folder,
                "resource_type": serializer.validated_data["resource_type"],
                "signature": signature,
            }
        )
