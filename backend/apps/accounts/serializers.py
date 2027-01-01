import re
from rest_framework import serializers
from .models import USER_ROLE_CHOICES, User, UserSettings

KE_PHONE_RE = re.compile(r"^\+254[17]\d{8}$")


def normalize_ke_phone(raw: str) -> str:
    cleaned = re.sub(r"[\s-]", "", raw or "")
    if cleaned.startswith("0") and len(cleaned) == 10:
        cleaned = "+254" + cleaned[1:]
    elif cleaned.startswith("254") and len(cleaned) == 12:
        cleaned = "+" + cleaned
    if not KE_PHONE_RE.match(cleaned):
        raise serializers.ValidationError("Enter a valid Kenyan +254 mobile number.")
    return cleaned


class OtpRequestSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=20)

    def validate_phone(self, value):
        return normalize_ke_phone(value)


class OtpVerifySerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=20)
    code = serializers.RegexField(regex=r"^\d{6}$")
    name = serializers.CharField(max_length=120, required=False, allow_blank=True)

    def validate_phone(self, value):
        return normalize_ke_phone(value)


class GoogleOAuthStartSerializer(serializers.Serializer):
    code_challenge = serializers.CharField(max_length=128, required=False, allow_blank=True, default="")
    redirect_uri = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")


class GoogleOAuthVerifySerializer(serializers.Serializer):
    state = serializers.CharField(max_length=128)
    id_token = serializers.CharField(max_length=4096)


class RoleActivateSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=[r[0] for r in USER_ROLE_CHOICES])
    set_active = serializers.BooleanField(default=True)


class UserProfileSerializer(serializers.ModelSerializer):
    activated_roles = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "phone",
            "email",
            "name",
            "handle",
            "active_role",
            "activated_roles",
            "phone_checked",
            "id_checked",
            "is_verified",
            "created_at",
        ]
        read_only_fields = fields

    def get_activated_roles(self, obj):
        return list(obj.role_activations.values_list("role", flat=True))


class UserSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserSettings
        fields = [
            "account",
            "wallet",
            "preferences",
            "appearance",
            "notifications",
            "privacy",
            "device",
            "updated_at",
        ]
        read_only_fields = ["wallet", "updated_at"]


class MediaUploadSignatureSerializer(serializers.Serializer):
    resource_type = serializers.ChoiceField(choices=["image", "video"], default="image")
    content_type = serializers.CharField(max_length=60)
    size_bytes = serializers.IntegerField(min_value=1)
    folder = serializers.ChoiceField(choices=["listings", "products", "services", "profiles", "disputes"])

    def validate(self, attrs):
        rtype = attrs["resource_type"]
        ctype = attrs["content_type"].lower()
        size = attrs["size_bytes"]
        if rtype == "image":
            if ctype not in {"image/jpeg", "image/png", "image/webp"}:
                raise serializers.ValidationError("Unsupported image MIME type.")
            if size > 10 * 1024 * 1024:
                raise serializers.ValidationError("Image exceeds 10 MB limit.")
        else:
            if ctype not in {"video/mp4", "video/quicktime"}:
                raise serializers.ValidationError("Unsupported video MIME type.")
            if size > 50 * 1024 * 1024:
                raise serializers.ValidationError("Video exceeds 50 MB limit.")
        return attrs
