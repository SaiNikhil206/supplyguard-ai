# S-06 split proposal (Roop, 2026-12-03) - pending Nikhil + Uday OK

The frontend is built and merged on MSW mocks for these screens:
- Supplier Lifecycle (R-15)
- AI Usage & Billing (R-16)
- capability state (R-17)
- ERP status (R-18)
- Profile edit (R-14)

The matching backend has no task IDs: S-06 a-g are not yet assigned to any N- or U- task. This file proposes the split.

Nikhil and Uday: if you agree, paste your blocks into your own task file and reply in the team channel. Roop does not edit `tasks/NIKHIL.md` or `tasks/UDAY.md`, with one exception: on 2026-12-03 Roop added N-15 and N-16 to `tasks/NIKHIL.md` and U-13 and U-14 to `tasks/UDAY.md` (Nikhil and Uday to confirm).

**Order:**
1. **R-22 (CONTRACTS draft) first**, so everyone builds the same shapes.
2. Then N-15, N-16 and R-21 in parallel, with U-13 fitted in alongside.
3. U-10, U-11 and U-12 stay Uday's top priority, because they are the demo path.

**Driver:** proposed to move S-06 from Uday to Nikhil.

| Gap | Owner | Task |
|---|---|---|
| AI governance (S-06 c, d, e): capability registry (Active/Paused/Blocked), token + cost on AgentRun, usage aggregation, limits + budget stop, pause/resume/approve endpoints. Plus the what-if ERP call fix (S-06 b) | Nikhil | N-15 |
| Supplier Lifecycle backend + BRD line 37 scope update (S-06 g) | Nikhil | N-16 |
| `PATCH /me` profile fields | Uday | U-13 |
| `POST /executions/{id}/retry` + agent-call rate limiting (S-06 f) | Uday | in U-11 |
| Canonical ERP layer + adapter port, mock adapter, SAP stub optional (S-06 a) | Uday, after U-10/U-11 | U-14 |
| `/admin/billing` and `/integrations/erp-status` read APIs in `apps/portal` | Roop | R-21 |
| CONTRACTS additions from the MSW shapes (S-06 h); all three sign | Roop drafts | R-22 |

**Mock shapes to build against** (frontend, already merged). R-22 turns these into CONTRACTS sections.
- Handlers in `frontend/src/mocks/handlers/`: `aiUsage.ts`, `lifecycle.ts`, `erpStatus.ts`, `profile.ts`
- Typed clients:
  - `frontend/src/features/admin/ai-usage/api.ts`
  - `frontend/src/features/lifecycle/api.ts`
  - `frontend/src/features/erp/api.ts`

---

## Paste into `tasks/NIKHIL.md`

### N-15: AI governance backend (capability state, usage, limits, approve-and-resume)
- **Status:** todo
- **Sprint:** S4 (8-16 Dec) | **Est:** 2.5d | **Depends:** R-22, N-09
- **Branch:** `nikhil/N-15-ai-governance`
- **Model hint:** opus / medium (budget enforcement + state), sonnet / medium (aggregation, endpoints)
- **Deliverables:** logic in `apps/intelligence` / `apps/workflow`; models and migrations in Uday's `apps/core` (CONTRACTS section 10, "R-22 deltas").
  - Capability registry per tenant, with only the two LLM agents: `RISK_ANALYST` and `RECOVERY_PLANNER` (the same values as `AgentRun.agent`). What-if and the evidence check are deterministic, so they are not metered.
    - State `ACTIVE` / `PAUSED` / `BLOCKED`.
    - `blocked_reason {limit, value, cap, unit, currency, fired_at}`, `exempt_limit` and `exempt_until`.
  - `tokens_in`, `tokens_out`, `cost` and `latency_ms` on every AgentRun (null when Boomi sends no `usage`).
  - Daily usage aggregation per tenant + capability + day (`AiUsageDaily`).
  - Credits = tokens / 1000, ROUND_HALF_UP on summed tokens. Cost = credits x the tenant's `rate_per_credit`.
  - Tenant default limits + per-capability overrides:
    - daily tokens, monthly tokens, monthly cost
    - alert % and stop %, both integers
    - `HARD_STOP` vs `ALERT_ONLY`
  - Budget check per capability, right before each agent call in the Django orchestrator (`run_analysis_for_case` -> `_step`), for every `AGENT_BACKEND` (mock, claude, boomi client). It covers the trigger, the runner and `run_pending_analysis`, and skips only the refused agent (its `blocked_runs` is counted).
    - A refusal marks the case (`RiskCase.analysis_refused_capability`) and is counted once. Marked cases are skipped before `analysis.started` until a resume.
    - When a limit fires, the capability becomes `BLOCKED` and the call is refused.
    - The RiskCase stays `ANALYZING`, with audit `analysis.refused`.
  - Extend the N-09 `run_pending_analysis`:
    - skip a case whose next capability is not `ACTIVE` before writing `analysis.started`
    - after a resume or a raised cap, clear the marker and restart the refused cases (N-08 cases too) through the Django orchestrator after commit via `runner.submit`; Boomi is not re-invoked
  - N-08 Boomi-native path (Boomi's own process invokes the agents after `POST /internal/risk-cases`; not tied to `AGENT_BACKEND`). Only here:
    - the `POST /internal/risk-cases` response returns `agents_allowed {RISK_ANALYST, RECOVERY_PLANNER}`
    - `POST /internal/risk-cases/{id}/analysis` takes `agent` (`RISK_ANALYST` / `RECOVERY_PLANNER`) and sends one callback per agent, plus an optional `usage {tokens_in, tokens_out, latency_ms}`
    - Django refuses that callback (409, `analysis.refused`) for a capability that is not `ACTIVE`
  - **Note for N-08:** on the Boomi-native path, the Boomi process:
    - must not invoke an agent whose `agents_allowed` flag is false
    - posts one analysis callback per agent with `agent` set
    - passes `usage` from the Execute API reply when it has token counts

    Restarts after a resume are done by Django, not by Boomi.
  - Endpoints per CONTRACTS section 12 (R-22):
    - `GET /admin/ai-usage?from&to`
    - `GET/PUT /admin/ai-limits`. PUT is audited with before/after and rejects unknown top-level fields.
    - `GET /admin/ai-capabilities`
    - `POST /admin/ai-capabilities/{key}/pause|resume`. Resume of a `BLOCKED` capability is the admin approval: it sets `exempt_limit` and `exempt_until` (end of the fired period) and audit-logs the comment and the approver. Raising the cap also clears the block.
  - All of these are ADMIN only: 403 for everyone else, including on GET. 409 on pause-while-blocked.
  - Fix S-06 b: `whatif.py:78` calls the ERP directly; route it through the adapter.
- **Acceptance:**
  - [ ] Shapes match CONTRACTS section 12 (R-22), and the R-16/R-17 screens work with `VITE_API_MOCK=false`
  - [ ] Reaching `stop_threshold_pct` of an effective cap with `HARD_STOP` blocks the capability and its next agent call is refused (case stays `ANALYZING`)
  - [ ] Only an ADMIN resume or a raised cap clears the block; the exempt limit does not re-block before `exempt_until`, other limits still apply; audit rows written
  - [ ] Tenant-scoped everywhere; non-admins get 403 on every route
  - [ ] Boomi path:
    - `agents_allowed` matches the budget check
    - the analysis callback returns 409 + `analysis.refused` for a non-`ACTIVE` capability
    - a run without `usage` is excluded from usage, limits and billing
  - [ ] pytest for aggregation and rounding, limit validation (caps >= 0, integer stop 1-100, integer alert < stop), block/resume/exemption, tenancy
- **Done in:** -
- **Notes:** From S-06 c, d, e, b. The models (AgentRun fields, AiUsageDaily, AiCapabilityState, AiLimits) are migrations in Uday's `apps/core`; coordinate the order with Uday.

### N-16: Supplier Lifecycle backend
- **Status:** todo
- **Sprint:** S4 (10-18 Dec) | **Est:** 2d | **Depends:** R-22
- **Branch:** `nikhil/N-16-lifecycle-backend`
- **Model hint:** opus / medium (data model + states), sonnet / medium (endpoints, seed)
- **Deliverables:** logic in Nikhil's stream; the lifecycle models are migrations in Uday's `apps/core` (CONTRACTS section 10 deltas; coordinate the order with Uday).
  - Lifecycle stage per supplier, with `days_in_stage` (whole UTC days) and `owner` (display name).
    - Stages: `PROSPECT`, `ONBOARDING`, `QUALIFICATION`, `ACTIVE`, `UNDER_REVIEW`, `OFFBOARDING`, `OFFBOARDED`.
    - Every stage change resets `days_in_stage` to 0.
  - Compliance documents (`DOC-000001` ids from IdSequence):
    - type `ISO_9001` / `INSURANCE` / `TAX_CERT` / `NDA` / `ESG` / `BANK_DETAILS`
    - `expires_on`
    - status derived on read, never stored: `MISSING` when `expires_on` is null, `EXPIRED` when it is before today, `EXPIRING` when it is 0-30 days ahead, `VALID` otherwise
  - Scorecard per supplier: on-time %, quality, cost variance, responsiveness, 6-month trend.
    - Compute from seed/PO data where possible; a metric with no source is `null`, never invented.
    - Always an object for a tenant supplier, never a 404; an all-`null` object with `trend: []` when there is no data.
    - `quality_acceptance_pct` = the last point's `quality_pct`, and `quality_ppm` = `round((100 - quality_pct) x 10000)`.
    - `grade` is A >= 92, B 85-91, C 75-84, D < 75, or `null` when `overall_score` is null.
  - Offboardings (`OFB-000001`): reason, target date, `started_on`, and the 5 fixed checklist items.
    - The checklist is a manual record only: ticking `ERP_VENDOR_BLOCKED` makes no ERP or Boomi call.
    - All items done -> `COMPLETED`, and the supplier moves to `OFFBOARDED`.
    - Un-ticking an item reopens the offboarding: `IN_PROGRESS`, and the supplier moves back to `OFFBOARDING`.
  - Endpoints per CONTRACTS section 13 (R-22):
    - `GET /lifecycle/suppliers?stage=`
    - `GET /lifecycle/documents?supplier_id=&status=`
    - `GET /lifecycle/scorecards/{supplier_id}`
    - `GET /lifecycle/offboardings?status=`
    - `POST /lifecycle/offboardings`
    - `PATCH /lifecycle/offboardings/{id}/checklist`
    - Lists use the paginated envelope (25, max 100).
    - Reads: all 4 user roles (`lifecycle.read`). Writes: ADMIN or PROCUREMENT_MANAGER (`lifecycle.write`, in `ROLE_MATRIX`, coordinated with Uday).
    - Error rules:
      - a bad enum filter gives 400; an unknown `supplier_id` filter gives an empty list
      - an unknown or other-tenant id in the path gives 404; in the body, 400 with `details`
      - POST gives 409 when an offboarding is already IN_PROGRESS or the supplier is already OFFBOARDED
  - Audit rows (`entity_type=Offboarding`); a no-op write writes none:
    - `offboarding.started`
    - `offboarding.checklist_updated`
    - `offboarding.completed`
    - `offboarding.reopened`
  - Seed data for both tenants.
  - Update BRD line 37, which currently marks onboarding as out of scope.
- **Acceptance:**
  - [ ] Shapes match CONTRACTS section 13 (R-22), and the R-15 screens work with `VITE_API_MOCK=false`
  - [ ] Tenant-scoped; role gating on writes; audit rows for offboarding actions (incl. reopen)
  - [ ] Scorecard returns an object (nullable metrics) for every tenant supplier; nothing invented
  - [ ] pytest for stage grouping, document status from expiry, checklist complete/reopen, 409 cases, filter errors, pagination, tenancy
- **Done in:** -
- **Notes:** From S-06 g.

---

## Paste into `tasks/UDAY.md`

### U-13: Profile update endpoint (`PATCH /me`)
- **Status:** todo
- **Sprint:** S4 (8-10 Dec) | **Est:** 0.5d | **Depends:** R-22
- **Branch:** `uday/U-13-patch-me`
- **Model hint:** sonnet / medium
- **Deliverables:** `PATCH /me` in `apps/accounts`.
  - Editable fields:
    - `name`
    - email (validated; unique per tenant, case-insensitive; a clash gives 409 with `details.email`). The same 409 mapping applies to the existing `POST /users`.
    - phone
    - job_title
    - notification preferences, as defined in CONTRACTS
  - No role or tenant changes.
  - Writes an audit row.
  - `GET /me` returns the new fields.
- **Acceptance:**
  - [ ] Shape matches CONTRACTS (R-22); the R-14 Profile page saves with `VITE_API_MOCK=false`
  - [ ] Cannot change role, tenant or another user; pytest incl. validation errors
  - [ ] An email clash returns 409 with `details.email` on both `PATCH /me` and `POST /users`
- **Done in:** -
- **Notes:** Frontend mock: `frontend/src/mocks/handlers/profile.ts`.

### U-14: Canonical ERP layer + adapter port (mock adapter)
- **Status:** todo
- **Sprint:** S4-S5 (after U-10, U-11) | **Est:** 2d | **Depends:** U-10, U-11, R-22
- **Branch:** `uday/U-14-erp-adapter`
- **Model hint:** opus / medium
- **Deliverables:**
  - Canonical JSON model: supplier, PO, shipment, inventory.
  - ERP adapter interface, with the mock-erp adapter.
  - New tenant fields `Tenant.erp_type` (`MOCK` / `SAP`, default `MOCK`) and `Tenant.erp_display_name` (default `Mock ERP`), with a migration in `apps/tenants`.
  - The adapter reaches the ERP only through Boomi; Django never calls mock-erp or any ERP URL (CONTRACTS section 5).
  - `ErpConnectionState` in `apps/core`, one row per tenant (CONTRACTS section 10 deltas). Fields:
    - `health`: `CONNECTED` / `DEGRADED` / `DOWN` / `UNKNOWN`
    - `last_sync_at`: the last successful Boomi-reported ERP round trip
    - `last_error`: sanitised, no secrets or credential URLs
    - `latency_ms`
    - `updated_at`
  - `ErpConnectionState` is written only from Boomi-reported results: the execution-result callback (U-10) and the Boomi connection status (U-11). Before any data arrives, `health` is `UNKNOWN`.
  - R-21 reads these fields for `GET /integrations/erp-status` (CONTRACTS section 14). The endpoint, its roles (`erp.status.read`, all 4 user roles) and the `last_error` masking for non-admins are R-21's. Uday's part is adding the `erp.status.read` key to `ROLE_MATRIX` (`apps/accounts/permissions.py`), or approving R-21's edit there.
  - SAP adapter as a stub, only if time allows.
- **Acceptance:**
  - [ ] No direct ERP calls outside the adapter, and none from Django to mock-erp; existing flows still pass
  - [ ] `erp_type` / `erp_display_name` per tenant; `ErpConnectionState` is updated from Boomi results (pytest: success sets `CONNECTED` + `last_sync_at`, failure sets `last_error` sanitised); `UNKNOWN` before any data
  - [ ] `erp.status.read` is in `ROLE_MATRIX` for all 4 user roles; `integrations.status` stays ADMIN
- **Done in:** -
- **Notes:** From S-06 a. If time is short, cut to the mock adapter + `erp_type` only. Also add to U-11: agent-call rate limiting (S-06 f) and `POST /executions/{id}/retry`.
