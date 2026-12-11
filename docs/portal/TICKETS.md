# Portal tickets — vertical slices

Each ticket is a complete path through data access, API, UI and tests, demoable on its own, sized for one fresh agent context. `Blocked by` edges define the ready frontier. Status: `todo | in-progress | review | done`.

**Schema note:** the full SPEC §4 schema was created up front by the manager (`src/lib/portal/schema/`, migration `drizzle/0000_init.sql`). Where a ticket says "Table X", read it as "the first ticket to use table X"; agents do not create or alter tables.

## Phase 0 — Foundation (manager-built, sequential)

### F0 Upgrade Next.js to 16.4.x — done
Blocked by: none. `next` + `eslint-config-next` 16.4.6. Build passes. Marketing site unchanged.

### F1 Route groups — done
Blocked by: F0. Marketing routes in `src/app/(marketing)/` with `MarketingShell`; root layout minimal; `(portal)/` stub with `/login` placeholder; global 404 keeps site chrome. All URLs still build.

### F2 OpenNext + local Cloudflare bindings — done
Blocked by: F1. `wrangler.jsonc` with DB/FILES/TOKENS/PHOTO_QUEUE bindings + cron triggers, `open-next.config.ts`, `src/worker.ts` custom worker exporting `fetch`, `queue`, `scheduled`, `.dev.vars.example`, scripts `preview`, `deploy`, `cf-typegen`, `db:generate`, `db:migrate:local`, `typecheck`, `test` (Vitest). `src/lib/portal/db.ts` with `getBindings(env?)`/`getDb(env?)`. `GET /api/portal/health` returns `{ ok: true, db: true }` against local D1. `dynamicParams = false` on blog/academy/library `[slug]` routes and their og images. Acceptance in `npm run preview`: `/`, `/blog`, `/sitemap.xml`, `/llms.txt` → 200; `/blog/does-not-exist` → 404; `/api/portal/health` → 200.

### P0 Pure libraries — done
Blocked by: F2. `src/lib/portal/`: `dates.ts` (`todayPk`, `toPkDate`, `daysInMonth`, `isSunday`), `money.ts` (`formatPKR`, payroll math per §5.5), `geo.ts` (haversine, median point), `fingerprint.ts` (§5.3), `qr.ts` (encode/verify `UPS1.` payload), `password.ts` (PBKDF2 hash/verify, 100k iter), `tokens.ts` (random token, sha256), `attendance.ts` (pure derivation §5.4 given inputs). Vitest for all, including Feb/leap, mid-month join/end, Sunday override, rounding never exceeding base.

### F3 Auth — done
Blocked by: P0. Tables `users`, `sessions`, `login_attempts`, `audit_log`. Login server action, session cookie + `ups_role`, `requireUser`, `proxy.ts`, `/login` page (shadcn form, error states, rate-limit message), logout, password change, `npm run db:seed` creating admin from `.dev.vars`. Role shells: `/admin` sidebar layout, `/client` layout, `/me` mobile layout, each rendering a placeholder dashboard with the user's name. Employee device cookie logic (§5.1).

### F4a Portal design system: primitives — done
Blocked by: F3. shadcn adds: dialog, alert-dialog, dropdown-menu, table, tabs, form, label, select, popover, calendar, skeleton, sonner, tooltip, switch, checkbox, pagination, command, scroll-area, progress. `src/lib/portal/http.ts` (`jsonOk`, `jsonError`, `parseListParams` with sort enum helper), `format.ts`, `schemas/common.ts`, `audit.ts`. Zustand `ui-store` (sidebar). `PageHeader`, `StatCard`, `EmptyState`, `ConfirmDialog`, `FormDialog`. Toaster mounted in portal layout. Deps: `zustand`, `react-hook-form`, `@hookform/resolvers`, `sonner`, `date-fns`, `@tanstack/react-table`.

### F4b Portal design system: DataTable — done
Blocked by: F4a. `DataTable` (server pagination, sort, search, mobile card mode, skeleton, empty, error + retry) backed by `useListQuery` hook pattern; `Skeletons` set (table, cards, form, detail). Dev-only `/admin/_kitchen-sink` page rendering every block, checked at 360/768/1280.

## Phase 1 — Admin core (parallel after F4b)

### A1 Clients CRUD — done
Blocked by: F4b. Table `clients`. `/admin/clients` list (search, pagination, status filter), create/edit in `FormDialog`, logo upload to R2 (`POST /api/portal/clients/:id/logo`), `/admin/clients/[id]` detail page with tabs shell (Profile active; others "coming soon"), deactivate with confirm. Audit. Tests for schema + list query params.

### A2 Client contacts, logins, documents — done
Blocked by: A1. Tables `client_contacts`, `documents`. Contacts tab: list, add/edit/delete, mark primary, **Create / reset portal login** per contact (email + temp password shown once; writes `users(role=client, client_id)`). Documents tab: upload (drag-drop + picker, 10 MB, pdf/jpg/png/docx/xlsx), list, download via `GET /api/portal/files/:id` with §6 authz, delete with confirm. Reusable `DocumentsPanel` + `useDocuments(ownerType, ownerId)`.

### A3 Sites + QR stickers — done
Blocked by: A1. Table `sites`. Sites tab per client: list, create/edit with Leaflet map (OSM tiles, click to drop pin, drag, radius slider, address), activate/deactivate. `/admin/sites/[id]/qr` printable A5 sticker (site, client, QR of `UPS1.` payload, print CSS) + "Regenerate sticker" (bumps version, confirm). Deps: `leaflet`, `react-leaflet`, `qrcode`.

### A4 Employees CRUD — done
Blocked by: A2. Table `employees`. `/admin/employees` list, create/edit (name, phone, CNIC, designation, joined/ended dates, base salary, photo), detail tabs (Profile, Documents live; Attendance, Payroll placeholders), create/reset login (temp password shown once), Reset device, deactivate (sets `ended_on`).

### A5 Assignments — done
Blocked by: A3, A4. Table `assignments`. Assign from employee page or client site page; prevent overlapping active assignment of same employee+site; lists on both detail pages; `/admin/assignments` "who is where today". `GET /api/portal/client/staff` prepared.

### A6 Client finance — done
Blocked by: A1. Tables `client_payment_schedules`, `client_payments`. Finance tab per client: schedules, add/edit, Record payment dialog, payments list, balance header. `/admin/finance` page with Receivables tab (all clients, outstanding, overdue, next due) and an empty Payroll tab placeholder for B7. Tests: balance/status computation.

## Phase 2 — Attendance engine

### B1 Employee app shell + today — done
Blocked by: A5. `/me` today view, Check In / Check Out buttons, bottom nav (Today, History, Profile), PWA manifest route (`/me/manifest.webmanifest`, start_url `/me`), iOS meta, "Add to Home Screen first" onboarding copy, `DEVICE_MISMATCH` message state.

### B2 Check-in flow (client side) — done
Blocked by: B1. `/me/check/[assignmentId]?type=in|out` wizard (Zustand): permissions + GPS sampling with progress; camera with live `jsqr` detection overlay; submit with upload progress and verdict screen (verified/flagged/rejected copy, retry on rejected). Works on iOS Safari and Android Chrome. Dep: `jsqr`. Uses B3 endpoints (stub flag until B3 lands).

### B3 Check-in verification (server) — done
Blocked by: A5 (parallel with B2). Tables `visits`, `check_events`, `photos`, `visit_confirmations`. Challenge + submit endpoints exactly per §5.2 step 4 (size limits, JPEG header parse, nonce-unique insert, partial index, verdict rules, worst-of). Queue producer. `GET /api/portal/photos/:id?size=` with §6 authz (full only until B4 writes thumbs; falls back to full). `GET /api/portal/me/history` paginated. Integration tests against local D1 for double-submit → 409.

### B4 Photo queue consumer — done
Blocked by: B3. `src/lib/portal/photo-processor.ts` called from `src/worker.ts` `queue()` with `env`: R2 fetch, `jpeg-js` decode with limits, QR re-decode, pHash, 320px thumb → `thumb_key`, duplicate check (90 days, hamming ≤ 6), verdict downgrade + re-derive attendance + audit, `process_error` + ack on failure. Dep: `jpeg-js`. Unit tests for pHash/hamming with fixtures; local queue test via `wrangler dev`.

### B5 Admin visits review — done
Blocked by: B3. `/admin/visits` list (flagged first; filters; pagination), `/admin/visits/[id]` detail: both photos with `PhotoStamp` overlay, Leaflet map with site circle + samples, fingerprint reasons, QR result, client confirmation state, Approve/Reject/Note with confirm → re-derive attendance, audit. Reusable `VisitTimeline`.

### B6 Attendance days + grid — done
Blocked by: B3. Tables `attendance_days`, `holidays`. Wire `attendance.ts` derivation to D1 + `POST /api/cron/daily` (secret header) + "Recompute month" action. Employee Attendance tab month grid with override dialog; `/admin/attendance` all-employees month matrix (paginated); `/admin/settings/holidays` CRUD.

### B7 Payroll — done
Blocked by: B6, A6. Tables `payroll_periods`, `payroll_adjustments`. Payroll tab on `/admin/finance`: month picker, employees table (base, employed, absent, deduction, net, stale badge); breakdown `Dialog` (formula, day list, adjustments); Finalize / Reopen / Mark paid with confirm; stale flag on attendance change. Employee Payroll tab history. Tests on top of P0 math: finalized-then-changed → stale.

### B8 Scheduled jobs — done
Blocked by: B6, A6. `scheduled()` in `src/worker.ts`: every 15 min auto-close (>14h → `auto_closed`, flagged unless rejected); daily 18:30 UTC → derive attendance for PKT day + mark overdue schedules. Idempotency tests (run twice, same result).

## Phase 3 — Client portal

### C1 Client dashboard + sites + staff — done
Blocked by: A5, A2 (client logins). `/client`: stat cards, sites list, staff currently assigned per site.

### C2 Client visits + photos + confirm/dispute — done
Blocked by: B5, C1. `/client/visits` timeline (date-grouped, paginated), `/client/visits/[id]` with photos (overlay) and times, Confirm / Dispute (note) endpoints + UI; state shows in admin detail. `/client/photos` gallery by date.

### C3 Client documents + payments — done
Blocked by: A6, C1. `/client/documents` read/download; `/client/payments` schedules, payments, balance, read-only.

## Phase 4 — Dashboard and polish

### D1 Admin dashboard — done
Blocked by: B6, A6 (B7 optional). `/admin`: stat cards (active visits now, flagged, present today, receivable, overdue), today's visits list, Leaflet map of active sites with status, quick links.

### D2 Cross-browser and responsive QA — in-progress
Blocked by: all above. Done 2026-11-28 by the manager: every admin/client/employee screen screenshotted in headless Chrome at 1280 and 360/390 (DevTools-protocol emulation), production bundle smoke-tested in the Workers runtime (all routes 200, end-to-end check-in + queue + duplicate detection verified), WebKit rendering checked in the iPhone 17 Pro simulator for public pages, production-only Leaflet bounds crash on the visit detail map fixed. Remaining: Firefox and Edge (not installed on this machine), camera + GPS on a real iPhone and Android phone (cannot be emulated), Lighthouse a11y run, the Follow-ups list below.

### D3 Deployment — done 2026-12-09 (live at https://urban-pest-solution.aw736024.workers.dev; account 8053cc7e…; D1 d11c81a3…, KV 7ab564c2…, buckets ups-files + ups-next-cache, queue ups-photo-queue; secrets set: SESSION_SECRET, PHOTO_HMAC_SECRET, CRON_SECRET, PASSWORD_PEPPER, RESEND_API_KEY, CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL; generate each with `openssl rand -hex 32` except the Resend ones)
Blocked by: D2, Cloudflare account (Workers Paid). `wrangler login`, create D1/R2/KV/Queue, secrets, `npm run deploy`, custom domain, remove `@vercel/analytics`, retire Vercel project, verify marketing SEO routes.

## Follow-ups noted during review (fold into D2 unless urgent)
- Admin breadcrumbs show "Details" for UUID segments; show the entity name (small change to `admin-breadcrumbs.tsx`, e.g. a context set by detail pages).
- `notFound()` inside detail pages after `loading.tsx` starts streaming returns HTTP 200 with the 404 UI; acceptable for a noindex portal, revisit if it matters.
- Client detail tab strip clips at 360px; make it horizontally scrollable.
- Deleting a contact that has a login keeps the `users` row (disabled) so the email stays reserved; creating a login later for the same email returns 409. Consider reusing an inactive, unlinked user with the same clientId.
- Pagination links render as anchors with `href="#"`; prefer buttons for accessibility.
- Login page is functional but plain; consider a brand panel on desktop in the polish pass (user expects premium visuals).
- Add site lat/lng to the `/api/portal/me/today` payload so the employee app can show a Directions link (data/visits.ts `listTodayForEmployee`).
- Payroll: block Finalize while the month has `unmarked` employed days (attendance not yet derived) with a "Recompute month first" hint; otherwise missing rows silently count as paid days.
- Custom domain DONE 2026-12-10: urbanpestsolution.com + www attached to the worker (DNS zone 1a120f89… on Cloudflare Free; 199 junk wildcard-scan records deleted, kept the `mail` MX). Remaining: remove `@vercel/analytics`, retire the Vercel project, delete the temporary DNS API token.
