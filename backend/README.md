# Nexa Hub v2 Backend (Phase 1)

Django REST Framework backend aligned to `docs/BACKEND_RULES.md`, `frontend/src/types.ts`, and `frontend/src/services/mockAdapter.ts`.

## Local Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py makemigrations
python manage.py migrate
python manage.py test tests.test_security_and_rules
python manage.py runserver
```

## Celery Worker & Beat (2h Hold Expiry)

```powershell
celery -A config worker -l info
celery -A config beat -l info
```

## Required Environment Variables (create `.env` locally)

- `DJANGO_SECRET_KEY`, `DJANGO_DEBUG` (`true` for local dev), `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`
- `DATABASE_URL` (Neon PostgreSQL pooled URL; leave empty for local SQLite)
- `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`
- `JWT_ACCESS_MINUTES=15`, `JWT_REFRESH_DAYS=7`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `POSTMARK_SERVER_TOKEN`, `POSTMARK_FROM_EMAIL`
- `PAYMENT_ADAPTER=mock`, `AUTO_FLAG_REFUND_ENABLED=false`, `ENABLE_DEMO_WALLET=true`, `DEMO_WALLET_START_BALANCE=50000`

## Policy Notes

- **2-flag rule (`BACKEND_RULES.md` Rules 4 & 10):** 2 unique seeker flags auto-pause a listing and open `ListingReport(status='under_review')`. No silent auto-refund or payout deduction occurs (`AUTO_FLAG_REFUND_ENABLED=false`).
- **Payments:** All wallet/escrow operations sit behind `PaymentProviderAdapter` using a demo ledger until licensed payment provider and EARB clearance are confirmed.
- **Load testing:** `k6 run loadtests/nexa_loadtest.js`
