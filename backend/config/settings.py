import os
from datetime import timedelta
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

_DEV_SECRET_PLACEHOLDER = "dev-only-insecure-change-me-in-production"
DEBUG = os.getenv("DJANGO_DEBUG", "true").lower() == "true"
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "" if not DEBUG else _DEV_SECRET_PLACEHOLDER).strip()
if not DEBUG and (not SECRET_KEY or SECRET_KEY == _DEV_SECRET_PLACEHOLDER):
    raise ImproperlyConfigured("DJANGO_SECRET_KEY must be set to a strong unique value when DJANGO_DEBUG=false.")
ALLOWED_HOSTS = [h.strip() for h in os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",") if h.strip()]
CSRF_TRUSTED_ORIGINS = [o.strip() for o in os.getenv("CSRF_TRUSTED_ORIGINS", "").split(",") if o.strip()]
ADMIN_URL = os.getenv("DJANGO_ADMIN_URL", "admin").strip("/") + "/"

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "apps.audit",
    "apps.accounts",
    "apps.listings",
    "apps.market",
    "apps.bookings",
    "apps.chat",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
AUTH_USER_MODEL = "accounts.User"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]


def _database_from_url(url: str) -> dict:
    clean_url = "".join(url.split())
    parsed = urlparse(clean_url)
    sslmode = parse_qs(parsed.query).get("sslmode", [os.getenv("DB_SSLMODE", "require")])[0]
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": parsed.path.lstrip("/"),
        "USER": unquote(parsed.username or ""),
        "PASSWORD": unquote(parsed.password or ""),
        "HOST": parsed.hostname or "",
        "PORT": str(parsed.port or 5432),
        # Neon pooled connections work best with persistent age off or short behind PgBouncer.
        "CONN_MAX_AGE": int(os.getenv("DB_CONN_MAX_AGE", "0")),
        "CONN_HEALTH_CHECKS": True,
        "OPTIONS": {"sslmode": sslmode},
    }


DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
DATABASES = {
    "default": _database_from_url(DATABASE_URL)
    if DATABASE_URL
    else {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
}

REDIS_URL = os.getenv("REDIS_URL", "").strip()
if REDIS_URL:
    CACHES = {
        "default": {
            "BACKEND": "django_redis.cache.RedisCache",
            "LOCATION": REDIS_URL,
            "OPTIONS": {"CLIENT_CLASS": "django_redis.client.DefaultClient"},
            "TIMEOUT": 60,
        }
    }
else:
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}

CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", REDIS_URL or "memory://")
CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", REDIS_URL or "cache+memory://")
CELERY_TASK_ALWAYS_EAGER = not bool(REDIS_URL)
CELERY_TASK_SERIALIZER = "json"
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TIMEZONE = "Africa/Nairobi"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_PAGINATION_CLASS": "config.pagination.ViewOrderingCursorPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_THROTTLE_CLASSES": (
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
        "rest_framework.throttling.ScopedRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "60/minute",
        "user": "180/minute",
        "otp_request": "5/minute",
        "otp_verify": "10/minute",
        "oauth_start": "20/minute",
        "oauth_verify": "20/minute",
        "pin_attempt": "10/minute",
        "report": "10/hour",
    },
    "EXCEPTION_HANDLER": "rest_framework.views.exception_handler",
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=int(os.getenv("JWT_ACCESS_MINUTES", "15"))),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=int(os.getenv("JWT_REFRESH_DAYS", "7"))),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

CORS_ALLOWED_ORIGINS = [
    o.strip() for o in os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:8081").split(",") if o.strip()
]
CORS_ALLOW_CREDENTIALS = True

# Security headers (tightened automatically when DEBUG=False)
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
SESSION_COOKIE_HTTPONLY = True
CSRF_COOKIE_HTTPONLY = True
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Africa/Nairobi"
USE_I18N = True
USE_TZ = True
STATIC_URL = "static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Integrations & Nexa Hub Policy Gates
CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "")
CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY", "")
CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET", "")
POSTMARK_SERVER_TOKEN = os.getenv("POSTMARK_SERVER_TOKEN", "")
POSTMARK_FROM_EMAIL = os.getenv("POSTMARK_FROM_EMAIL", "noreply@nexahub.co.ke")
POSTMARK_API_URL = os.getenv("POSTMARK_API_URL", "")
AFRICASTALKING_API_URL = os.getenv("AFRICASTALKING_API_URL", "")
AFRICASTALKING_USERNAME = os.getenv("AFRICASTALKING_USERNAME", "")
AFRICASTALKING_API_KEY = os.getenv("AFRICASTALKING_API_KEY", "")
AFRICASTALKING_SENDER_ID = os.getenv("AFRICASTALKING_SENDER_ID", "")

GOOGLE_OAUTH_CLIENT_ID_WEB = os.getenv("GOOGLE_OAUTH_CLIENT_ID_WEB", "").strip()
GOOGLE_OAUTH_CLIENT_ID_ANDROID = os.getenv("GOOGLE_OAUTH_CLIENT_ID_ANDROID", "").strip()
GOOGLE_OAUTH_TOKENINFO_URL = os.getenv("GOOGLE_OAUTH_TOKENINFO_URL", "").strip()
GOOGLE_OAUTH_ALLOWED_ISSUERS = ("accounts.google.com", "https://accounts.google.com")
OAUTH_STATE_TTL_SECONDS = int(os.getenv("OAUTH_STATE_TTL_SECONDS", "600"))
OAUTH_STATE_COOKIE_NAME = "nexahub_oauth_state"

PAYMENT_ADAPTER = os.getenv("PAYMENT_ADAPTER", "mock")
# Per docs/BACKEND_RULES.md (Rules 4 & 10): 2 flags auto-pause for staged review; no silent auto-refund.
AUTO_FLAG_REFUND_ENABLED = os.getenv("AUTO_FLAG_REFUND_ENABLED", "false").lower() == "true"
ENABLE_DEMO_WALLET = os.getenv("ENABLE_DEMO_WALLET", "true").lower() == "true"
DEMO_WALLET_START_BALANCE = int(os.getenv("DEMO_WALLET_START_BALANCE", "50000"))
# Temporary staging flag to allow auto-filled OTP until Africa's Talking SMS is live. Keep false in production.
ALLOW_DEMO_OTP = os.getenv("ALLOW_DEMO_OTP", "false").lower() == "true"

NEXA_RULES = {
    "LOCATION_UNLOCK_MIN": 100,
    "LOCATION_UNLOCK_MAX": 200,
    "MAX_VIEWING_HOLD": 100,
    "AIRBNB_HOLD_RATE": 0.10,
    "SCOUT_REPLY_WINDOW_HOURS": 2,
    "CONFIRMATION_TTL_HOURS": 24,
    "FLAGS_TO_PAUSE": 2,
    "FLAG_REFUND_RATIO": 0.5,
    "MAX_PIN_ATTEMPTS": 5,
    "AUTO_FLAG_REFUND_ENABLED": AUTO_FLAG_REFUND_ENABLED,
}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {
        "console": {"class": "logging.StreamHandler"},
    },
    "loggers": {
        "django.request": {"handlers": ["console"], "level": "ERROR", "propagate": False},
        "config.views": {"handlers": ["console"], "level": "ERROR", "propagate": False},
    },
}
