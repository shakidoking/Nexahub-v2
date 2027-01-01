import json
import logging
import urllib.request

from django.conf import settings

logger = logging.getLogger(__name__)


def send_postmark_email(*, to_email: str, subject: str, text_body: str, html_body: str = "") -> bool:
    """Send transactional email via Postmark using stdlib urllib. No-ops safely when unconfigured."""
    token = getattr(settings, "POSTMARK_SERVER_TOKEN", "").strip()
    api_url = getattr(settings, "POSTMARK_API_URL", "").strip()
    if not token or not api_url or not to_email:
        logger.info("Postmark skipped (unconfigured or missing recipient): subject=%s", subject)
        return False

    payload = {
        "From": settings.POSTMARK_FROM_EMAIL,
        "To": to_email,
        "Subject": subject,
        "TextBody": text_body,
    }
    if html_body:
        payload["HtmlBody"] = html_body

    req = urllib.request.Request(
        api_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Accept": "application/json",
            "Content-Type": "application/json",
            "X-Postmark-Server-Token": token,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        return 200 <= resp.status < 300
