import uuid
from django.conf import settings
from django.db import models


class AuditLog(models.Model):
    """Append-only security and financial audit log."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audit_events",
    )
    action = models.CharField(max_length=80, db_index=True)
    target_type = models.CharField(max_length=60)
    target_id = models.CharField(max_length=80)
    metadata = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=["target_type", "target_id", "-created_at"]),
            models.Index(fields=["actor", "-created_at"]),
        ]
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValueError("AuditLog entries are append-only and cannot be modified.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValueError("AuditLog entries are append-only and cannot be deleted.")


class AppNotification(models.Model):
    CHANNEL_CHOICES = [
        ("home", "Home"),
        ("shop", "Shop"),
        ("system", "System"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    channel = models.CharField(max_length=16, choices=CHANNEL_CHOICES, default="system")
    title = models.CharField(max_length=140)
    body = models.TextField()
    read = models.BooleanField(default=False, db_index=True)
    thread_id = models.CharField(max_length=80, blank=True, default="")
    booking_id = models.CharField(max_length=80, blank=True, default="")
    delivery_type = models.CharField(max_length=16, default="in_app")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["user", "read", "-created_at"])]
        ordering = ["-created_at"]
