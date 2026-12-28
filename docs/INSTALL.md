# Install and run

Owner: Uday. Deployment options (tunnel, Render, Vercel): `deploy/README.md`.

## 1. First run (Docker Compose)

```bash
cp .env.example .env     # fill SECRET_KEY, DEMO_USER_PASSWORD, BOOMI_* yourself; .env is gitignored
docker compose up -d --build
docker compose exec backend python manage.py load_seed --demo-users
docker compose exec backend python manage.py create_api_key --tenant TEN-ACME --label boomi
```

The key is shown once: store it in Boomi / your password manager, never in git.

| Service | Port | What |
|---|---|---|
| db | `DB_PORT` (5432; use 5433 if taken) | PostgreSQL 16, volume `pgdata` |
| backend | `BACKEND_PORT` (8000) | Django; `/api/health`; migrate runs on start |
| mock-erp | `MOCK_ERP_PORT` (8081) | FastAPI ERP stand-in (only needed for `ERP_PROVIDER=http`) |
| frontend | `FRONTEND_PORT` (5173) | Vite dev server, proxies `/api` to the backend |

Log in at http://localhost:5173 with `acme.admin`, `acme.procurement` or `acme.viewer` and `DEMO_USER_PASSWORD`.

## 2. Tests

```bash
docker compose exec backend python -m pytest          # backend
cd mock-erp && python -m pytest                       # mock ERP (local Python env)
cd frontend && npm ci && npm test                     # frontend (Vitest)
```

## 3. ERP provider switch

Default `ERP_PROVIDER=django`: the ERP is Django's own tables; no other service is needed. For the mock-erp
service set `ERP_PROVIDER=http` in `.env` (`ERP_BASE_URL` defaults to `http://mock-erp:8081` in compose; if
`MOCK_ERP_API_KEY` is set use the same value for `ERP_API_KEY`), then recreate the backend (section 5).
Details: `docs/BOOMI_ENV.md` section 10.

## 4. Boomi

Django -> Boomi from the container: `BOOMI_BASE_URL=http://host.docker.internal:8077` (gateway) or `:9090`
(listener). Boomi -> Django: `http://localhost:8000/api/v1` on the PC running the runtime. The Standard (Test)
licence allows few connections, so U-10 and N-08 cannot be deployed together: read `docs/BOOMI_ENV.md` section 8
before deploying a process.

## 5. Troubleshooting

- **`docker compose restart` does NOT re-read `.env`.** After editing `.env` run
  `docker compose up -d --no-deps --force-recreate backend`.
- Port already in use: change `DB_PORT` / `BACKEND_PORT` / `FRONTEND_PORT` / `MOCK_ERP_PORT` in `.env`, then `docker compose up -d`.
- Frontend slow on first start: it runs `npm ci` inside the container; watch `docker compose logs -f frontend`.
- Backend shows `unhealthy`: `docker compose logs backend` (usually a bad `.env` value or a failed migration).
- Backend refuses to start with `DEBUG=False`: `SECRET_KEY` is empty.
- Boomi calls fail from the container: use `host.docker.internal`, not the runtime host name.
- Reset the database: `docker compose down -v` (deletes the `pgdata` volume), then repeat section 1.

## 6. Backend web server sizing (U-10 execution dispatch)

Approving a recommendation dispatches the action to Boomi **on the request thread**, synchronously.
`BoomiExecutionTrigger` waits up to `BOOMI_EXECUTE_TIMEOUT` (default 40 s) for Boomi's answer and
never retries (a retry could repeat an ERP write). While Boomi runs, it calls back into Django
(`GET /api/v1/internal/executions/<id>/` to verify the approval, then
`POST /api/v1/internal/executions/<id>/result`). Two consequences:

1. **Worker timeout.** gunicorn kills a worker that is silent for `--timeout` (default 30 s), so a
   40 s dispatch could never finish. `backend/Dockerfile` therefore starts gunicorn with
   `--timeout 90` (keep it above `BOOMI_EXECUTE_TIMEOUT` + connect timeout + the rest of the
   request, about 50 s).
2. **Concurrency.** Every in-flight approval occupies one worker slot for up to 40 s, and Boomi's
   verify/result calls need free slots to be served at all. With sync workers, three concurrent
   approvals would use all three workers and starve Boomi's callbacks. The image therefore uses
   `--worker-class gthread --workers 3 --threads 4` (12 slots). Keep at least
   **(expected concurrent approvals + 2)** slots free; never go below 4 threads in total.
   The dev stack (`docker-compose.yml`) uses `runserver`, which is multi-threaded, so it needs no
   change.

If `BOOMI_EXECUTE_TIMEOUT` is raised, raise `--timeout` with it. `BOOMI_EXECUTE_TIMEOUT` must be
greater than 0 (startup fails otherwise).
