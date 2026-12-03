# Install and run notes

(Only the parts written so far. Owner: Uday.)

## Backend web server sizing (U-10 execution dispatch)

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
