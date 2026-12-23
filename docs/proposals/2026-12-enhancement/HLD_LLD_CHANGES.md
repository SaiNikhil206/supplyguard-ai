# HLD / LLD changes for the December enhancement

Status: PROPOSED - review only, not approved
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f (2026-12-01). Review date: 2026-12-03. Deadline 2026-12-31.
Updated 2026-12-04 for BRD V2 (execution stated as stubbed at baseline; adds idempotent write, read-back verification, reconciliation job, deterministic score with weights and coverage, FR-09 minimal approval, demo protection NFR-10, Supplier 360 composition).
Supersedes / revises: `docs/BRD_HLD_LLD.md` sections 15 (HLD) and 16 (LLD), mainly 15.2, 15.3, 16.1, 16.2, 16.4 and 16.7. Nothing here changes an existing file.

Inputs read: BRD_HLD_LLD s15-16, CONTRACTS (collaboration), R-22 draft sections 10-16 (`origin/roop/R-22-contracts-draft`), `tasks/proposals/S-06-split.md`, and code in `backend/apps/{core,intelligence,workflow,portal}`.

## 1. Current architecture (as built at baseline)

| Layer | What exists | Notes |
|---|---|---|
| React SPA (`frontend/`) | Vite, TS, TanStack Query; MSW mocks for lifecycle, AI usage, billing, ERP status, profile, retry | Roop |
| Django REST (`backend/`) | JWT + API key, `ROLE_MATRIX`, `TenantScopedMixin`, audit with correlation id | Uday core; Nikhil `intelligence`, `workflow`; Roop `portal` |
| PostgreSQL 16 | Tenant-owned models in `apps/core/models` (catalog, events, cases) | `RiskCase.impact` and `snapshot` are JSON |
| FastAPI mock ERP (`mock-erp/`) | GET suppliers/POs/inventory/alternates/shipments, PATCH PO, chaos endpoints | Nikhil; called only by Boomi |
| Boomi Integration | `SG_Get_*` read processes built (local runtime); **ERP execution is STUBBED**: no `SG_Execute_Approved_Action`, no PATCH row in `boomi/TEST_LOG.md`; execution (U-10), retry (U-11), correlation (N-08) not built | Uday / Nikhil |
| Boomi Event Streams | Topic, subscriber placeholder (U-08) | N-08 subscriber is a placeholder |
| Boomi API Management | 5 APIs, key + rate limit, local gateway | U-09 |
| Boomi Flow | Spec only (`boomi/flow/`); UI approval is the fallback | Roop |
| Boomi Agentstudio | Risk Analyst, Recovery Planner (live runs); Django orchestrator is the default path (`AGENT_BACKEND`) | N-07, N-09 |

Key code facts the proposal builds on:
- `intelligence/impact.py`: `compute_impact`, `score_components`, `risk_score` (case score, not supplier score).
- `agents/orchestrator.py`: `run_analysis_for_case` calls `_step(case, kind, agent_name, call)` per agent; this is where the budget check goes.
- **Execution is stubbed at baseline.** `get_execution_trigger()` defaults to `StubExecutionTrigger` (`config/settings.py:209`, `workflow/hooks.py:73`), which only logs and audits `execution.dispatch_stubbed`; the case stays EXECUTING. Real write, verification and reconciliation are new work (U-10, U-11), and the head of the critical path. The mock ERP side is real: idempotency at `mock-erp/app/main.py:194-240`.
- `workflow/services.py`: `transition()` is the only status writer; `record_decision`, `start_execution`, `dispatch_execution`, `retry_execution`, `record_execution_result`.
- `portal/views.py`: read-only viewsets and `DashboardSummaryView`.
- There is no customer-order model anywhere in `apps/core/models` (grep: none). FR-03 "customer orders" cannot be drawn from real data; see sequence 3.1.

## 2. Component change table per FR

Owner column follows CLAUDE.md: tables and migrations in Uday's `core/tenants/accounts`; logic in Nikhil's `intelligence`/`workflow`; UI read APIs in Roop's `portal`.

| FR | Component | Change | Folder / app | Owner | Task |
|---|---|---|---|---|---|
| FR-01 | `intelligence/agents/orchestrator.py` | budget check in `_step`; usage written on every run | `backend/apps/intelligence/` | Nikhil | N-15 |
| FR-01 | `integrations` callbacks | `agent` + `usage` on analysis callback; `agents_allowed` in case response | `apps/integrations/` (endpoint Uday), logic Nikhil | Uday + Nikhil | N-15 / N-08 |
| FR-01 | AI governance models | AiUsageDaily, AiCapabilityState, AiLimits, AgentRun usage fields | `apps/core/models` | Uday (migration), Nikhil (logic) | N-15 |
| FR-01 | `/admin/billing`, `/integrations/erp-status` | read APIs | `apps/portal/` | Roop | R-21 |
| FR-01 | Lifecycle | models, services, `/lifecycle/*` | models `core`, logic `apps/workflow` or new Nikhil module | Nikhil (+ Uday migration) | N-16 |
| FR-01 | Profile | `PATCH /me`, User fields | `apps/accounts/` | Uday | U-13 |
| FR-02 | Execution + retry (stubbed today; U-10 replaces the stub trigger with a Boomi-calling trigger) | `POST /executions/{id}/retry` route, Boomi execution and retry processes, dead-letter | `apps/workflow` (service exists), `apps/integrations`, `boomi/processes/` | Uday | U-10, U-11 |
| FR-03 | Impact chain | new read endpoint assembled from `RiskCase.impact`, `AffectedPO`, `snapshot`; new UI panel | `apps/portal/`, `frontend/` | Roop | R-23 |
| FR-04/06 | Supplier risk score | deterministic factor computation (no LLM), tenant weights, evidence coverage, formula version, history, single-source flag | new `apps/intelligence/supplier_risk.py`; tables in `core` | Nikhil (logic), Uday (migration) | N-17 |
| FR-05 | Early warning | alert evaluation after each recompute | `apps/intelligence/` | Nikhil | N-17 |
| FR-07 | Outcome capture | hook in `record_execution_result` and a delayed actuals fill; accuracy aggregation | `apps/workflow/`, `apps/intelligence/` | Nikhil | N-18 |
| FR-07 | Dashboard accuracy block | additive field on `/dashboard/summary` | `apps/portal/` | Roop (needs Nikhil's aggregate) | N-18 + R-24 |
| FR-09 | Minimal lifecycle qualification and activation with approval (Must); expiry tasks (Should) | stage-request model and approval, document-validity check, audit; 30-day expiry scan (Should) | `apps/workflow` (logic), `core` models | Nikhil | N-16 |
| FR-10 | My-work inbox | aggregation read API + page | `apps/portal/`, `frontend/` | Roop | R-24 |
| FR-11 | Saved views | UserPreference model + CRUD | model `apps/accounts`, endpoints `apps/portal` | Uday (model) + Roop (view) | R-24 |
| FR-13 | Empty states | frontend only | `frontend/` | Roop | R-24 |
| FR-21 | Idempotent write, read-back verification | Boomi write with `Idempotency-Key` = execution id, read-back, Django compares and sets `VERIFIED`/`MISMATCH` | `boomi/processes/`, `apps/workflow`, `apps/integrations`, `core` | Uday (Nikhil if logic moves) | U-10 |
| FR-21 | Retry, reconciliation job and API | retry reuses key; scheduled and on-demand reconciliation via Boomi; `GET /executions/reconciliation` | `apps/workflow`, `apps/integrations`, `boomi/processes/`, `core` | Uday | U-11 |
| FR-21 | Reconciliation report UI | table of drift items, run-now action | `frontend/` | Roop (D9) | R-21 |
| FR-22 / NFR-09 | Supplier 360 page; visual regression baseline | page composed from existing APIs; Playwright screenshots | `frontend/` | Roop | R-25 (new) |
| NFR-10 | Demo protection | sign-up off, admin hidden, rate limits incl. agent calls, low AI caps, reset command, kiosk user | `backend/config`, `apps/integrations/throttles.py`, `deploy/`, `frontend/` | Uday, Roop | U-12, R-19 |
| FR-18 | ERP status / adapter | `ErpConnectionState`, Tenant `erp_type`; Boomi adapter port | `core`, `boomi/processes/` | Uday | U-14 |

Cross-stream edits are not made by the task owner. Each is written as a Notes line plus Handoff blocker and needs the named owner (for example the R-24 model sits in Uday's `accounts`; it can be handed to Roop only through an explicit note agreed by the team).

## 3. Sequences for the new flows

### 3.1 Impact chain read (FR-03, R-23)

Computed on read, nothing stored.

| Step | Actor | Action |
|---|---|---|
| 1 | SPA case detail | `GET /risk-cases/{id}/impact-chain` (JWT) |
| 2 | `portal` view (`TenantScopedMixin`) | load case by `(tenant, id)`; foreign id gives 404 like a missing one |
| 3 | serializer | build nodes: event, supplier, POs (`AffectedPO` grouped by `po_id`), items (`item_id`), locations (`snapshot` inventory `location_id`) |
| 4 | serializer | per node exposure = sum of `AffectedPO.exposure_amount` of descendants, as money object |
| 5 | serializer | customer-order level: no model at baseline (reduced form of FR-03), so the level is returned as `"available": false`, "not available (no model)", never invented (NFR-04); locations come from the snapshot (source is decision D12) |
| 6 | SPA | render tree plus table fallback (NFR-05) |

Customer orders in the impact chain need an order model and a feed: 2027 (FR-20 area), not December.

### 3.2 Risk score computation and early warning (FR-04/05/06, N-17)

| Step | Actor | Action |
|---|---|---|
| 1 | Trigger: nightly job, a new `DisruptionEvent`, or an Execution result | `supplier_risk.recompute(tenant, supplier)` |
| 2 | service | read factors: delivery performance (`on_time_delivery_pct`), disruption history (count and severity of events in 180 days), single-source concentration (share of the supplier's items with no alternate in the snapshot or seed), geography (country risk table in tenant settings), quality (`quality_score`) |
| 3 | service | normalise each to 0-100, weighted sum with `risk_weights` from tenant settings (must sum to 100; defaults per D11), integer 0-100, band by existing tenant thresholds; pure function of inputs, weights and `formula_version` (deterministic, no LLM, same inputs give the same score) |
| 4 | service | write one `SupplierRiskScore` row (append-only history) with breakdown JSON; update `Supplier.risk_level` only through this service |
| 5 | service | compare with the row 30 days back: delta >= +15 or band crossing into HIGH raises one `RiskAlert` (dedupe key: supplier + kind + day) |
| 6 | service | single-source flag per item (`SupplierItemFlag` computed, see data doc) |
| 7 | audit | `supplier.risk_score.computed` only when the score changed; `risk_alert.raised` always |
| 8 | SPA | reads score and alerts through the endpoints in the API doc |

Evidence coverage (FR-04, V2): each factor reports the share of its required inputs present and names the missing ones (`missing_inputs`). Overall coverage is weight-averaged. If it is below `evidence_coverage_threshold` (D10) the result is `insufficient_evidence` and the UI shows "insufficient evidence" instead of a confident score; otherwise missing factors are excluded and listed in `missing_factors`, and remaining weights are renormalised and flagged. The seed lacks quality, lead-time and geography sources (U-03 notes), so coverage makes the gap visible rather than hiding it. `formula_version` and `weights_used` are stored with each row. Changing weights (ADMIN, sum 100) writes audit `risk_weights.updated` and takes effect on the next recompute; old rows are not rewritten. The existing case score in `impact.py` is unchanged.

### 3.3 Outcome capture after execution (FR-07, N-18)

| Step | Actor | Action |
|---|---|---|
| 1 | Boomi posts `POST /internal/executions/{id}/result` | `record_execution_result` sets SUCCESS |
| 2 | N-18 hook, after commit | create `RecommendationOutcome` (status PENDING) with predicted delay, predicted cost delta copied from the approved `Recommendation` |
| 3 | Later: closing the case or shipment data | fill actual delay (from final `Shipment.eta` / PO `expected_date` vs original) and actual cost (from the ERP PO amount delta reported by Boomi) |
| 4 | service | compute `delay_error_days`, `cost_error_pct`; set status MEASURED, or `UNMEASURABLE` with reason when actuals are missing |
| 5 | portal dashboard | accuracy summary = share of measured outcomes within tolerance (tenant setting) |

Does not touch `transition()`; the outcome is a side record. Actuals the ERP cannot supply stay null and are counted as "not measured".

### 3.4 Budget check per agent call and approve-and-resume (FR-01 / N-15)

Shape fixed by R-22 section 12; summarised here for the HLD.

| Step | Action |
|---|---|
| 1 | `run_analysis_for_case` -> `_step` calls `budget.check(tenant, capability)` before each agent call (all `AGENT_BACKEND` values) |
| 2 | `ACTIVE` and under limits: call runs; `AgentRun` gets tokens, cost, latency; `AiUsageDaily` updated in the same transaction |
| 3 | Over a limit with `HARD_STOP`: capability -> `BLOCKED` with `blocked_reason`; call refused; case stays `ANALYZING`; `RiskCase.analysis_refused_capability` set; audit `analysis.refused` |
| 4 | ADMIN `POST /admin/ai-capabilities/{key}/resume` (or raised cap): sets `exempt_limit/until`, audit with approver and comment |
| 5 | After commit, `runner.submit` restarts refused cases through the Django orchestrator; Boomi is not re-invoked |
| 6 | N-08 path only: `agents_allowed` in the case response gates Boomi; analysis callback for a non-ACTIVE capability returns 409 |

### 3.5 Lifecycle stage approval (FR-09 minimal, N-16 + R-15 follow-up UI)

| Step | Action |
|---|---|
| 1 | Procurement manager requests a stage move (PROPOSED: `POST /lifecycle/suppliers/{id}/stage-requests`; FR-09 minimal, Must) |
| 2 | Row `StageChangeRequest` (PENDING) and a My-work item for each user with approve right |
| 3 | A different user with `PROCUREMENT_MANAGER` or `ADMIN` approves or rejects; same user cannot approve own request (409) |
| 4 | Approval writes stage history, audit `lifecycle.stage.changed`; reject writes `lifecycle.stage.rejected` |
| 5 | Daily scan: documents with `expires_on` within 30 days and no open task create one work item per document (dedupe by document + expiry date) |

FR-09 minimal rules (BRD V2): Prospect/Onboarding to Qualified to Active needs a recorded approval by an allowed role AND valid required documents (document-validity check runs at approval; invalid or missing documents refuse the move with 422 and change nothing). A move without a recorded approval returns an error and changes nothing; the stage changes only inside the approve service. Step 5 (expiry tasks) is Should. Offboarding approval and the full multi-step workflow with notifications are 2027. The stage-request endpoint and model are not in R-22 and need sign-off.

### 3.6 My-work inbox aggregation (FR-10, R-24)

| Step | Action |
|---|---|
| 1 | SPA `GET /me/work-items` (JWT, role from claim) |
| 2 | `portal` builds items by role, all tenant-filtered, no table of its own: cases in states needing the user (`RECOMMENDATION_READY` for approvers, `EXECUTION_FAILED` for retry), pending stage requests, `EXPIRING`/`EXPIRED` documents, open `RiskAlert` |
| 3 | merge, sort by `due_at` then severity, paginate |
| 4 | each item carries `kind`, `entity_type`, `entity_id` and a UI route hint; no business data beyond what the target page shows |

Cost: 4 indexed queries per request; target < 300 ms on seed (NFR-06). Items disappear when the source state changes (derived, not stored).

### 3.7 ERP status derivation (R-21 / U-14)

| Step | Action |
|---|---|
| 1 | Writers: execution-result callback and Boomi connection-status callback update `ErpConnectionState` (health, last_sync_at, last_error, latency_ms) |
| 2 | Django never calls the ERP or mock-erp directly (R-22 decision 11) |
| 3 | `GET /integrations/erp-status` (portal, R-21) reads the row plus Tenant `erp_type`/`erp_display_name`; staleness rule: no sync for > N minutes shows `UNKNOWN` (N to be decided) |
| 4 | Non-admin roles get `last_error: null` |
| 5 | U-14 adapter port: canonical ERP calls go through a Boomi process; the mock adapter is Dec, the SAP stub is 2027 |

### 3.8 Idempotent ERP write and read-back verification (FR-21, U-10)

Replaces the stub path. Django never calls the mock ERP directly (R-22 decision 11); every ERP leg goes through Boomi.

| Step | Actor | Action |
|---|---|---|
| 1 | `approve` service | records the approval (insert-only), creates `Execution(PENDING)`; no ERP write without it |
| 2 | `dispatch_execution` | real trigger (replaces `StubExecutionTrigger`) publishes the request to Boomi with `execution_id` and `attempt` |
| 3 | Boomi `SG_Execute_Approved_Action` | verifies the approval reference, then `PATCH` PO at the ERP with `Idempotency-Key` = execution id |
| 4 | ERP | first call applies the change; a duplicate with the same key and body replays the first result (`Idempotent-Replayed: true`), no second change; same key with another body is 409 `KEY_REUSED` |
| 5 | Boomi | reads the PO back (GET) and posts `POST /internal/executions/{id}/result` with the write result and the `read_back` fields |
| 6 | `record_execution_result` | compares `read_back` with the approved change field by field; match sets `verification_status=VERIFIED`, `verified_at`, case to RECOVERED; difference sets `MISMATCH` with `mismatch_details`, raises an alert and audit `execution.mismatch`, and the case is not reported as recovered |
| 7 | retry (U-11) | `POST /executions/{id}/retry` reuses the same execution id, hence the same key; only retryable errors; validation and auth errors never auto-retry |

Failure paths: a chaos timeout that applied the write is safe because the same-key retry is a replay. Mismatch never triggers an automatic correction; a fix needs a new approval. Fallback if U-10 slips: keep the stub and show execution as "dispatch stubbed" in the demo (no fake verified state).

### 3.9 Reconciliation job (FR-21, U-11)

| Step | Actor | Action |
|---|---|---|
| 1 | scheduler (nightly) or `POST /executions/reconciliation/run` (ADMIN, PROCUREMENT_MANAGER) | create `ReconciliationRun` for the tenant; one running per tenant |
| 2 | Django | selects executions that reached the ERP (SUCCEEDED or VERIFIED, plus any PENDING verification) |
| 3 | Boomi read process | returns current PO fields for those executions (Django does not call the mock ERP) |
| 4 | Django | compares with the approved change: `MISSING`, `PARTIAL`, `CHANGED_AFTER_WRITE` become `ReconciliationItem` rows |
| 5 | audit and alert | drift raises an alert and audit `reconciliation.drift`; the run records counts |
| 6 | SPA (R-21) | `GET /executions/reconciliation` renders the report for ADMIN and PROCUREMENT_MANAGER |

The job is read-only toward the ERP. Mitigation (proposal only, needs Nikhil's and Uday's approval): the Django-side compare and reconciliation logic can sit in Nikhil's workflow app to relieve Uday's critical path (+16 h).

### 3.10 Supplier 360 composition (FR-22, R-25)

| Step | Action |
|---|---|
| 1 | Page loads in parallel: supplier detail (`apps/portal/views.py:120-141`), risk score (N-17, optional), supplier cases and POs, lifecycle stage and documents, scorecard, audit filtered by supplier |
| 2 | Each section is its own query with its own loading, empty and error state; a missing source says "not available" (never invented) |
| 3 | All reads are tenant-scoped; a foreign supplier id returns the same 404 as a missing one |
| 4 | No new table and no new endpoint is required; sections that need N-16 or N-17 degrade to their empty state if those tasks are cut |

### 3.11 Hosted demo protection (NFR-10, U-12 + R-19)

| Control | Where |
|---|---|
| public sign-up off; seeded demo users only; credentials rotated before the event, from host env, never in git | `load_seed --demo-users` (`DEMO_USER_PASSWORD`), host variables |
| Django `admin/` (`config/urls.py:8`) not exposed or allow-listed; returns 404/403 | `backend/config/urls.py`, host config |
| rate limits on auth, simulate and agent calls (the agent throttle does not exist yet) | `apps/integrations/throttles.py`, `settings.py:135-141` |
| low AI budget caps on the demo tenant (N-15 budget stop) | tenant `AiLimits` |
| read-only kiosk judge user (VIEWER role, `accounts/permissions.py:40`); a write attempt is refused | seed, `docs` note (R-19) |
| one-command reset under 2 min incl. new tables; health check and warm-up; backup or redeploy-from-seed | `deploy/`, reset script |
| secrets only in host variables; log grep for leaks; uptime check during judging | host, S-04 |

## 4. LLD edits to `docs/BRD_HLD_LLD.md`

| Section | Proposed edit |
|---|---|
| 15.2 | add rows: Supplier risk service, Outcome tracker (cut candidate), Work-item aggregator (cut candidate), AI budget guard, Execution verifier, Reconciliation job (all Django, no new deployable) |
| 15.3 | state that the execute step is stubbed at baseline; add steps: Boomi write with idempotency key, read-back verify (`VERIFIED`/`MISMATCH`), then outcome capture (if kept); add side loops "supplier risk recompute" and "reconciliation job" |
| 16.1 | add SupplierRiskScore, RiskAlert, RecommendationOutcome, SavedView (see DATA_MODEL_CHANGES.md); state that the impact chain is computed |
| 16.2 | add the endpoints in API_CONTRACT_CHANGES.md |
| 16.4 | add processing steps 15-19: score recompute, alert raise, outcome capture, read-back verification, reconciliation run |
| 16.7 | add budget-refusal as a recoverable condition: case stays `ANALYZING`, resume restarts; add `MISMATCH` as a recoverable condition (alert, new approval for a fix) |
| 4.1 / 4.2 | lifecycle (FR-09 minimal) and AI billing in scope; offboarding approval, FR-08, FR-12, customer-order chain and FR-20 items out of scope (2027) |

## 5. Risks to the design

| Risk | Mitigation |
|---|---|
| Three new Django services plus R-22 work is 13 team-days for Nikhil | cut order in `02_capacity.md` section 9 (N-18 before N-17 core) |
| Factor data (geography, quality) is thin in the seed | weights renormalised, missing factors shown |
| Customer orders absent | level shown as "not available (no model)"; do not fabricate; 2027 |
| U-10 real execution is stubbed today and FR-21 adds verify and reconciliation on top (+16 h for Uday) | keep U-10 first on the critical path; fallback is the stub shown honestly; move Django-side compare to Nikhil only with both approvals |
| Hosted Django cannot reach Uday's local Boomi runtime (B1) | decide hosting reach (D3) before U-12; mock deploy is fallback only |
| Migrations for N-17/N-18/R-24 sit in Uday's apps | one batched migration request, agreed before the 10 Dec freeze |
