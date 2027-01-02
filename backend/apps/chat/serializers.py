from rest_framework import serializers
from .models import ChatMessage, ChatThread


class ChatMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatMessage
        fields = ["id", "thread", "sender", "text", "masked_phone", "booking_id", "created_at"]
        read_only_fields = ["id", "thread", "sender", "masked_phone", "created_at"]


class ChatMessageCreateSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=2000, trim_whitespace=True)
    booking_id = serializers.UUIDField(required=False, allow_null=True, default=None)


class ChatThreadCreateSerializer(serializers.Serializer):
    counterpart_id = serializers.UUIDField()
    counterpart_role = serializers.CharField(max_length=20)
    channel = serializers.ChoiceField(choices=["home", "shop"], default="home")
    title = serializers.CharField(max_length=160)
    subtitle = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")


class ChatThreadSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatThread
        fields = [
            "id",
            "channel",
            "title",
            "subtitle",
            "initiator",
            "counterpart",
            "counterpart_role",
            "is_community_member",
            "community_name",
            "created_at",
        ]
        read_only_fields = fields
