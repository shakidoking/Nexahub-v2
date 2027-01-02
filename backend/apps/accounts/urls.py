from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    GoogleOAuthCallbackView,
    GoogleOAuthStartView,
    GoogleOAuthVerifyView,
    LogoutView,
    MeSettingsView,
    MeView,
    MediaUploadSignatureView,
    OtpRequestView,
    OtpVerifyView,
    RoleActivateView,
)

urlpatterns = [
    path("auth/otp/request/", OtpRequestView.as_view(), name="otp-request"),
    path("auth/otp/verify/", OtpVerifyView.as_view(), name="otp-verify"),
    path("auth/google/start/", GoogleOAuthStartView.as_view(), name="google-oauth-start"),
    path("auth/google/callback/", GoogleOAuthCallbackView.as_view(), name="google-oauth-callback"),
    path("auth/google/verify/", GoogleOAuthVerifyView.as_view(), name="google-oauth-verify"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="logout"),
    path("me/", MeView.as_view(), name="me"),
    path("me/settings/", MeSettingsView.as_view(), name="me-settings"),
    path("me/roles/activate/", RoleActivateView.as_view(), name="role-activate"),
    path("media/upload-signature/", MediaUploadSignatureView.as_view(), name="media-upload-signature"),
]
