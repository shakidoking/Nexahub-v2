import uuid
from django.conf import settings
from django.db import models


class ChatThread(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    channel = models.CharField(max_length=10, choices=[("home", "Home"), ("shop", "Shop")], default="home")
    title = models.CharField(max_length=160)
    subtitle = models.CharField(max_length=200, blank=True, default="")
    initiator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="initiated_threads")
    counterpart = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="received_threads")
    counterpart_role = models.CharField(max_length=20)
    is_community_member = models.BooleanField(default=False)
    community_name = models.CharField(max_length=120, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["initiator", "-created_at"]),
            models.Index(fields=["counterpart", "-created_at"]),
        ]
        ordering = ["-created_at"]


class ChatMessage(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    thread = models.ForeignKey(ChatThread, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="sent_messages"
    )
    text = models.TextField()
    masked_phone = models.BooleanField(default=False)
    booking_id = models.UUIDField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["thread", "created_at"])]
        ordering = ["created_at"]
