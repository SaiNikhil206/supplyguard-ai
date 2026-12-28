# Deployment (U-12)

Two ways to run SupplyGuard AI: **local** with Docker Compose (tested) and **hosted** on Render + Vercel
(written, **not tested: no hosting account was used**). Day-to-day usage and troubleshooting: `docs/INSTALL.md`.

## A. Local (Docker Compose)

Needs Docker Desktop (or Docker Engine + compose v2). From a fresh clone:

```bash
cp .env.example .env        # then edit .env yourself: SECRET_KEY, DEMO_USER_PASSWORD, BOOMI_* ... never commit it
docker compose up -d --build
docker compose ps           # db, backend must become healthy; frontend starts after backend
```

| Service | URL | Notes |
|---|---|---|
| frontend | http://localhost:5173 | Vite dev server; first start runs `npm ci` (about a minute) |
| backend | http://localhost:8000 (`/api/health`) | runs `migrate`, then `runserver` |
| mock-erp | http://localhost:8081 (`/health`) | only used with `ERP_PROVIDER=http`, tests, chaos demos |
| db | localhost:`DB_PORT` (default 5432) | if 5432 is already used on your PC set `DB_PORT=5433` in `.env` |

Ports can be changed with `BACKEND_PORT`, `FRONTEND_PORT`, `MOCK_ERP_PORT`, `DB_PORT`.

Seed data and demo users (password = `DEMO_USER_PASSWORD` from `.env`):

```bash
docker compose exec backend python manage.py load_seed --demo-users
```

Create a tenant API key for Boomi (the key is printed **once**; put it in Boomi and your `.env`, never in git, chat or logs):

```bash
docker compose exec backend python manage.py create_api_key --tenant TEN-ACME --label boomi
```

ERP provider: default `ERP_PROVIDER=django` (ERP inside Django, nothing else needed). To use the mock-erp
service, set `ERP_PROVIDER=http` in `.env` (`ERP_BASE_URL` already defaults to `http://mock-erp:8081`; if you
set `MOCK_ERP_API_KEY`, set the same value as `ERP_API_KEY`), then recreate the backend (see Troubleshooting in INSTALL.md).

### Django <-> Boomi on one PC

- **Django -> Boomi:** from the container use `BOOMI_BASE_URL=http://host.docker.internal:8077` (API gateway,
  `BOOMI_AUTH_MODE=apikey`) or `http://host.docker.internal:9090` (Shared Web Server listener, Basic). The
  runtime's own host name does not resolve inside containers. See `docs/BOOMI_ENV.md` section 6.
- **Boomi -> Django:** the runtime runs on the host, so it calls `http://localhost:8000/api/v1/...`
  (`BACKEND_PORT`). Boomi connection URL = that base, auth = the tenant API key from `create_api_key`
  (`X-Api-Key`), plus `X-Tenant-ID` where the API needs it.

### If the Boomi atom runs in the cloud (not the current setup)

A cloud atom cannot reach `localhost`. Expose the backend with a tunnel (short sessions only):

```bash
cloudflared tunnel --url http://localhost:8000     # prints https://<random>.trycloudflare.com ; or: ngrok http 8000
```

Then set, in `.env`, and recreate the backend:

- `DEBUG=False` and a real random `SECRET_KEY` (**never tunnel with DEBUG=True or the example key**)
- `ALLOWED_HOSTS=localhost,127.0.0.1,backend,<tunnel-host>`
- `CORS_ALLOWED_ORIGINS` only needs the browser origin of the UI (Boomi calls are not browser calls, no CORS)

In Boomi: connection URL `https://<tunnel-host>/api/v1`, `X-Api-Key` header. The URL changes every tunnel start,
so keep it in a Boomi environment extension and update it. Never tunnel Postgres (5432) or Vite (5173).
Note: the current `backend/config/settings.py` has no `CSRF_TRUSTED_ORIGINS` / proxy-SSL setting; the API uses
JWT/API keys (no CSRF), but Django admin login over HTTPS would need it added in backend code (Uday, backend folder).

## B. Hosted (not tested)

`deploy/render.yaml` is a Render Blueprint: managed Postgres 16, `supplyguard-backend` (docker, gunicorn command
same as `backend/Dockerfile`, build context = repo root), `supplyguard-mock-erp` (docker). The frontend goes to Vercel.
Secrets are only `sync: false` / `generateValue` entries: nothing secret is in git.

1. Render: New > Blueprint > pick the repo > blueprint path `deploy/render.yaml`.
2. Fill the prompted values: `SECRET_KEY`, `ALLOWED_HOSTS` (backend host name only, no scheme),
   `CORS_ALLOWED_ORIGINS` (the Vercel URL), `BOOMI_BASE_URL`, `BOOMI_API_KEY`, `BOOMI_EXECUTE_API_KEY`,
   `DEMO_USER_PASSWORD`. `DATABASE_URL` comes from the database automatically.
3. Check `https://<backend>/api/health` returns 200. A 400 means the host is missing in `ALLOWED_HOSTS`.
4. Seed + key: the backend image does not contain `data/seed`. Run `load_seed` from your PC against the hosted
   database (Render dashboard > database > External connection string; temporarily allow your IP):
   `DATABASE_URL=<external url> SEED_DATA_DIR=./data/seed python backend/manage.py load_seed --demo-users`
   (needs the backend requirements installed). Create the Boomi key with the Render shell:
   `python manage.py create_api_key --tenant TEN-ACME --label boomi`.
5. Vercel: import the repo, Root Directory `frontend` (it already has `vercel.json`: Vite build, SPA rewrite).
   Set the env var **`VITE_API_BASE_URL=https://<backend-host>/api/v1`** (do not set `VITE_API_MOCK`). Redeploy after changing it.
6. Boomi then calls `https://<backend-host>/api/v1/...`; point `BOOMI_BASE_URL` at a gateway reachable from Render
   (the local gateway on `localhost:8077` is not: use a tunnel, section A).

Known limits: free Render services sleep after ~15 min idle (about 1 min cold start, mock-erp state resets);
free Postgres expires after 30 days; the free plan allows one database. The agent worker threads run in the web
process; static files for Django admin are not served with `DEBUG=False` (no whitenoise; the API is unaffected).
**Untested:** the whole blueprint, the `$PORT` start command, Vercel build with the env var, the tunnel steps.
