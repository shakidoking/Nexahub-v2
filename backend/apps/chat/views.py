from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.response import Response

from apps.accounts.models import User
from .models import ChatMessage, ChatThread
from .serializers import (
    ChatMessageCreateSerializer,
    ChatMessageSerializer,
    ChatThreadCreateSerializer,
    ChatThreadSerializer,
)
from .services import is_permitted_pair, mask_phone_numbers


class ChatThreadListCreateView(generics.ListCreateAPIView):
    serializer_class = ChatThreadSerializer
    ordering = ["-created_at"]

    def get_queryset(self):
        return ChatThread.objects.filter(
            Q(initiator=self.request.user) | Q(counterpart=self.request.user)
        )

    def create(self, request, *args, **kwargs):
        serializer = ChatThreadCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        counterpart = get_object_or_404(User, pk=data["counterpart_id"])
        if counterpart.id == request.user.id:
            return Response({"detail": "Cannot start a chat thread with yourself."}, status=400)

        if not is_permitted_pair(request.user.active_role, data["counterpart_role"]):
            return Response(
                {"detail": "Seeker-to-seeker chat is not permitted."},
                status=status.HTTP_403_FORBIDDEN,
            )

        thread = ChatThread.objects.create(
            channel=data["channel"],
            title=data["title"],
            subtitle=data.get("subtitle", ""),
            initiator=request.user,
            counterpart=counterpart,
            counterpart_role=data["counterpart_role"],
        )
        return Response(ChatThreadSerializer(thread).data, status=status.HTTP_201_CREATED)


class ChatMessageListCreateView(generics.ListCreateAPIView):
    serializer_class = ChatMessageSerializer
    ordering = ["created_at"]

    def _get_thread(self):
        return get_object_or_404(
            ChatThread.objects.filter(
                Q(initiator=self.request.user) | Q(counterpart=self.request.user)
            ),
            pk=self.kwargs["pk"],
        )

    def get_queryset(self):
        return ChatMessage.objects.filter(thread=self._get_thread())

    def create(self, request, *args, **kwargs):
        thread = self._get_thread()
        serializer = ChatMessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        raw_text = serializer.validated_data["text"]
        masked_text, was_masked = mask_phone_numbers(raw_text)
        msg = ChatMessage.objects.create(
            thread=thread,
            sender=request.user,
            text=masked_text,
            masked_phone=was_masked,
            booking_id=serializer.validated_data.get("booking_id"),
        )
        return Response(ChatMessageSerializer(msg).data, status=status.HTTP_201_CREATED)
