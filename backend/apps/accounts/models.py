import uuid
from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models


USER_ROLE_CHOICES = [
    ("seeker", "Seeker"),
    ("scout", "Scout"),
    ("merchant", "Merchant"),
    ("fundi_crew", "Fundi"),
    ("host", "Landlord / Host"),
    ("airbnb_host", "Airbnb Host"),
]


class UserManager(BaseUserManager):
    def create_user(self, phone=None, email=None, password=None, **extra_fields):
        if not phone and not email:
            raise ValueError("Provide a phone number or email address.")
        if email:
            email = self.normalize_email(email)
        user = self.model(phone=phone or None, email=email or None, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, phone=None, email=None, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_verified", True)
        return self.create_user(phone=phone, email=email, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    phone = models.CharField(max_length=20, unique=True, null=True, blank=True)
    email = models.EmailField(unique=True, null=True, blank=True)
    name = models.CharField(max_length=120, blank=True, default="")
    handle = models.CharField(max_length=60, unique=True, null=True, blank=True)
    active_role = models.CharField(max_length=20, choices=USER_ROLE_CHOICES, default="seeker")

    # Separate verification claims — switching roles never auto-grants these.
    phone_checked = models.BooleanField(default=False)
    id_checked = models.BooleanField(default=False)
    is_verified = models.BooleanField(default=False)

    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    USERNAME_FIELD = "phone"
    REQUIRED_FIELDS = ["email"]

    objects = UserManager()

    def has_role(self, role: str) -> bool:
        return self.role_activations.filter(role=role).exists()

    def __str__(self):
        return self.handle or self.phone or self.email or str(self.id)


class RoleActivation(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="role_activations")
    role = models.CharField(max_length=20, choices=USER_ROLE_CHOICES)
    activated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "role"], name="unique_user_role"),
        ]


class UserSettings(models.Model):
    """Single UserSettings model matching frontend/src/types.ts."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="settings")
    account = models.JSONField(default=dict)
    wallet = models.JSONField(default=dict)
    preferences = models.JSONField(default=dict)
    appearance = models.JSONField(default=dict)
    notifications = models.JSONField(default=dict)
    privacy = models.JSONField(default=dict)
    device = models.JSONField(default=dict)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def default_sections(cls, user: User) -> dict:
        return {
            "account": {
                "name": user.name,
                "phone": user.phone or "",
                "username": user.handle or "",
                "bio": "",
                "avatarUri": None,
                "bannerUri": None,
                "bannerPresetId": "default",
                "homeArea": "Githurai 44",
                "activeRole": user.active_role,
            },
            "wallet": {
                "balance": settings.DEMO_WALLET_START_BALANCE if settings.ENABLE_DEMO_WALLET else 0,
                "payoutDestination": "M-Pesa",
            },
            "preferences": {
                "preferredAreas": [],
                "minRent": None,
                "maxRent": None,
                "preferredUnit": "All",
                "moveInTiming": "Flexible",
            },
            "appearance": {"themeMode": "light", "texture": "default"},
            "notifications": {"bookings": True, "chats": True, "offers": True},
            "privacy": {
                "privateProfile": False,
                "allowMessagesFrom": "Everyone",
                "blockedIds": [],
            },
            "device": {"dataSaver": False},
        }


class OtpChallenge(models.Model):
    """Hashed one-time OTP challenge with attempt lockout."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    phone = models.CharField(max_length=20, db_index=True)
    code_hash = models.CharField(max_length=128)
    attempts = models.PositiveSmallIntegerField(default=0)
    expires_at = models.DateTimeField()
    consumed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["phone", "-created_at"])]


class OAuthState(models.Model):
    """Single-use server-side OAuth state & nonce to prevent Login CSRF."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.CharField(max_length=20, default="google")
    state_hash = models.CharField(max_length=64, unique=True, db_index=True)
    nonce = models.CharField(max_length=64)
    code_challenge = models.CharField(max_length=128, blank=True, default="")
    redirect_uri = models.CharField(max_length=255, blank=True, default="")
    expires_at = models.DateTimeField()
    consumed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["provider", "expires_at"])]
