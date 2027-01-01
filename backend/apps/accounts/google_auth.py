import hashlib
import json
import time
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings


class GoogleAuthError(Exception):
    """Raised when Google ID token verification fails or is unconfigured."""


def hash_state(raw_state: str) -> str:
    return hashlib.sha256(raw_state.encode("utf-8")).hexdigest()


def allowed_google_client_ids() -> set[str]:
    return {
        cid
        for cid in (
            getattr(settings, "GOOGLE_OAUTH_CLIENT_ID_WEB", ""),
            getattr(settings, "GOOGLE_OAUTH_CLIENT_ID_ANDROID", ""),
        )
        if cid
    }


def _fetch_tokeninfo(id_token: str) -> dict:
    endpoint = getattr(settings, "GOOGLE_OAUTH_TOKENINFO_URL", "").strip()
    if not endpoint:
        raise GoogleAuthError("Google sign-in is not configured on this server.")
    query = urllib.parse.urlencode({"id_token": id_token})
    url = f"{endpoint}?{query}"
    req = urllib.request.Request(url, method="GET", headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            if resp.status != 200:
                raise GoogleAuthError("Google rejected the ID token.")
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise GoogleAuthError("Google rejected the ID token.") from exc
    except Exception as exc:
        raise GoogleAuthError("Could not reach Google to verify token.") from exc


def verify_google_id_token(id_token: str) -> dict:
    """Validate Google ID token claims strictly (iss, aud, exp, email_verified)."""
    allowed_aud = allowed_google_client_ids()
    if not allowed_aud:
        raise GoogleAuthError("Google OAuth client IDs are not configured on this server.")

    claims = _fetch_tokeninfo(id_token)

    iss = str(claims.get("iss", ""))
    if iss not in settings.GOOGLE_OAUTH_ALLOWED_ISSUERS:
        raise GoogleAuthError("Invalid token issuer.")

    aud = str(claims.get("aud", ""))
    if aud not in allowed_aud:
        raise GoogleAuthError("Token audience does not match Nexa Hub.")

    try:
        exp = int(claims.get("exp", 0))
    except (TypeError, ValueError) as exc:
        raise GoogleAuthError("Invalid token expiry.") from exc
    if exp <= int(time.time()):
        raise GoogleAuthError("Google ID token has expired.")

    email_verified = claims.get("email_verified")
    if not (email_verified is True or str(email_verified).lower() == "true"):
        raise GoogleAuthError("Google email address is not verified.")

    email = str(claims.get("email", "")).strip().lower()
    if not email:
        raise GoogleAuthError("Google token did not include an email address.")

    return {
        "email": email,
        "name": str(claims.get("name", "")).strip(),
        "sub": str(claims.get("sub", "")).strip(),
        "nonce": str(claims.get("nonce", "")).strip(),
        "aud": aud,
        "iss": iss,
        "email_verified": True,
    }
