from django.urls import path
from .views import ChatMessageListCreateView, ChatThreadListCreateView

urlpatterns = [
    path("chat/threads/", ChatThreadListCreateView.as_view(), name="chat-thread-list-create"),
    path("chat/threads/<uuid:pk>/messages/", ChatMessageListCreateView.as_view(), name="chat-message-list-create"),
]
