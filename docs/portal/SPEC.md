# Urban Pest Solution — Operations Portal Spec

Status: approved design, 2026-11-28, revised after architecture review the same day. This is the destination document. Tickets in `TICKETS.md` are derived from it. Build rules for agents are in `AGENT_RULES.md`.

## 1. Purpose

One Next.js app (this repo) serves the public marketing site and a private operations portal with three roles:

| Role | Who | Entry route |
|---|---|---|
| admin | Urban Pest Solution staff | `/admin` |
| client | A customer company; most clients are businesses | `/client` |
| employee | Field technician on a phone | `/me` (installable PWA) |

Hosting moves from Vercel to Cloudflare Workers via `@opennextjs/cloudflare`. Data in D1 (SQLite) through Drizzle. Files in R2. Short-lived tokens in KV. Background photo work in Queues. Scheduled jobs via Cron Triggers. Until the Cloudflare account exists, everything runs locally with Wrangler's local bindings. The account will be on the **Workers Paid** plan (Queues, CPU time for PBKDF2, D1 volume).

## 2. Locked decisions

- Everything lives in this repo and this Next app. Marketing pages live in `src/app/(marketing)/`, portal in `src/app/(portal)/`. Root layout is minimal. URLs do not change.
- Next.js 16.4.x (OpenNext adapter requires >= 16.4.5).
- Auth: email + password for every role. Own implementation, no auth library, no third-party identity service.
- Currency: PKR, stored as integer rupees. Locale `en-PK`. Timezone for every calendar date: `Asia/Karachi`.
- Working week: Monday–Saturday. Sunday is a paid day off and is never an absence. `leave`, `holiday`, `off` are all paid.
- Net pay = round(base × (employed_days − absent_days) ÷ calendar_days) + Σ adjustments. For a full month this is base − absent-day deduction.
- Attendance proof = live in-app camera photo with the site's QR sticker in frame. GPS is captured but is a **soft signal** only. Never the gate.
- Photo stamp (site, time, employee) is drawn as a UI overlay from stored metadata, not burned into the file.
- Rejected approaches, do not re-propose: NFC tags, native/Capacitor shell, passkeys (v1), Play Integrity or any third-party verification service, burned-in image stamps, `next/image` (use `<img>`), presigned R2 URLs (v1).
- No native browser dialogs (`alert`, `confirm`, `prompt`, `<dialog>`). Only shadcn components.

## 3. Route map

```
src/app/
  layout.tsx                      minimal root: <html>, <body>, fonts, globals.css, QueryProvider
  (marketing)/
    layout.tsx                    Navbar, Footer, WhatsApp, MobileCtaBar, CookieBanner, JsonLd, CartProvider, analytics
    page.tsx + all marketing routes (unchanged)
  (portal)/
    layout.tsx                    noindex, no chrome
    login/page.tsx
    admin/
      layout.tsx                  sidebar shell, admin-only
      page.tsx                    dashboard
      clients/  [clientId]/ (profile | sites | contacts | documents | finance | assignments)
      employees/ [employeeId]/ (profile | attendance | payroll | documents)
      sites/[siteId]/qr           printable sticker
      visits/                     review queue; [visitId] detail
      attendance/                 month grid, all employees
      finance/                    receivables (clients) + payroll (employees)
      settings/                   holidays, own password
    client/
      layout.tsx                  client-only
      page.tsx                    dashboard
      sites/ visits/ [visitId]  photos/ staff/ documents/ payments/
    me/
      layout.tsx                  employee-only, mobile-first, PWA manifest link
      page.tsx                    today
      check/[assignmentId]        check-in / check-out flow
      history/
  api/
    contact/                      existing
    portal/...                    route handlers (see §6)
    cron/                         internal, header-secret protected
src/proxy.ts                      optimistic cookie check → redirect to /login, role gate
src/worker.ts                     custom worker: fetch → OpenNext, queue(), scheduled()
```

## 4. Data model (D1, Drizzle)

IDs are `text` UUID v4 (`crypto.randomUUID()`). Instants are unix ms integers (`*_at`, `server_time`). Calendar dates are ISO `YYYY-MM-DD` text and are **always the Asia/Karachi calendar date** of the relevant instant, computed on the server with `toPkDate()` (`Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' })`, no dependency). Money is integer PKR. Booleans are integer 0/1.

**users** id, email (unique, lowercased), password_hash, role (`admin|client|employee`), client_id?, employee_id?, is_active, last_login_at, created_at
**sessions** id, user_id, token_hash (sha256 of cookie value, **unique**), expires_at, last_seen_at, user_agent, created_at. Index (user_id).
**login_attempts** id, email, ip, at. Index (email, at), (ip, at). Rate limit: ≥10 rows in last 15 min for email or IP → 429.
**clients** id, name, legal_name?, address, city, phone?, email?, logo_key?, notes?, status (`active|inactive`), created_at, updated_at
**client_contacts** id, client_id, name, role?, phone?, email?, is_primary, user_id? (portal login, if created)
**sites** id, client_id, name, address, lat, lng, radius_m (default 50), qr_secret (random 32 bytes hex), qr_version (int, bump to revoke stickers), is_active, created_at. Index (client_id).
**documents** id, owner_type (`client|employee`), owner_id, title, r2_key, mime, size_bytes, uploaded_by_user_id, created_at. Index (owner_type, owner_id).
**employees** id, full_name, phone, cnic?, designation?, joined_on, ended_on?, base_salary, photo_key?, status (`active|inactive`), device_token_hash?, device_label?, device_bound_at?, created_at, updated_at
**assignments** id, employee_id, site_id, start_date, end_date?, notes?, is_active, created_by_user_id, created_at. Index (employee_id, is_active), (site_id, is_active).
**visits** id, assignment_id, employee_id, site_id, date, status (`open|closed|auto_closed`), verification (`verified|flagged|rejected`), check_in_event_id?, check_out_event_id?, duration_min?, review_note?, reviewed_by_user_id?, reviewed_at?, created_at. **Partial unique index** `visits_one_open` on (assignment_id) where status = 'open'. Index (employee_id, date), (site_id, date), (verification, created_at).
**check_events** id, visit_id, employee_id, site_id, type (`in|out`), **nonce (unique)**, server_time, client_time?, lat?, lng?, accuracy_m?, distance_m?, fingerprint_score (0–100), fingerprint_json, qr_valid (0/1), qr_site_id?, photo_id, verdict (`verified|flagged|rejected`), reasons_json, created_at. Index (visit_id), (employee_id, site_id, server_time).
**photos** id, employee_id, taken_at, r2_key, thumb_key?, sha256, phash?, width, height, size_bytes, hmac, processed_at?, process_error?, created_at. Index (employee_id, taken_at).
**visit_confirmations** id, visit_id, action (`confirm|dispute`), note?, by_user_id, created_at. Index (visit_id).
**attendance_days** id, employee_id, date, status (`present|absent|leave|off|holiday`), source (`auto|manual`), visit_id?, note?, marked_by_user_id?, updated_at. **Unique (employee_id, date).**
**holidays** date (primary key), name
**payroll_periods** id, employee_id, year, month, base_salary, calendar_days, employed_days, working_days, present_days, absent_days, leave_days, daily_rate (display only), deduction, adjustments_total, net_pay, status (`draft|finalized|paid`), stale (0/1), finalized_at?, paid_at?, note?. **Unique (employee_id, year, month).**
**payroll_adjustments** id, period_id, label, amount (signed), created_by_user_id, created_at
**client_payment_schedules** id, client_id, title, amount, due_date, status (`scheduled|partial|paid|overdue`), notes?, created_at. Index (client_id, status, due_date).
**client_payments** id, client_id, schedule_id?, amount, paid_on, method (`cash|bank|cheque|online|other`), reference?, note?, recorded_by_user_id, created_at. Index (client_id, paid_on).
**audit_log** id, actor_user_id?, action, entity_type, entity_id, diff_json?, created_at. Index (entity_type, entity_id).

KV namespace `TOKENS`: check-in challenges (`chal:<nonce>` → JSON, TTL 120s) as an early-reject cache only; D1 uniqueness is the source of truth. Also password reset tokens.

## 5. Core flows

### 5.1 Authentication
- Login page posts to a server action. Password hashing: the password is first keyed with a server **pepper** (`PASSWORD_PEPPER`, a Worker secret, never in the database) via HMAC-SHA256, then PBKDF2-SHA256 with **100,000 iterations** (Workers WebCrypto cap) and a 16-byte salt, all via WebCrypto. Stored as `pbkdf2p$<iter>$<saltB64>$<hashB64>`. A leaked `users` table therefore cannot be cracked offline without the secret. Legacy `pbkdf2$` hashes (pre-pepper) still verify and are rehashed on the next successful login. Rotating the pepper invalidates every password; do not rotate without a reset plan.
- Session cookie `ups_session`: 32 random bytes base64url, httpOnly, secure, sameSite=lax, path=/. DB stores sha256. Expiry: admin/client 7 days sliding, employee 30 days sliding. Sliding = only `UPDATE sessions SET expires_at, last_seen_at` when `last_seen_at` is older than 24h (one write per day per session, not per request).
- A non-httpOnly `ups_role` cookie carries the role for the optimistic `proxy.ts` check only. Real authorization: `requireUser(role)` in layouts, server actions and route handlers.
- Admin creates all accounts (admin, client contacts, employees). No public sign-up. Admin can reset any password; reset revokes all sessions of that user.
- Login rate limit via `login_attempts` (D1), 10 per 15 min per email or IP.
- Employee device binding v1: on successful employee login, if `employees.device_token_hash` is NULL, generate a device token, set cookie `ups_device` (httpOnly, secure, Max-Age 400 days) and store its sha256 + user agent. If already set and the cookie is missing or different, login still succeeds but `/challenge` returns `DEVICE_MISMATCH` with copy "This phone is not your registered device. Ask admin to reset it." Admin "Reset device" nulls the hash. iOS: Safari and an installed PWA do not share cookies, so `/me` onboarding copy says "Add to Home Screen first, then sign in inside the app."

### 5.2 Check-in / check-out (employee)
1. `/me` lists today's (Asia/Karachi) assignments with Check In / Check Out buttons.
2. `POST /api/portal/check/challenge` { assignmentId, type } → server verifies session, device (see 5.1), assignment active today, and for `in` no open visit / for `out` an open visit exists. Writes KV `chal:<nonce>` = { employeeId, assignmentId, type, deviceHash, issuedAt } TTL 120s. Returns { nonce, expiresAt }.
3. Client samples `navigator.geolocation` with `enableHighAccuracy` (polling 1/s) and moves on as soon as 3 fixes with ≤50 m accuracy are in (max 5, ~3–6s on a phone; after 12s the employee may continue without location), records `DeviceMotion` variance if permitted, then opens in-page `getUserMedia` camera (rear). Employee frames the sticker. Capture to canvas at max 1600px long edge, JPEG q0.82. Decode QR locally with `jsqr` for instant feedback ("Site QR detected").
4. `POST /api/portal/check/submit` multipart: nonce, samples JSON, qrPayload, clientTime, photo blob. Server, in order:
   - Reject if `Content-Length` > 4.5 MB (413). Parse with `request.formData()` (buffered; Workers cannot stream multipart parts).
   - KV challenge must exist and match session employee, assignment, type and device hash; else 401/409 with no rows written. Delete the KV key (best effort).
   - Parse JPEG SOF header for width/height; reject if width×height > 4,000,000 (413).
   - QR payload verifies: `UPS1.<siteId>.<version>.<hmac16>` where hmac16 = first 16 hex chars of HMAC-SHA256(site.qr_secret, `UPS1.${siteId}.${version}`). Version must equal `site.qr_version`. QR siteId must equal assignment.siteId.
   - Store photo in R2 `photos/<employeeId>/<yyyy>/<mm>/<photoId>.jpg`; sha256 the bytes; HMAC the record `{photoId, sha256, employeeId, takenAt}` with `PHOTO_HMAC_SECRET`.
   - Compute median lat/lng, haversine distance to site, fingerprint score (§5.3).
   - **Insert `check_events` first** with `nonce`; a unique violation means a concurrent duplicate → 409 "already submitted". Then create the visit (`in`) or close it (`out`). The partial unique index on open visits makes a double `in` fail with 409.
   - Verdict for the event: `rejected` if QR invalid or wrong site. `flagged` if distance > radius + accuracy, accuracy > 100m, fingerprint ≥ 60, or GPS missing. Else `verified` (**provisional** until the queue consumer finishes).
   - QR-rejected `in`: create the visit as `status=closed`, `verification=rejected`, `duration_min=0` (evidence kept, employee may retry immediately). Any `out` closes the visit. `visits.verification = worst(in.verdict, out.verdict)` with rejected > flagged > verified.
   - Enqueue `photo.process` { photoId, checkEventId }.
5. Queue consumer (`src/worker.ts` → `src/lib/portal/photo-processor.ts`, receives `env`): load bytes from R2, decode with `jpeg-js` `{ maxMemoryUsageInMB: 64, maxResolutionInMP: 4 }`, re-decode QR with `jsqr`, compute pHash (DCT 32→8), write a 320px thumbnail (`thumb_key`), compare pHash against the employee's photos in the last 90 days (hamming ≤ 6 → "duplicate photo"). If the QR cannot be decoded from the photo, decodes to a different site, or a duplicate is found: set the event verdict and visit verification to `flagged` (never upgrade), append reasons, re-run attendance derivation for that employee/date, audit. On decode failure: set `process_error`, `processed_at`, `ack()` (never retry forever).
6. Cron (`scheduled`, UTC): every 15 min auto-close visits open > 14h as `auto_closed`, verification `flagged` unless already `rejected`. Daily `30 18 * * *` (23:30 PKT): derive `attendance_days` for the PKT day (§5.4) and mark overdue payment schedules. All idempotent.

### 5.3 GPS fingerprint score (0–100, additive, capped)
- All 5 samples identical lat/lng to 6 decimals: +40
- Accuracy identical across samples: +15
- Accuracy is a round constant (1, 5, 10, 20, 50, 100): +10
- Accuracy < 3m: +15
- altitude, speed, heading all null: +10
- Motion variance ≈ 0 while permission granted: +15
- Identical lat/lng to a previous check event by this employee at this site (6 decimals): +25
- Client clock skew > 5 min: +10
Scores ≥ 60 flag. Pure function in `src/lib/portal/fingerprint.ts`, unit-tested.

### 5.4 Attendance derivation (pure function + cron)
For each employee and each date `d` with `joined_on ≤ d ≤ (ended_on ?? ∞)`:
1. If an `attendance_days` row exists with `source = manual` → keep it, stop.
2. `d` in `holidays` → `holiday`.
3. `d` is Sunday → `off`.
4. A visit for employee on `d` with verification `verified` or `flagged` → `present` (link `visit_id`).
5. Else → `absent`. Source `auto`.
Dates before `joined_on` or after `ended_on` get no row. Admin override writes `source = manual` and wins forever. Re-derivation is triggered by the daily cron, by visit verdict changes (review, queue consumer), and by admin "Recompute month".

### 5.5 Payroll
Period = employee × month, unique. On open (lazy create, unique index guards the race): `calendar_days` = days in month, `employed_days` = days in month within [joined_on, ended_on], counts from `attendance_days`, `daily_rate` = round(base / calendar_days) **for display only**, `deduction` = round(base × absent_days / calendar_days), `net_pay` = round(base × (employed_days − absent_days) / calendar_days) + Σ adjustments. Finance table shows expected net per employee; clicking opens a dialog with the full breakdown and the day list. `finalized` freezes counts. Any attendance change inside a finalized period sets `stale = 1` and audits; admin may "Reopen" (finalized → draft, confirm, audited). `paid` cannot be reopened; corrections go as a signed `payroll_adjustments` row in the next period.

### 5.6 Client finance
Per client: payment schedules (what, how much, when agreed), recorded payments, running balance = Σ schedules − Σ payments, overdue when due_date < today and status not paid. Admin dashboard shows total receivable and overdue. Client portal shows their own schedules and payments read-only.

### 5.7 Client visibility
Client sees: their sites, staff currently assigned, visit timeline with check-in/out times and photo thumbnails (with overlay stamp), one-tap Confirm / Dispute per visit (non-blocking, stored in `visit_confirmations`), their documents, their payment schedule. Client logins are created by admin from the Contacts tab (email + temp password shown once).

### 5.8 Admin review
`/admin/visits` lists flagged first, with filters (employee, client, date, verdict). Detail shows both photos, map with site radius and sampled points, fingerprint breakdown, QR result, client confirmation state. Actions: Approve (verified), Reject (rejected → attendance re-derived), add note. All actions audited.

## 6. API conventions
- Route handlers under `src/app/api/portal/<area>/...`. Mutations from the UI go through server actions where a form fits, route handlers for JSON/multipart (uploads, check-in, paginated lists).
- Every handler: `const user = await requireUser("admin")` (throws → 401/403 response helper).
- Input validation with `zod`. Error shape `{ error: { code, message, fields? } }`.
- List endpoints: `?page=1&pageSize=20&q=&sort=` → `{ items, page, pageSize, total }`. Default pageSize 20, max 100. `sort` is a **zod enum per endpoint** (`"createdAt" | "-createdAt" | …`) mapped to column refs; never interpolated.
- Files upload through route handlers that buffer via `formData()` then `FILES.put` (no presigned URLs in v1). Max 10 MB documents, 4 MB photos.
- `GET /api/portal/files/<documentId>`: admin all; client only `owner_type=client, owner_id=their client`; employee only their own documents. Streams from R2 with `Content-Disposition`.
- `GET /api/portal/photos/<photoId>?size=thumb|full`: admin all; employee own photos; client photos of visits on their sites. `Cache-Control: private, max-age=3600`.
- Bindings: `getBindings(env?)` / `getDb(env?)` in `src/lib/portal/db.ts` use the passed `env` when given (queue/scheduled handlers) and fall back to `getCloudflareContext()` inside Next request scope.

## 7. Non-functional
- Mobile-first. Breakpoints: 360, 390, 768, 1024, 1280, 1536. Tested in Chrome, Safari, Firefox, Edge; camera and geolocation verified on iOS Safari and Android Chrome.
- Every list: pagination, skeleton while loading, empty state, error state with retry.
- Every destructive action: shadcn `AlertDialog` confirmation.
- Toasts via `sonner`. Forms via `react-hook-form` + `zod`.
- Server state: TanStack Query. Client/UI state: Zustand (sidebar, filters, check-in wizard).
- Accessibility: labelled inputs, focus trap in dialogs, keyboard navigable tables.
- Security headers kept. CSRF: server actions + sameSite cookies; route handlers verify `Origin`.
- Marketing `[slug]` routes (blog, academy, library and their `opengraph-image`) set `export const dynamicParams = false` because `src/lib/blog.ts` reads the filesystem, which does not exist on Workers.

## 8. Environment and secrets
`.dev.vars` (local, gitignored) / Worker secrets: `SESSION_SECRET`, `PHOTO_HMAC_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `NEXTJS_ENV=development`.
Bindings in `wrangler.jsonc`: `DB` (D1), `FILES` (R2), `TOKENS` (KV), `PHOTO_QUEUE` (Queue producer + consumer), `ASSETS`, `WORKER_SELF_REFERENCE`, `NEXT_INC_CACHE_R2_BUCKET`.

## 9. Out of scope (v1)
Email notifications to clients, invoicing PDFs, multi-admin roles/permissions, leave requests by employees, passkeys, offline queueing of check-ins, i18n.
