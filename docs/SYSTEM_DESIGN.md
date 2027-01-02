# Nexa Hub v2 — System Design & Scaling Blueprint

Production architecture for scaling Nexa Hub cleanly from **first live users** → **5,000–10,000 concurrent users** → **1M users** without overlapping writes, data leaks, or downtime.

---

## 1. Current Production Mode (Clean Start)
- **Zero fake data in the app:** `NexaStore` starts with empty arrays (`[]`) for listings, products, services, communities, chats, and notifications, and loads real data from the backend API.
- **Demo Wallet disabled on Render:** `ENABLE_DEMO_WALLET=false` in `render.yaml` so new accounts start at `KES 0`.
- **Only two temporary gates remain:**
  1. **M-Pesa STK Push** (`PAYMENT_ADAPTER=mock` / pending state until Daraja or IntaSend keys + signed webhook are enabled).
  2. **Demo OTP** (`ALLOW_DEMO_OTP` opt-in gate until Africa's Talking live SMS credentials are active).

---

## 2. Core Architecture

```mermaid
flowchart LR
  App["Expo Mobile App (iOS / Android)"] --> CDN["Cloudinary CDN (Images / Videos)"]
  App --> API["Render Web: Gunicorn + Django REST API"]
  API --> Redis["Redis (Cache + Rate Limits + Celery Broker)"]
  API --> Pool["Supabase PgBouncer / Transaction Pooler"]
  Pool --> PG["Supabase PostgreSQL (Source of Truth)"]
  Redis --> Worker["Celery Worker (Async Jobs, SMS, Emails, Webhooks)"]
  Beat["Celery Beat (2h Hold Expiry, Heartbeat Checks)"] --> Redis
  Worker --> PG
  API --> Mpesa["M-Pesa Daraja / IntaSend (Pending)"]
  API --> AT["Africa's Talking SMS"]
  API --> Google["Google OAuth Token Verify"]
```

### Golden Rule of Ordering (Prevent Overlaps & Double Charges)
1. **PostgreSQL is the single source of truth** for users, listings, bookings, orders, PINs, GPS coordinates, and wallet ledger entries.
2. **Redis is ONLY for fast reads, rate-limiting, locks, and queues** — never store money or final booking state solely in Redis.
3. **Every money/unlock/booking mutation runs in:**
   - `transaction.atomic()`
   - `select_for_update()` on the `WalletLedger` / `Booking` / `Offer` row
   - **Idempotency key** (`Idempotency-Key` header) so double-taps or network retries never charge twice.

---

## 3. Caching Strategy (Redis)

| Data | Cache Key Pattern | TTL | Invalidation |
| --- | --- | --- | --- |
| Home feed page (public) | `feed:v1:{area}:{kind}:{cursor}` | 30–60s | Bust on listing submit / pause / mark-taken |
| Listing detail (public fields) | `offer:v1:{offer_id}` | 60s | Bust on edit, star count flush, or report pause |
| Products / Services catalog | `market:v1:{mode}:{area}:{cat}:{cursor}` | 60s | Bust on create / stock update |
| User auth throttle & OTP limits | DRF `ScopedRateThrottle` in Redis | Window | Automatic expiry |
| **Never cache globally** | Exact GPS pin, caretaker phone, Check-In PIN, Wallet balance, Chat messages | — | Always fetch fresh with strict auth + ownership check |

> **Important:** In `backend/config/settings.py`, make sure `REDIS_URL` is set on **all 3 Render services** (`nexahub-api`, `nexahub-worker`, `nexahub-beat`). Without `REDIS_URL`, Django falls back to per-process `LocMemCache`, which breaks shared throttling and Celery across multiple workers.

---

## 4. Security & Anti-Hack Checklist

1. **IDOR / Wrong-Data Prevention (Strict Row-Level Authorization):**
   - Exact GPS pin & gate directions are returned **only** when the backend verifies `is_unlocked=True` for `request.user` (or `request.user == offer.owner` / staff).
   - Chat threads and messages check `request.user in (thread.seeker, thread.counterpart)` on every `GET`/`POST`.
   - Bookings/Orders check `request.user` is either the buyer/seeker or the listing owner/merchant before accepting, releasing PIN, or reading codes.
   - Check-In PINs & Delivery Codes are stored **hashed** (`make_password`), never returned in plaintext to the wrong party, and locked after `MAX_PIN_ATTEMPTS=5`.
2. **Auth & Session Hardening:**
   - Short-lived JWT access tokens (`15 min`) + rotating, blacklisted refresh tokens (`7 days`) stored in `expo-secure-store`.
   - Single-use CSRF-protected `OAuthState` + `nonce` for Google Sign-In.
   - Rate limits on `otp_request` (`5/min`), `otp_verify` (`10/min`), `pin_attempt` (`10/min`), `report` (`10/hour`).
3. **Database & Input Safety:**
   - Django ORM parameterized queries (zero raw string SQL interpolation).
   - `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `SECURE_HSTS_SECONDS`, `SECURE_SSL_REDIRECT` enabled when `DJANGO_DEBUG=false`.
   - Server-side phone-number masking in chat prevents off-app scams.
4. **Payment Webhook Security (when live M-Pesa/IntaSend is turned on):**
   - Verify HMAC signature / callback IP allowlist before crediting any wallet.
   - Make webhook processing **idempotent** by `provider_transaction_id` with a unique DB constraint.
   - Never trust the mobile client saying `"payment succeeded"` — only the verified webhook moves funds.
5. **Media & Storage Safety:**
   - Direct client uploads go to **Cloudinary** using short-lived server-signed parameters (`/api/v1/media/upload-signature/`), never raw API secrets in the app.
   - Validate MIME type and file size limits so attackers cannot upload executables.

---

## 5. Phased Scaling Roadmap

### Stage 1: Launch → 5,000 Users
- **Supabase Postgres** (pooled URL, `DB_CONN_MAX_AGE=0` behind PgBouncer/Supavisor).
- **Render Web** (`nexahub-api`, 1–2 Gunicorn workers) + **1 managed Redis** + **Celery Worker** + **Celery Beat**.
- Add database indexes on hot filters: `(availability, status, broad_area, created_at)`, `(owner_id, status)`, `(thread_id, created_at)`.
- Keep cursor pagination (`PAGE_SIZE=20`) — never return unbounded lists.

### Stage 2: 5,000 → 50,000 Users (10k Concurrent Spikes)
- **Horizontal scale `nexahub-api`** to 2–4 instances behind Render's load balancer (already stateless thanks to JWT + Redis).
- **Redis caching** enabled on `feed`, `offer` public details, and `market` lists (cuts DB read load by ~80%).
- **Supabase Read Replica** for feed/search queries; keep all writes & wallet transactions on primary.
- **Move Chat to WebSockets** (Django Channels or Supabase Realtime) instead of polling.
- **Centralized monitoring:** Sentry (errors) + structured JSON logs + uptime checks on `/health/ready/`.

### Stage 3: 50,000 → 1,000,000 Users
- **Full-text / geo search:** PostgreSQL `pg_trgm` + PostGIS (or Meilisearch/Typesense) for instant Nairobi landmark & "Near Me" radius queries.
- **Split hot services if needed:** isolate Payments/Ledger service and Realtime Chat from Discovery API.
- **Multi-AZ Postgres + automated PITR backups** + CDN edge caching in front of public API reads.
- **Load testing gate:** run `backend/loadtests/nexa_loadtest.js` (k6) before every major traffic campaign, verifying p95 latency < 300ms and 0% double-charge/500 errors.

---

## 6. Immediate Next Build Order (Zero Waste)
1. Provision **Redis** on Render and attach `REDIS_URL` to `nexahub-api`, `nexahub-worker`, and `nexahub-beat`.
2. Wire `AddListingWizard` → Cloudinary signed upload + `POST /api/v1/listings/drafts/` & `/submit/` so real houses save to Supabase.
3. Wire `InboxScreen` → `GET /api/v1/chat/threads/` & `POST /messages/` + sticky **Unlock Pin Pay / Decline** card.
4. Enable **live M-Pesa Daraja / IntaSend** STK Push + signed webhook to replace the pending adapter.
5. Enable **live Africa's Talking SMS** credentials to retire `ALLOW_DEMO_OTP`.
