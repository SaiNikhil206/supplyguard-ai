# frontend/ - React SaaS UI

Owner: **Roop** (R-01, R-03 .. R-10). Talks to the real Django API by default; MSW mock data is opt-in with `VITE_API_MOCK=true` (and always used by the tests). Vite + React 18 + TypeScript + Tailwind + TanStack Query + Recharts.
Screens: Executive Overview, Supplier Intelligence, Risk Command Center, AI Recommendations, Approval Center, What-if Simulator, Integration Center, Audit Center, Tenant Settings.
API types are hand-written from `docs/CONTRACTS.md` until U-02 lands, then generated with openapi-typescript from the backend OpenAPI schema (`/api/schema/`).

## Develop

    cd frontend
    cp .env.example .env   # VITE_API_MOCK is commented out: unset = real backend (dev and prod)
    npm install            # needs Node 22 (22.22.2 in .nvmrc; engine-strict)
    npm run dev            # http://localhost:5173, /api proxied to localhost:8000
    npm test               # Vitest + Testing Library
    npm run build          # tsc -b && vite build

Layout: src/app providers, src/theme light/dark, src/layout shell + nav, src/pages the 9 screens, src/router.tsx routes, src/test helpers. Design tokens are CSS variables in src/index.css, mapped in tailwind.config.js (bg-surface, text-muted, bg-sev-critical).

## Run against the real backend (the default)

    # 1. backend (repo root; Postgres via docker, or DATABASE_URL=sqlite:///dev.sqlite3 for a quick local run)
    cd backend && python manage.py migrate
    DEMO_USER_PASSWORD='<a strong password>' python manage.py load_seed --demo-users   # acme.admin / acme.procurement / acme.viewer
    python manage.py runserver 8000
    # 2. frontend
    cd frontend && cp .env.example .env     # VITE_API_MOCK stays unset (optional: VITE_PROXY_TARGET=http://host:8000)
    npm run dev                             # /api is proxied to the backend; sign in with the seeded user

Tenant comes only from the JWT; there is no tenant field in any request. Tests always run against MSW (`src/test/setup.ts`), whatever `VITE_API_MOCK` says. For an offline browser demo with no backend, set `VITE_API_MOCK=true`.
`src/api/realContract.test.ts` replays JSON captured from the real backend (`src/api/__fixtures__/real-*.json`) to catch serializer drift.
The seed has no risk cases; create some via the pipeline (or a dev script) to see the Risk Command Center populated.

## API layer and mocks

- `src/api/`: typed client (`client.ts`: JWT bearer, single-flight 401 refresh, `ApiError`), `tokens.ts`, `endpoints.ts`, `queries.ts` (TanStack hooks + `queryKeys`), `types.ts` (hand-written from CONTRACTS; replaced by openapi-typescript output after U-02).
- `src/mocks/`: MSW handlers + fixtures for tenant `TEN-ACME`. Browser worker starts in `main.tsx` only when `VITE_API_MOCK=true` (unset = real backend in dev and prod; the dynamic import keeps MSW out of the production bundle otherwise); Vitest uses the node server (`src/test/setup.ts`).
- Mock login users (password `demo123` for all):

| username | role |
|---|---|
| `admin` | ADMIN |
| `manager` | PROCUREMENT_MANAGER |
| `viewer` | VIEWER |

- Full case detail: `RC-000045` (factory outage at `SUP-1008`). Mock access tokens live 15 min, refresh 7 days.

## UI kit

`src/components/ui/` is the design-system kit (import from `@/components/ui`). Token classes only (no hex), keyboard/ARIA friendly.
Button (variant, size, loading), Card/CardHeader/CardTitle/CardBody, Badge (tone), SeverityBadge, StatusBadge (RiskCase states), KpiTile (delta, hint, loading), Spinner, Skeleton, EmptyState, ErrorState (correlationId, onRetry), Input/Select/Field, Table/THead/TBody/TR/TH/TD/TableEmptyRow, Money + formatMoney, EvidenceTag (FACT/ESTIMATE/ASSUMPTION/MISSING_DATA, label + glyph + border style).

## Design system

Built on [shadcn/ui](https://ui.shadcn.com) (the Tailwind v3 line, `shadcn@2.3.0` conventions; Tailwind stays on 3.x) with Radix primitives, `class-variance-authority`, `tailwind-merge` (`cn()` in `src/lib/utils.ts`), `tailwindcss-animate`, lucide-react icons, `cmdk` (command palette) and `sonner` (toasts). Component source is copied into `src/components/ui/` (PascalCase file names; Windows is case-insensitive, so no `button.tsx` next to `Button.tsx`). `components.json` points the shadcn CLI at `@/components/ui` and `@/lib/utils`.

- **Tokens**: `src/index.css` defines HSL triples (`--background`, `--foreground`, `--card`, `--primary`, `--accent`, `--destructive`, `--border`, `--ring`, `--radius: 0.75rem`, ...) for light and `.dark`. Legacy names (`bg`, `surface`, `surface-2`, `text`, `muted`, `primary-fg`, `success`, `warning`, `danger`, `info`, `sev-*`) are aliases kept in `tailwind.config.js`. `text-muted` is the muted text colour; for a muted *background* use `bg-surface-2` (not `bg-muted`).
- **Contrast**: `node scripts/check-contrast.mjs` checks every token pair against WCAG AA 4.5:1 in both themes.
- **Add a component**: `npx shadcn@2.3.0 add <name>` (or copy source from the shadcn docs), rename the file to PascalCase, import `cn` from `@/lib/utils`, use token classes only, export it from `src/components/ui/index.ts`, and add a test.
- **Toasts**: `import { toast } from '@/components/ui'`, then `toast.success('Saved')`. `<Toaster />` is mounted in `Providers`.
- **Shell**: `src/layout/` has the grouped, collapsible sidebar (mobile Sheet), breadcrumbs, Ctrl/Cmd+K command palette, theme toggle and user menu.

## Login demo hint (`VITE_DEMO_HINT`)

The login page lists the demo users and shared password only when `VITE_DEMO_HINT=true`. It is **off by default** (dev, tests and production builds), independent of `VITE_API_MOCK`. Set it in `.env` or the Vercel project env for demo/staging builds only; never for a production tenant.

## Accessibility (WCAG 2.2 AA)

NFR-05 targets WCAG 2.2 AA. Automated checks: axe (`src/test/a11y.test.tsx`), token contrast (`src/test/contrast.test.ts`), and `src/test/wcag22.test.tsx` (target-size classes, scroll padding, login autocomplete and paste, table scroll region, What-if number input). The rest is a manual checklist: run it before each milestone, in light and dark theme, at 320 px and 1280 px.

| 2.2 criterion | How it is met | Manual check |
|---|---|---|
| 2.5.8 Target size (min) | Buttons >= 32 px (`sm`), icon buttons 40 px, dialog/sheet close 32 px, chips and checkbox rows `min-h-6`, row-chevron links 32 px. Inline text links are exempt. | Zoom to 200 %; tap Pagination, filter chips and close buttons on a phone; no two small controls touch. |
| 2.4.11 Focus not obscured | `html { scroll-padding-top/bottom: 5rem }` clears the sticky header (4 rem) and sticky save bar. | Tab through a long page (Settings, Risk list); the focused item is never behind the header or save bar. |
| 2.5.7 Dragging movements | Threshold sliders (Settings) sit next to number inputs; the What-if duration slider has a number input; there is no kanban or drag-and-drop. | Change every slider value with only the keyboard and the number box. |
| 3.2.6 Consistent help | The app has **no** help/support links or chat widget today. If one is added it must sit in the same place (user menu) on every page. | Compare header and user menu on 3 pages. |
| 3.3.7 Redundant entry | No form re-asks for data already given; Approve/Reject reuse the selected case; filters live in the URL. | Walk the Approval, What-if and Settings flows; nothing is typed twice. |
| 3.3.8 Accessible authentication | Login uses `autocomplete="username"` / `current-password`, allows paste, has no CAPTCHA or cognitive test. | Paste a password; fill and submit with a password manager. |
| 2.1.1 Keyboard (tables) | An overflowing table becomes a labelled, focusable scroll region (`role="region"`). Supplier and case rows are real links. | Narrow the window to 400 px; Tab to the table and scroll it with arrow keys. |

Error states all use `ErrorState` (message, correlation id, Retry); MSW 500 tests cover Overview, Risk and Suppliers.

## Auth/token notes

- Access token is kept in memory, refresh token in localStorage (hackathon trade-off). Ask the backend to keep refresh lifetime short and refresh-token rotation off, otherwise multiple tabs can log each other out. Post-hackathon: move to an httpOnly cookie.
- Only a 400/401 from `/auth/refresh` logs the user out; network or 5xx errors keep the tokens.

## Deploy on Vercel

**Routing:** the app uses hash routing (`https://<host>/#/risk/RC-000001`). Deep links and refresh work on any static host without a rewrite, so the `vercel.json` rewrite is no longer required (kept as a harmless fallback). Old path URLs (`/risk?case=RC-000045`, `/agents/...`) are rewritten to `/#/risk?case=RC-000045` in `main.tsx` before the router mounts, but only if the host still serves `index.html` for them (the kept rewrite does). Internal links must use `<Link>`/`navigate`; `src/test/noRawHref.test.ts` fails on raw `href="/..."`.

Config lives in `vercel.json` (Vite framework, `npm ci` / `npm run build` / `dist`, a catch-all SPA rewrite kept as a harmless fallback (the app uses **hash routing**, see below), immutable cache for `/assets/*`, no-cache for `index.html` and `mockServiceWorker.js`, basic security headers). Node 22 is pinned through `engines` in `package.json` (and `.nvmrc`). Vercel free (Hobby) tier is enough. Nothing here creates an account or deploys; do the steps below yourself.

Two modes, chosen only by env vars (set them in Vercel, then redeploy - `VITE_*` values are baked in at build time):

| | Demo (standalone) | Live (hosted Django backend) |
|---|---|---|
| `VITE_API_MOCK` | `true` | `false` or unset (the default is the real API) |
| `VITE_API_BASE_URL` | not needed | option (a): `https://<backend-host>/api/v1`; option (b): leave unset (`/api/v1`) |
| Data | **Synthetic.** MSW runs in the browser and serves fake `TEN-ACME` data. No backend is called. Login `admin` / `demo123` (also `manager`, `viewer`). | Real tenant data from the backend |

> **Demo mode shows synthetic data only.** Do not present it as live customer data.

### Dashboard steps

1. vercel.com -> **Add New... -> Project** -> import the GitHub repo.
2. **Root Directory**: `frontend`. Framework preset should auto-detect **Vite** (build/output/install come from `vercel.json`).
3. **Environment Variables**: add the ones for your mode (table above), for Production (and Preview if wanted).
4. **Settings -> Git -> Production Branch**: `collaboration` (default is `main`, which only gets milestones).
5. **Deploy**. Open the URL, sign in, open a deep link such as `/risk` and refresh: it must still load.
6. Changed an env var? **Deployments -> ... -> Redeploy** (a rebuild is required).

### CLI alternative

    npx vercel --cwd frontend            # preview deploy; first run asks to log in and link the project (root = frontend)
    npx vercel --cwd frontend --prod     # production deploy
    npx vercel env add VITE_API_MOCK production --cwd frontend

### Live mode: two ways to reach the backend

**(a) Direct, cross-origin (needs CORS).** Set `VITE_API_BASE_URL=https://<backend-host>/api/v1` and `VITE_API_MOCK=false`. Auth is a bearer JWT plus a refresh token in localStorage (no cookies), so the backend only needs CORS and host allow-listing, see the checklist below.

**(b) Same-origin proxy through Vercel (no CORS).** Leave `VITE_API_BASE_URL` unset (`/api/v1`) and add a rewrite to `vercel.json`, **before** the SPA catch-all. Not active in the repo because the backend host is unknown:

```jsonc
// vercel.json -> "rewrites": [
//   { "source": "/api/:path*", "destination": "https://<backend-host>/api/:path*" },
//   { "source": "/(.*)", "destination": "/index.html" }
// ]
```

The backend still needs the `<backend-host>` in `ALLOWED_HOSTS`.

Free-tier backends (Render/Koyeb) may sleep when idle: the **first request can take 30-60 s**. Open the backend health URL before a demo to warm it up.

### For Uday (backend) checklist

- [ ] `CORS_ALLOWED_ORIGINS` contains the Vercel production URL (e.g. `https://<project>.vercel.app`, no trailing slash) and any stable preview/custom domain. Needed for option (a) only.
- [ ] `ALLOWED_HOSTS` contains the backend's own public hostname.
- [ ] CORS allows the `Authorization` and `Content-Type` headers and the `GET, POST, PATCH, PUT, DELETE, OPTIONS` methods; no credentials/cookies needed (`CORS_ALLOW_CREDENTIALS` can stay off).
- [ ] API served under `/api/v1/` over HTTPS (browsers block http from an https page).
- [ ] Refresh token lifetime short, rotation off (see Auth/token notes above).
- [ ] Seed data loaded (`load_seed --demo-users`) and a health endpoint available for warm-up.
- [ ] Send Roop the final backend URL so they set `VITE_API_BASE_URL` (or the rewrite destination).

## Shared page and table components (R-30)

All live in `src/components/ui` and are exported from `@/components/ui`. New props are optional, so existing callers are unchanged.

- **`PageHeader`**: `eyebrow`, `title`, `description` (context line), `meta` (row of counts or a last-updated time, under the description), `actions` (right slot), `children` (stat tiles or tabs inside the header block).
- **`Table`** (with `THead`, `TBody`, `TR`, `TH`, `TD`):
  - `density="comfortable" | "compact"`
  - `stickyHeader` plus `maxHeight` (default `70vh`) pins the header while the body scrolls
  - `zebra` tints alternate rows
  - `TH` and `TD` take `numeric` for right-aligned tabular figures
  - `TD` takes `truncate` with `maxWidth` (default `24rem`); string children become the `title` tooltip
- **`Card`** slots: `CardHeader`, `CardBody`, `CardFooter`; `CardHeading` stacks a title and description inside the header.
- **`EmptyState`**: `icon`, `title`, `description`, `action` (primary), `secondaryAction`, `compact`.
- **`FormSection`**: settings layout with title and description on the left, fields on the right (stacks below `lg`).

## Visual regression (NFR-09)

`npm run test:visual` builds in mock mode and compares screenshots in the installed Microsoft Edge (light and dark, 1440 and 375 px).
Record or refresh the pictures with `npm run test:visual -- --update-snapshots`; they are kept per platform in `visual/baseline/`.
