from django.conf import settings
from django.contrib import admin
from django.urls import include, path

from .views import health_live, health_ready

urlpatterns = [
    path(settings.ADMIN_URL, admin.site.urls),
    path("health/live/", health_live, name="health-live"),
    path("health/ready/", health_ready, name="health-ready"),
    path("api/v1/", include("apps.accounts.urls")),
    path("api/v1/", include("apps.listings.urls")),
    path("api/v1/", include("apps.market.urls")),
    path("api/v1/", include("apps.bookings.urls")),
    path("api/v1/", include("apps.chat.urls")),
    path("api/v1/", include("apps.audit.urls")),
]
