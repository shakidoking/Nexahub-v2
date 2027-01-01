from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AppNotification
from .serializers import AppNotificationSerializer


class NotificationListView(generics.ListAPIView):
    serializer_class = AppNotificationSerializer
    ordering = ["-created_at"]

    def get_queryset(self):
        return AppNotification.objects.filter(user=self.request.user)


class NotificationMarkReadView(APIView):
    def post(self, request, pk):
        notif = get_object_or_404(AppNotification, pk=pk, user=request.user)
        if not notif.read:
            notif.read = True
            notif.save(update_fields=["read"])
        return Response(AppNotificationSerializer(notif).data, status=status.HTTP_200_OK)
