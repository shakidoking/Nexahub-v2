from .models import AppNotification, AuditLog


def client_ip(request):
    if not request:
        return None
    fwd = request.META.get("HTTP_X_FORWARDED_FOR")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def log_audit(*, actor=None, action: str, target_type: str, target_id, metadata=None, request=None):
    return AuditLog.objects.create(
        actor=actor if (actor and getattr(actor, "is_authenticated", False)) else None,
        action=action,
        target_type=target_type,
        target_id=str(target_id),
        metadata=metadata or {},
        ip_address=client_ip(request),
    )


def notify(*, user, title: str, body: str, channel: str = "system", thread_id: str = "", booking_id: str = ""):
    return AppNotification.objects.create(
        user=user,
        channel=channel,
        title=title,
        body=body,
        thread_id=str(thread_id) if thread_id else "",
        booking_id=str(booking_id) if booking_id else "",
        delivery_type="in_app",
    )
