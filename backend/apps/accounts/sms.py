import logging
import urllib.parse
import urllib.request

from django.conf import settings

logger = logging.getLogger(__name__)


def send_otp_sms(*, phone: str, code: str) -> bool:
    """Send a 6-digit OTP via Africa's Talking using stdlib urllib. No-ops safely when unconfigured."""
    api_url = getattr(settings, "AFRICASTALKING_API_URL", "").strip()
    username = getattr(settings, "AFRICASTALKING_USERNAME", "").strip()
    api_key = getattr(settings, "AFRICASTALKING_API_KEY", "").strip()
    sender_id = getattr(settings, "AFRICASTALKING_SENDER_ID", "").strip()

    if not api_url or not username or not api_key or not phone:
        logger.info("Africa's Talking SMS skipped (unconfigured or missing recipient).")
        return False

    form = {
        "username": username,
        "to": phone,
        "message": f"Your Nexa Hub login code is {code}. It expires in 5 minutes.",
    }
    if sender_id:
        form["from"] = sender_id

    data = urllib.parse.urlencode(form).encode("utf-8")
    req = urllib.request.Request(
        api_url,
        data=data,
        headers={
            "Accept": "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
            "apiKey": api_key,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            ok = 200 <= resp.status < 300
            if not ok:
                logger.error("Africa's Talking SMS failed with HTTP %s", resp.status)
            return ok
    except Exception:
        logger.exception("Africa's Talking SMS request failed.")
        return False
