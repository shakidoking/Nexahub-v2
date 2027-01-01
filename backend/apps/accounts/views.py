import hashlib
import hmac
import secrets
import time
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.audit.services import log_audit
from .models import OtpChallenge, RoleActivation, User, UserSettings
from .serializers import (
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
        # Never return the OTP code in production responses.
        payload = {"status": "sent", "expires_in_seconds": 300, "sms_sent": sms_sent}
        if settings.DEBUG:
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
