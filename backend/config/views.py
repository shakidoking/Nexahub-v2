import logging

from django.core.cache import cache
from django.db import connection
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

logger = logging.getLogger(__name__)


@api_view(["GET"])
@permission_classes([AllowAny])
def health_live(request):
    return Response({"status": "ok"})


@api_view(["GET"])
@permission_classes([AllowAny])
def health_ready(request):
    checks = {"db": False, "cache": False}
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        checks["db"] = True
    except Exception:
        logger.exception("health_ready db check failed")
        checks["db"] = False

    try:
        cache.set("health_ping", "1", timeout=10)
        checks["cache"] = cache.get("health_ping") == "1"
    except Exception:
        logger.exception("health_ready cache check failed")
        checks["cache"] = False

    ok = all(checks.values())
    return Response({"status": "ready" if ok else "degraded", "checks": checks}, status=200 if ok else 503)
