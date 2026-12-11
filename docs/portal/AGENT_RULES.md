# Build rules for every agent working on the portal

Read `docs/portal/SPEC.md` first, then your ticket in `docs/portal/TICKETS.md`. Read `AGENTS.md` at the repo root: this Next.js version differs from your training data. Check `node_modules/next/dist/docs/` before using any Next API you are not certain about (`proxy.ts` not `middleware.ts`; `params`/`searchParams`/`cookies()`/`headers()` are async).

## Scope discipline
- Build only your ticket. If you find something broken outside it, note it in your report; do not fix it.
- The Drizzle schema in `src/lib/portal/schema/` and the migrations in `drizzle/` are owned by the manager. Every table in SPEC §4 already exists (migration `0000_init`). Do not edit schema files or migrations. If your ticket genuinely needs a column that is missing, stop and report it; do not work around it.
- Do not install anything. Every dependency and shadcn component the project needs is already installed: `zustand`, `react-hook-form`, `@hookform/resolvers`, `zod`, `date-fns`, `@tanstack/react-query`, `@tanstack/react-table`, `leaflet`, `react-leaflet`, `qrcode`, `jsqr`, `jpeg-js`, `sonner`, `lucide-react`, `drizzle-orm`. shadcn components present in `src/components/ui/`: accordion, alert-dialog, avatar, badge, breadcrumb, button, calendar, card, carousel, checkbox, command, dialog, dropdown-menu, empty, field, input, input-group, label, navigation-menu, pagination, popover, progress, scroll-area, select, separator, sheet, sidebar, skeleton, sonner, spinner, switch, table, tabs, textarea, tooltip. There is no `form.tsx`: forms use `Field`/`FieldLabel`/`FieldError` from `field.tsx` with `react-hook-form`'s `Controller`. `TooltipProvider` and `<Toaster />` are already mounted in `src/app/(portal)/layout.tsx`. If something is missing, stop and report.
- Do not touch `src/app/(marketing)/**` or anything under `content/`, `scripts/`.
- Never commit. Leave changes in the working tree. The manager reviews and commits.

## Stack (fixed)
- Next 16 App Router, React 19, TypeScript strict. Server Components by default; `"use client"` only where interaction needs it.
- Data: Drizzle on D1 via `getDb(env?)` / `getBindings(env?)` from `src/lib/portal/db.ts`. Inside Next request scope (pages, server actions, route handlers) call them with no argument. Inside `queue()` / `scheduled()` handlers in `src/worker.ts` there is no request context: pass the `env` the runtime hands you. Never import `cloudflare:workers` directly.
- `import "server-only"` is fine in Next-only modules (auth.ts, actions) but must never appear in anything reachable from `src/worker.ts` (`jobs/**`, `data/housekeeping.ts`, `photo-processor.ts`, `data/attendance.ts`, `data/visits.ts`, …): Wrangler's bundler cannot resolve it and `wrangler deploy` fails. Verify with `npx wrangler deploy --dry-run --outdir /tmp/dry` after touching worker-reachable code.
- Dates: every `date` column is the Asia/Karachi calendar date. Use `todayPk()` / `toPkDate(ms)` from `src/lib/portal/dates.ts`; never `new Date().toISOString().slice(0,10)`.
- Auth: `requireUser(role)` from `src/lib/portal/auth.ts` in every layout, page and server action (it redirects). In **route handlers** use `requireApiUser(request, role)` from `src/lib/portal/api-auth.ts` instead (returns JSON 401/403 and enforces same-origin on mutations); `uuidParam()` from the same file validates `[id]` params. Pattern to copy: `src/app/api/portal/clients/[id]/route.ts`.
- Data access goes in `src/lib/portal/data/<area>.ts` (functions taking an optional `db`), so server components and later tickets can call them without HTTP. Pattern: `src/lib/portal/data/clients.ts`. List filtering helpers (where/order builders) in `src/lib/portal/<area>-query.ts` with tests, pattern `clients-query.ts`.
- Drizzle gotcha: in a single-table select, a correlated subquery that references the outer table via `${clients.id}` loses the table qualifier and silently matches the wrong column. Qualify by hand (`sql\`"clients"."id"\``) as `client-finance-query.ts` does, and test the rendered SQL.
- `dateColumn` expects an ISO `YYYY-MM-DD` string; for unix-ms columns render `formatDate(toPkDate(ms))` in a custom column. R2-backed images are served through `/api/portal/files/...` routes with `?v=<updatedAt>` cache-busting.
- Dev server: Next allows only one `next dev` per project directory. The manager keeps one running at `http://localhost:3200` with Turbopack hot reload; use it for your curl checks and never start or kill another. If it is not responding, say so in your report instead of starting your own.
- Shared local D1: other agents may be testing at the same time. Only delete rows you created (by id); never truncate a table.
- Validation: `zod` schemas in `src/lib/portal/schemas/<area>.ts`, shared by client forms and server.
- Server state: TanStack Query hooks in `src/hooks/portal/use-<area>.ts`. Keys as arrays: `["clients", { page, q }]`. Invalidate on mutation.
- Client state: Zustand stores in `src/stores/<name>.ts`. Only UI state (filters, wizard step, sidebar). Never cache server data in Zustand.
- Forms: `react-hook-form` + `@hookform/resolvers/zod` + shadcn `Form` components.
- Toasts: `sonner` via `toast()`. Confirmations: shadcn `AlertDialog`. Modals: shadcn `Dialog`/`Sheet`. **Never** `window.alert`, `confirm`, `prompt`, or `<dialog>`.
- Icons: `lucide-react`. Images: plain `<img>` with `alt`; never `next/image`.
- Dates: `date-fns`. Timezone display `Asia/Karachi`. Money: `formatPKR()` from `src/lib/portal/format.ts`.

## UI rules
- Use only components in `src/components/ui/` (shadcn). Need one that is missing? Install with `npx shadcn@latest add <name>` only if your ticket lists it.
- This project's shadcn components are the **Base UI** variant (`components.json` style `base-nova`, package `@base-ui/react`), not Radix. Composition uses the `render` prop (`<Button render={<Link href="/x" />}>`), never `asChild`. Read an existing file in `src/components/ui/` before writing a new one to match the conventions.
- Shared portal building blocks live in `src/components/portal/` (barrel `@/components/portal`): `PageHeader`, `StatCard`, `EmptyState`, `ConfirmDialog`, `FormDialog`, `SectionCard`, `PhotoStamp`, `TableSkeleton`/`CardGridSkeleton`/`FormSkeleton`/`DetailSkeleton`, `DataTable`, column helpers `textColumn`/`dateColumn`/`moneyColumn`/`badgeColumn`/`actionsColumn`, `RowActions`. Use them; do not reinvent. Read `src/components/portal/_dev/kitchen-sink.tsx` for a working example of every one of them.
- Lists: `useTableState()` (URL-synced page/pageSize/q/sort) + `useListQuery<T>({ key, endpoint, params })` from `src/hooks/portal/` + `DataTable`. Mutations: `useApiMutation` / `apiFetch` (same folder) which throw `ApiError` and toast on failure. `QueryClientProvider` is already mounted in the root layout.
- **TanStack Table is v9** (`@tanstack/react-table ^9`), not v8: there is no `useReactTable`/`getCoreRowModel`/`ColumnDef`. Use `PortalColumnDef<T>` from `@/components/portal` and the column helpers; sortability and alignment go in `meta` (`meta.sortable`, `meta.className`). Never hand-roll a table.
- Every list view: server pagination (`page`, `pageSize`), search where sensible, skeleton rows while loading, `EmptyState` when empty, error state with Retry.
- Every page: `PageHeader` with title, optional description and primary action on the right.
- Mobile-first. Must look right at 360, 390, 768, 1024, 1280 px. Tables collapse to cards below 768 (DataTable handles it when given `mobileCard` renderer).
- Touch targets ≥ 44px on `/me`. Employee app is one-hand, thumb-reach, large buttons, minimal text.
- Consistent spacing: page padding `p-4 md:p-6 lg:p-8`, section gap `space-y-6`, card padding `p-4 md:p-6`.
- Loading: `loading.tsx` per route segment with matching skeleton layout. No spinners for page loads.
- Colours from theme tokens only (`bg-primary`, `text-muted-foreground`, brand `forest`, `amber`). No raw hex in components.
- Accessibility: every input has a `<Label>`; icon-only buttons have `aria-label`; dialogs have a title.

## Code rules
- Files kebab-case. Components PascalCase exports. One component per file unless tiny and private.
- No `any`. No `// eslint-disable` without a comment explaining why.
- Route handlers: validate with zod, call `requireUser`, return `jsonOk(data)` / `jsonError(code, message, status)` from `src/lib/portal/http.ts`.
- Write audit entries for every create/update/delete via `audit(user, action, entity, id, diff)`.
- Pure logic (money, dates, scoring, hashing, QR payload) goes in `src/lib/portal/*.ts` with Vitest tests in `src/lib/portal/__tests__/`.
- Run before reporting: `npm run lint`, `npm run typecheck`, `npm run test`. All green or explain exactly what fails and why.

## Report format (end of your work)
1. What you built, file list.
2. How to verify manually (URL, steps, expected).
3. Test results (paste summary lines).
4. Anything out of scope you noticed.
5. Open questions.
