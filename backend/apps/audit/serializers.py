from rest_framework import serializers
from .models import AppNotification


class AppNotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = AppNotification
        fields = [
            "id",
            "channel",
            "title",
            "body",
            "read",
            "thread_id",
            "booking_id",
            "delivery_type",
            "created_at",
        ]
        read_only_fields = fields
