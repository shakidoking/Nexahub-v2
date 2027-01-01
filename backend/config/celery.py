import os
from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("nexahub")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

app.conf.beat_schedule = {
    "expire-unanswered-viewing-holds": {
        "task": "apps.bookings.tasks.expire_unanswered_viewing_holds",
        "schedule": 60.0,
    },
    "expire-stale-confirmations": {
        "task": "apps.bookings.tasks.expire_stale_confirmations",
        "schedule": 300.0,
    },
    "prune-expired-idempotency-keys": {
        "task": "apps.bookings.tasks.prune_expired_idempotency_keys",
        "schedule": 3600.0,
    },
}
