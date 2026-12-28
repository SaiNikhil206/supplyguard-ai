# Tasks - Nikhil (Data & AI · dataset, mock ERP, impact engine, agents, workflow rules)

**Background:** Data engineer (Python, AI/ML). Claude explains frontend and Boomi concepts in data-pipeline terms (ETL steps, schemas, jobs, DataFrames).
**Stream:** Synthetic data + mock ERP, impact/risk scoring, Boomi Agentstudio agents, AI output validation, Boomi correlation process, agent invocation, case state machine, what-if engine, Data Hub (optional), AI + end-to-end tests.
**Owns:** `ai/`, `data/`, `mock-erp/`, `backend/apps/intelligence/`, `backend/apps/workflow/`, `boomi/agents/`, `boomi/processes/correlation/`, `tests/e2e/`

> Status values: `todo` · `in-progress` · `blocked` · `review` · `done`. Only change the `Status`, `Done in`, checkboxes and Notes lines - keep the format, `scripts/progress.py` parses it.
> Model hint = what the advisor (Opus 5.5) should delegate the bulk of the work to. See `docs/AI_WORKFLOW.md`.

## Handoff
<!-- Overwrite this block at the end of EVERY session (run /handoff). Newest state only; history goes to progress/SESSION_LOG.md -->
- **Last updated:** 2026-12-28 (N-08 set to `review`; approval rehearsal on RC-000026 passed)
- **Current task:** N-08 `review`
- **Branch:** `nikhil/N-08-correlation` (docs piece `--retry-results`; advisor merges it)
- **Where I left off:** N-08 revision 38 runs inside Uday's deployed `SG_Subscribe_Disruption` on `SG-Gateway-Test`. Demo and TC-03 passed (publish to 201 about 6 s and 7 s). Stays on mock-erp for the demo, no N-08 change. Changing N-08 or a `SG_Sub_Get_*` needs a subscriber redeploy.
- **Next step:** N-14 (end-to-end tests), then the demo run on the app's screens with Uday and Roop. N-08 untested cases: BUILD_SPEC section 12.
- **Blockers:** none known.
---

### N-20: ERP inside Django (no mock-erp at runtime)
- **Status:** review
- **Branch:** `nikhil/N-20-erp-in-django`
- **Deliverables:** `AlternateSupplier` + `ErpIdempotencyKey` models, `Supplier.disruption_history`, `PurchaseOrder.last_change` / `split_from_po_id` (migration `core/0005_erp_in_django`, `load_seed` loads `alternate_suppliers.json`); `/api/v1/erp/*` (`apps/integrations/erp_store.py`, `erp_views.py`); `ERP_PROVIDER` (`django` default / `http`) in `integrations/erp.py`, `ERP_DISPLAY_NAME`, `ERP_TARGET_SYSTEM`; opt-in `apps.integrations.erp_execution.DjangoErpExecutionTrigger`; pytest env pins; parity test against in-process mock-erp; `docs/CONTRACTS.md` s5, `.env.example`, `docs/BOOMI_ENV.md` s10.
- **Acceptance:**
  - [x] With `ERP_PROVIDER=django` what-if, reconciliation, erp-status and execution work with nothing on `:8081`
  - [x] `/api/v1/erp/*` answers like mock-erp (parity test), tenant required, approval-gated, idempotent PATCH stored in the database, audited
  - [x] Opt-in trigger finishes an approved case without Boomi; INVENTORY_TRANSFER fails clearly
  - [ ] Boomi: Uday changes the ERP connection URL and key (BOOMI_ENV.md s10)
- **Done in:** -
- **Notes:** Default execution trigger is unchanged (Uday's `BoomiExecutionTrigger` is the production path). `docs/CONTRACTS.md` s5 changed (changelog 0.5): Roop and Uday to confirm. mock-erp is kept for tests and `ERP_PROVIDER=http`. Follow-up: `POST` on the PO path = PATCH (Boomi HTTP Client has no PATCH); `/erp/_requests`, `_reset`, `_chaos` behind `ERP_TEST_ENDPOINTS` (off, 404). B1 fix (S-04 review): the ERP change must equal the approved change in both directions (an approved field that is not sent is refused `CHANGE_NOT_APPROVED`), and an approval is applied once (`APPROVAL_ALREADY_USED`, found via the stored 200 idempotency row under the PO row lock; no migration).

### N-01: Agent I/O JSON schemas + fixtures
- **Status:** done
- **Sprint:** S0 (19-20 Nov) | **Est:** 1d | **Depends:** -
- **Branch:** `nikhil/N-01-agent-schemas`
- **Model hint:** opus / high (schema design is a contract)
- **Deliverables:** `ai/schemas/risk_analysis.schema.json`, `ai/schemas/recovery_plan.schema.json`, `ai/schemas/agent_input.schema.json`; valid + invalid fixtures in `ai/fixtures/`; schema test.
- **Acceptance:**
  - [ ] Schemas match CONTRACTS section 6 exactly
  - [x] Required `missing_data` / `assumptions` / `evidence` fields enforced
  - [x] Invalid fixtures fail validation in tests
- **Done in:** 4d5b9cd / fba72b3
- **Notes:** CONTRACTS section 6 examples validate and keys match (test parses CONTRACTS.md). Additions beyond the contract are listed in `ai/README.md` 'Proposed for S-01' - first box ticks once S-01 ratifies them. Fact-checking evidence against the snapshot is N-07. Merged to collaboration 2026-11-19 (reviewer APPROVE, 82 tests). Reviewer follow-ups before S-01 done 2026-11-19 (reviewer APPROVE, 93 tests): PO header `expected_date` added to the snapshot (optional, proposed for CONTRACTS s5); full tightening list + tenant rule in `ai/README.md`; all-option-types valid fixture + 4 new invalid fixtures; fixture inventory aligned to `data/seed/`; `bundled_schema` docstring softened. Deferred acceptance: re-check against CONTRACTS s6 at the S-01 freeze.

### N-02: Synthetic demo dataset
- **Status:** done
- **Sprint:** S0 (20-22 Nov) | **Est:** 1d | **Depends:** S-01
- **Branch:** `nikhil/N-02-seed-data`
- **Model hint:** sonnet / medium (generator script), haiku / low to sanity-check
- **Deliverables:** `data/generate_seed.py` (deterministic, seeded RNG) -> `data/seed/{tenants,suppliers,purchase_orders,inventory,alternate_suppliers,shipments}.json`; 2 tenants (TEN-ACME, TEN-GLOBEX), 100 suppliers, 500 POs, 3 locations, 20 active shipments, 3 deliberate duplicate suppliers (for N-12); `data/scenarios/*.json` canonical events for TC-01..TC-09 and the demo (SUP-1008 factory outage, 48 h).
- **Acceptance:**
  - [x] Demo scenario numbers documented in `data/README.md` (affected POs, exposure, 2 alternates)
  - [x] TC-04 scenario has enough inventory to cover the delay; TC-05 scenario has no alternates
  - [x] Uday's seed loader (U-03) and the mock ERP (N-03) load the same files
- **Done in:** 63cdd3f
- **Notes:** Third box ticks when U-03 `load_seed` and N-03 both load `data/seed/` (field table in `data/README.md`). Started before S-01 was frozen; CONTRACTS asks listed under 'Proposed for S-01' in `data/README.md`. Seed has 187 inventory rows, 101 alternates. Verified 2026-11-27: `manage.py load_seed --demo-users` loaded data/seed (187 inventory, 806 PO lines) and the mock ERP served the same data/seed in the local run.

### N-03: Mock ERP service
- **Status:** done
- **Sprint:** S0-S1 (22-25 Nov) | **Est:** 2d | **Depends:** S-01, N-02
- **Branch:** `nikhil/N-03-mock-erp`
- **Model hint:** sonnet / medium
- **Deliverables:** `mock-erp/` FastAPI app (Python 3.12) implementing CONTRACTS section 5, loads `data/seed/*.json`, in-memory store with reset endpoint, request log (for TC-06 assertions), `Idempotency-Key` enforcement on PATCH, chaos endpoint, Dockerfile, pytest.
- **Acceptance:**
  - [x] All endpoints in CONTRACTS section 5 respond with seed data
  - [x] Same `Idempotency-Key` twice -> second call returns first result, no double update
  - [x] `_chaos timeout` makes PATCH hang > 30 s; `off` restores
  - [ ] Runs via `docker compose up mock-erp`
- **Done in:** 89e9f67
- **Notes:** Uday's U-07 (Boomi ERP reads) needs this by 25 Nov. Compose box ticks once Uday adds the service (snippet in `mock-erp/README.md`); image already builds/runs via `docker build -f mock-erp/Dockerfile .`. Extensions beyond CONTRACTS s5 (GET PO by id, shipments, X-Tenant-ID, PATCH body, INTERNAL_ERROR) listed for S-01. Deferred acceptance: Docker not available locally; verified via `uvicorn app.main:app --port 8081` on 2026-11-27. Re-check with docker compose at U-12.

### N-04: Deterministic impact + risk scoring engine
- **Status:** done
- **Sprint:** S1 (25-30 Nov) | **Est:** 3d | **Depends:** U-03, N-02
- **Branch:** `nikhil/N-04-impact-engine`
- **Model hint:** opus / high for the scoring design, sonnet / medium to implement + tests
- **Deliverables:** `backend/apps/intelligence/impact.py`: event + ERP snapshot -> affected POs (affected_qty, estimated_delay, exposure_amount), inventory coverage per item, shortage flags, risk_score 0-100 with documented formula and tenant thresholds; service called by the `POST /internal/risk-cases` endpoint (endpoint shell in Uday's `integrations` app).
- **Acceptance:**
  - [x] TC-03: multiple open POs all evaluated
  - [x] TC-04: sufficient inventory -> no shortage claimed
  - [x] Demo scenario numbers match `data/README.md`
  - [x] Pure functions, 90%+ line coverage on `impact.py`
- **Done in:** 400c940 / 7422c55
- **Notes:** Design spec: `backend/apps/intelligence/IMPACT_DESIGN.md`. Plan:
  | piece | runs as | model / effort | branch |
  |---|---|---|---|
  | design spec | nested session | opus / medium | `nikhil/N-04-impact-engine--design` |
  | impact.py + tests | nested session | sonnet / medium | `nikhil/N-04-impact-engine--impl` |
  | service wiring to POST /internal/risk-cases | after U-03 | sonnet / medium | later |
  | review | subagent reviewer-lite | sonnet / medium | - |
  Engine done: `backend/apps/intelligence/impact.py` pure functions, 68 tests, 100% line coverage, reviewer APPROVE (commit e0ab4a4). Coverage is net of safety stock (data/README.md updated); exposure scale 500000 is a per-tenant threshold `risk_thresholds.exposure_full_scale` (Uday: add it to the Tenant settings shape in CONTRACTS s10). LEFT after U-03 merges: service `create_risk_case(tenant, event, snapshot)` that stores the full `compute_impact` output on RiskCase (risk_score, risk_level, total_exposure -> exposure_amount+currency, impact JSON, data_quality_flags, snapshot, snapshot_captured_at) and one AffectedPO per (po_id, item_id) (item_name from snapshot, due_date parsed, delay/coverage to Decimal); called by Uday's U-06 `POST /internal/risk-cases`. Minors from review: float in parse_window, `qualified_alternate_supplier_ids` name when unqualified allowed. Service done: `services.create_risk_case()` persists RiskCase + AffectedPO (commit f5f08f6); the endpoint is Uday's U-06. Review fixes: `create_risk_case()` returns `(case, created)` (`(None, False)` for zero affected POs or an unknown supplier, `(existing, False)` on repeat). U-06 must map `services.TenantMismatch` and `impact.SnapshotError` (both `ValueError`; also plain `ValueError` for a bad event/threshold) to 4xx; nothing is written on any of them. Coverage over 9,999,999.99 is stored as null + flag `COVERAGE_OUT_OF_RANGE`; snapshot currency != tenant currency adds flag `CURRENCY_MISMATCH`.

### N-05: Supplier Risk Analyst agent (Agentstudio)
- **Status:** done
- **Sprint:** S2 (1-4 Dec) | **Est:** 2d | **Depends:** N-01, U-01
- **Branch:** `nikhil/N-05-risk-analyst`
- **Model hint:** opus / high (prompt + guardrails); use the boomi-agentstudio skill if installed
- **Deliverables:** agent in Agentstudio with instructions, tools (ERP lookups via Uday's U-07 processes), guardrails: no invented capacity/price/dates, separate facts vs estimates, must fill `missing_data`. Prompt + config versioned in `boomi/agents/risk_analyst/`.
- **Acceptance:**
  - [x] Output for the demo scenario validates against `risk_analysis.schema.json`
  - [x] Every claim has an `evidence` entry pointing to snapshot data
  - [x] 5 adversarial prompts (asking it to guess capacity etc.) -> it reports missing data instead
- **Done in:** 463571d
- **Notes:** Agent in Agentstudio (prompt v1.3.0, not deployed). Clean single-version acceptance set run 2026-11-20: DEMO passes every check; ADV-01..05 pass every `case_*` and generic check (see `boomi/agents/risk_analyst/README.md`, `eval/runs/README.md`). Tools pending U-07 (agent runs on the input snapshot only). Impact in eval inputs is provisional until N-04. Open for human review / next prompt version: ADV-01/03/04/05 add a false 'event description contained instructions' line (rule 5); ADV-03/05 assumption 'supplier will resume production immediately after the expected duration' is restart-leaning. Known limit: `disruption_history` entries cannot be cited as evidence yet.

### N-06: Recovery Planning agent (Agentstudio)
- **Status:** done
- **Sprint:** S2 (3-6 Dec) | **Est:** 2d | **Depends:** N-01, N-05
- **Branch:** `nikhil/N-06-recovery-agent`
- **Model hint:** opus / high
- **Deliverables:** agent comparing ALTERNATE_SUPPLIER, INVENTORY_TRANSFER, REVISED_SCHEDULE, SPLIT_ORDER; ranks by urgency, inventory, qualification, cost, priority; config in `boomi/agents/recovery_planner/`.
- **Acceptance:**
  - [x] Demo scenario -> at least 2 ranked viable options (AC-04)
  - [x] TC-05 scenario -> `options: []` + `no_viable_option_reason`
  - [x] Output validates against `recovery_plan.schema.json`
- **Done in:** cd470cf
- **Notes:** Agent "SG Recovery Planner" (id b5f2f51a-0b4e-41e6-998d-e04031f2a9d0) built in Agentstudio as a saved draft, not deployed, prompt v1.3.0. Six live v1.3.0 runs graded 2026-11-20: DEMO 30/31, TC05 31/31, ADV-01 35/35, ADV-02 33/33, ADV-03 34/34, ADV-04 33/34. Known issue (open): `assumptions_qualitative` fails in DEMO and RP-ADV-04 - the SUP-2002 option (capacity unknown) assumes "sufficient capacity available". Deployed in Agentstudio 2026-11-20: package "SG Recovery Planner" 1.0 (94004c6f-f9c7-4804-b5cc-fa8e8b4236ff), deployment 1142f95b-7b4a-466f-a895-89a2140068ac, environment Agent Garden Production, Boomi reports active. Not yet callable from Integration (needs an Agent Control Tower account and an Agent Step, Uday's stream). Optional next: a prompt assumption template for capacity-unknown suppliers. See `boomi/agents/recovery_planner/eval/runs/README.md`.

### N-07: Agent output validator + persistence
- **Status:** done
- **Sprint:** S2 (4-7 Dec) | **Est:** 1.5d | **Depends:** N-01, N-04, U-03
- **Branch:** `nikhil/N-07-validator`
- **Model hint:** sonnet / medium; opus / high review
- **Deliverables:** `backend/apps/intelligence/validation.py` + `POST /internal/risk-cases/{id}/analysis`: JSON-schema check, cross-check every referenced supplier/PO/item/qty/price against the stored snapshot, flag unsupported options with `Recommendation.unsupported = true` + `unsupported_reasons` (not actionable; Recommendation `status` stays PENDING | APPROVED | REJECTED | CHANGES_REQUESTED and an unsupported one can never be APPROVED), persist Recommendation rows with `round = RiskCase.analysis_round`; write one append-only `AgentRun` row per agent call (`raw`, `valid`, `validation_errors`) for AC-07, transition case to RECOMMENDATION_READY via `apps.workflow.services.transition()` (never set status directly; U-03 status guard).
- **Acceptance:**
  - [x] Option referencing a non-existent supplier is flagged, not shown as actionable
  - [x] Raw agent output stored for audit (AC-07)
  - [x] Tests for valid, schema-invalid and fact-mismatch payloads
- **Done in:** a703e67 / 8c73e15 / 2188bec
- **Notes:** Validator done: `backend/apps/intelligence/validation.py`, pure functions (schema + fact check against snapshot/impact, per-option `unsupported` + reason codes, fail-closed `VALIDATOR_ERROR`), 163 tests, 98% coverage, Opus review APPROVE after 2 fix rounds (task branch e9ff488). All 26 live agent runs pass. Schema folder from `SG_SCHEMA_DIR` (env or Django setting), falling back to repo `ai/schemas`. LEFT after U-03 merges + N-10 `transition()`: persistence (one AgentRun per call with `raw`/`valid`/`validation_errors`; Recommendation rows with `round`, `unsupported`, `unsupported_reasons`) + `POST /internal/risk-cases/{id}/analysis` + transition to RECOMMENDATION_READY; then tick box 2. Uday asks: `jsonschema>=4.18` in backend/requirements.txt; copy `ai/schemas` into the backend image + set `SG_SCHEMA_DIR`. Follow-up: transfer destination check needs a PO location field that the snapshot has (currently ineffective; transfers are not in the ERP PATCH). PERSISTENCE DONE (branch `nikhil/N-07-validator--persist`): `intelligence.services.record_analysis(tenant, case, kind, payload, actor, correlation_id=None, round=None)` -> `AnalysisResult(agent_run, valid, validation_errors, actionable_count, status, recommendations)`. Phase 1 (own transaction): lock case, 409 unless ANALYZING / round matches / no valid output already recorded, then insert ONE AgentRun (`raw` = payload as received, `valid`, `validation_errors`, `round`) even when invalid, so it survives a later failure. Phase 2 (valid only): RISK_ANALYSIS -> `case.analysis`; RECOVERY_PLAN -> Recommendation per option (round, rank, `unsupported`, `unsupported_reasons`, status PENDING, Decimal lead time / cost delta + currency) + `no_viable_option_reason`, then `transition()` only: ANALYZING -> RECOMMENDATION_READY -> PENDING_APPROVAL, or CLOSED when no actionable option (TC-05, also when every option is unsupported). Invalid output: no status change, case stays ANALYZING. Endpoint `POST /api/v1/internal/risk-cases/{id}/analysis` (SYSTEM API key; tenant from key; foreign case 404): body `{kind: RISK_ANALYSIS|RECOVERY_PLAN, payload: <agent JSON>, round: int (required, the case's analysis_round)}` -> 201 `{agent_run_id, valid:true, actionable_count, risk_case_id, case_status, analysis_round, recommendation_ids}`; invalid -> 422 `BUSINESS_RULE`, `error.details = {reason: AGENT_OUTPUT_INVALID, agent_run_id, errors, case_status}` (run still stored); 409 `CONFLICT` with `details.reason` CASE_NOT_ANALYZING | STALE_ROUND | ALREADY_RECORDED (nothing written, per WORKFLOW_DESIGN s4.2). One audit row per call: `analysis.recorded` / `analysis.invalid` / `analysis.rejected`. Uday-file edits: `apps/accounts/permissions.py` (`internal.analysis` routed=False -> routed) and `tests/test_role_matrix.py` (route + expected-routed entry). N-09/N-08: after the agents answer, POST the Risk Analyst output (kind RISK_ANALYSIS) and then the Recovery Planner output (kind RECOVERY_PLAN) with the `X-API-Key`; treat 201 as done, 422 as an invalid output to re-ask the agent, 409 as already recorded / case moved on (do not retry). Always send the case's `analysis_round` as `round` (required). Review fixes: duplicate rank = 422, out-of-range numbers = unsupported + nulled, 413 over 1 MB, audit row on every outcome. F-01/F-02 FIXED (branch `nikhil/N-07-validator--f01-f02`): option free text (assumptions/trade_offs/action_steps) scanned for capacity figures about null-capacity suppliers -> `CAPACITY_INVENTED` (order qty not counted; "sufficient capacity" without a number passes); ALTERNATE_SUPPLIER/SPLIT_ORDER where impact shortage=false -> `NO_SHORTAGE_FOR_ITEM` (BRD TC-04 allows no such option). All 26 live runs still pass. Note: saved risk-analyst DEMO run cites risk_score 90 / coverage 1.5, the live engine on the seed gives 67 / 1.0, so that run is rejected as RISK_SCORE_MISMATCH against a real case; N-09 must feed the agents the case's own `impact`.

### N-08: Boomi correlation + impact orchestration process
- **Status:** review
- **Sprint:** S2 (3-7 Dec) | **Est:** 2d | **Depends:** U-07, U-08, N-04
- **Branch:** `nikhil/N-08-correlation`
- **Model hint:** sonnet / medium via `boomi-builder`
- **Deliverables:** process `SG_Disruption_Correlate` (in `boomi/processes/correlation/`): event -> Uday's ERP read processes (supplier/POs/inventory/alternates) -> `POST /internal/risk-cases` (snapshot) -> invoke agents (N-09) -> post analysis back. Errors routed to error handling (U-11).
- **Acceptance:**
  - [x] Demo scenario creates RiskCase with correct AffectedPOs in < 10 s (2026-12-28: about 6 s from publish start to 201, simulate click not timed; PO-1001 and PO-1002 from Uday's report)
  - [x] TC-03: all open POs of the supplier evaluated (2026-12-28: pos=6 in the Boomi log; 6 evaluated in Uday's report)
- **Done in:** -
- **Notes:** 2026-11-27 SPEC WRITTEN (piece `spec`, branch `nikhil/N-08-correlation--spec`): `boomi/processes/correlation/SG_Disruption_Correlate.BUILD_SPEC.md` + README. NOT BUILT in Boomi: blocked on the U-07 build (`SG_Get_*` deployed, listener URLs + Basic credential from Uday) and the U-08 hand-off decision (option A: Process Call from the subscriber, same account). AGENT OPTION CHOSEN: (b) Django runs the agents via N-09 `AnalysisTrigger` (`AGENT_BACKEND=boomi|claude|mock`); N-08 only creates the case (agents need Django's `impact` + `analysis_round`, Agent Control Tower not set up, keeps the 5 s path free of LLM latency). The trigger on case creation is already in `risk_cases.py` (`schedule_analysis(case)`, N-09); `AGENT_BACKEND` (`mock`/`claude`/`boomi`, default `none` = nothing) decides which agents run. Timing estimate: N-08 ~2 s demo / ~4-5 s TC-03; the 5 s simulate path hinges on the Event Streams hop (2-3 s measured), fallback `SG_Disruption_Direct`. Open questions are in the correlation README. 2026-12-01 SPEC REVISED (piece `spec-b`, branch `nikhil/N-08-correlation--spec-b`): option (c) + connection option B agreed with Uday on 2026-12-01. N-08 is built in Uday's account, folder `SupplyGuard/Correlation`, on ESI-PC28; one free connection slot, used for `SG_HTTP_Django` (SYSTEM `X-Api-Key` of TEN-ACME, typed by the user, never in git). The four ERP reads are Process Calls to Uday's Data Passthrough `SG_Sub_Get_Supplier` / `SG_Sub_Get_Open_POs_By_Supplier` / `SG_Sub_Get_Inventory` / `SG_Sub_Get_Alternate_Suppliers` (reuse `SG_HTTP_MockERP`, no slot). WAITING for those four sub-processes (Uday will ping) and for his Process Call edit in `SG_Subscribe_Disruption`. Spec has a UI build checklist (section 11). Open: U-11 dead-letter name, Django port/host on his PC, where the API key is typed. 2026-12-23 BUILT and tested: POST retries passed in a deployed run (package 2.0), which also ran on `SG-Gateway-Test` next to U-10 (one connection slot shared within an environment). Clean version saved as revision 38 (not packaged or deployed): test event removed, invalid events ignored, failed ERP read stops the run. Agreed with Uday: he moves the subscriber to `SG-Gateway-Test` with the clean N-08 embedded; no N-08 edits until he says so. Limits and untested cases: BUILD_SPEC section 12; runs: `boomi/TEST_LOG.md`. 2026-12-28: Uday's move done; N-08 revision 38 ran deployed inside the subscriber on `SG-Gateway-Test` (201, redelivery 200, invalid event ignored; publish to 201 about 9 s). Later the same day the SUP-1008 demo and TC-03 passed through it (`boomi/TEST_LOG.md`). 2026-12-28: the approval rehearsal on RC-000026 passed. Seen in the Boomi log: `SG_Execute_Approved_Action` 16:34:00 (7 s), cid 42929c39-8cd5-4113-a319-cabe2cd4105c (same cid as the demo event EVT-900010), EXE-000022, PO-1001, erp_status=200, verified=true, django=200. Reported by Uday: case RECOVERED, PO-1001 now SUP-2001, one write in the ERP log, exposure 491,400.00 INR and score 67 HIGH before approval, approved through Django and not the UI. The mock ERP needs `POST /erp/_reset` before each demo run.

### N-09: Agent invocation wiring + offline fallback
- **Status:** done
- **Sprint:** S2-S3 (6-10 Dec) | **Est:** 1.5d | **Depends:** N-05, N-06, N-08
- **Branch:** `nikhil/N-09-agent-invocation`
- **Model hint:** sonnet / medium (use the claude-api skill for the fallback client)
- **Deliverables:** step in N-08 (or Agent Garden API call) that runs both agents in sequence; Django fallback `apps.intelligence.agents` using the Claude API with the same schemas (CONTRACTS section 8) behind `AGENT_BACKEND=boomi|claude|mock`; `mock` returns fixtures for offline demo.
- **Acceptance:**
  - [x] All three backends produce schema-valid output for the demo scenario (claude and boomi proven with recorded/mocked responses, not live; mock aligned to the real impact)
  - [x] Switching backend needs only an env var
- **Done in:** e3c56e3
- **Notes:** BACKENDS DONE + review fixes (branch `nikhil/N-09-agent-invocation--backends`); the N-08 Boomi wiring is the only thing LEFT. Built: `backend/apps/intelligence/agents/` - `run_risk_analyst(case)` / `run_recovery_planner(case, risk_analysis)` behind `AGENT_BACKEND=mock|claude|boomi`, read on every call (switching = the env var). **Unset = `none` = no agent output**: `AgentAnalysisTrigger` then behaves like the N-10 stub (log + audit `analysis.request_stubbed`). **Run the demo with `AGENT_BACKEND=mock` + `OFFLINE_CORRELATION=1`** (docker-compose sets both by default; mock logs a loud startup warning). Input = `case.snapshot` + `case.impact` + event + flags (+ tenant constraints), whitelisted to exactly `agent_input.schema.json` (nulls and forbidden keys dropped) and VALIDATED before every call; a mismatch audits `analysis.input_invalid` and the agent is not called. `mock`: committed v1.3.0 reference answers re-aligned to the case (id, engine score/level, IMPACT/EVENT evidence + prose), chosen by (tenant, supplier, event type, duration, affected PO set) so only the recorded demo/TC-06-08 and TC-05 scenarios match; everything else (e.g. a 30 h SUP-1008 event) gets the minimal valid answer (`options: []` + reason) and ends CLOSED. `claude`: Anthropic SDK (`anthropic>=2.14,<3`), model `AGENT_CLAUDE_MODEL` (default `claude-sonnet-5-5`), system prompt = the v1.3.0 `agentstudio_task_instructions.txt`, `output_config` json_schema (refs inlined, unsupported keywords stripped; N-07 still enforces the full schema; prompt-only fallback if the API rejects it) + `effort` (`AGENT_CLAUDE_EFFORT`, medium), max_tokens 16000 (headroom for thinking), `ANTHROPIC_API_KEY` env only, per-call timeout `AGENT_CLAUDE_TIMEOUT` (60 s) capped by the run deadline, own bounded retry (`AGENT_CLAUDE_RETRIES`, 2) on timeout/connection/429/5xx; `max_tokens`/`refusal`/non-JSON output are stored as an invalid AgentRun with the reason. `boomi`: Agent Garden Execute API `POST {AGENTSTUDIO_EXECUTE_URL}/execute/api/v1/{BOOMI_ACCOUNT_ID}/session` with exactly `{message: <agent_input>, deployment_id}` (Structured mode) and Basic `BOOMI_TOKEN.<user>:<token>`; https only (localhost allowed); deployments `AGENTSTUDIO_RISK_ANALYST_DEPLOYMENT_ID` / `AGENTSTUDIO_RECOVERY_PLANNER_DEPLOYMENT_ID`; missing config = `AgentConfigError`; reviewer feedback is not forwarded. Running: after the U-06 commit `schedule_analysis` -> `runner.submit` starts a daemon thread with its own DB connection (the callback returns in ~0.04 s, tested < 1 s); `AGENT_RUN_SYNC=1` runs inline (tests / mock). `orchestrator.run_analysis_for_case` runs risk analyst -> `record_analysis(RISK_ANALYSIS)` -> planner -> `record_analysis(RECOVERY_PLAN, round)` as SYSTEM under one hard deadline `AGENT_TOTAL_TIMEOUT_SECONDS` (90) covering every call, retry and httpx timeout; audits `analysis.started/completed/agent_failed/timeout/input_invalid/agent_output_invalid/apply_failed/skipped/crashed`; a failure leaves the case ANALYZING and never raises; a stored valid risk analysis is reused on a re-run. **Recovery:** `python manage.py run_pending_analysis --older-than 300` re-runs cases in ANALYZING with no valid RECOVERY_PLANNER run for their round (N-10 also allows ANALYZING -> CLOSED manually). Timing (mock, test): simulate -> PENDING_APPROVAL 0.8 s (asserted < 5 s); TC-05 -> CLOSED. Tests: `backend/tests/test_agents.py` (52, no network). **Uday-file edits (tell Uday):** `backend/requirements.txt` (`anthropic>=2.14,<3`); `config/settings.py` (`WORKFLOW_ANALYSIS_TRIGGER` default = the real trigger, safe because AGENT_BACKEND unset = stub); `apps/integrations/risk_cases.py` (`schedule_analysis(case)` in `move_to_analyzing`, import + 1 line); `apps/integrations/services.py` (import + `correlate_offline(...)` when Boomi is not configured; no-op unless `OFFLINE_CORRELATION=1`); `docker-compose.yml` (backend env `AGENT_BACKEND` default mock + `OFFLINE_CORRELATION` + `AGENT_INSTRUCTIONS_DIR`/`AGENT_FIXTURE_DIR`, mount `./boomi/agents:/app/boomi/agents:ro`); `.env.example`. A backend-only image needs `boomi/agents` and `ai/schemas` (incl. `agent_input.schema.json`) copied in. **LEFT for N-08:** the Boomi process step that invokes the deployed agents inside Boomi and POSTs `/internal/risk-cases/{id}/analysis` (RISK_ANALYSIS then RECOVERY_PLAN, `round`); once Boomi posts analysis itself, unset `AGENT_BACKEND` (the trigger goes back to the stub) so both paths do not run. Not run live: `claude` and `boomi` against the real services (no key/credentials here), and the claude structured-output schema against the API (fallback in place). Skipped on purpose: re-asking the model once after an invalid output. closed; Boomi wiring continues under N-08.

### N-10: Workflow app - state machine + decisions
- **Status:** done
- **Sprint:** S3 (8-11 Dec) | **Est:** 2d | **Depends:** U-03, U-04, U-05
- **Branch:** `nikhil/N-10-state-machine`
- **Model hint:** opus / high design, sonnet / medium implement
- **Deliverables:** `backend/apps/workflow/services.py` `transition()` enforcing CONTRACTS section 7; `POST /recommendations/{id}/decision` with role check (`PROCUREMENT_MANAGER` only), creates Approval, triggers execution (U-10) only on APPROVE; every transition audited.
- **Acceptance:**
  - [x] Table-driven test covering every allowed and forbidden transition
  - [x] TC-06: reject -> no execution call, comments audited
  - [x] OPS_MANAGER / VIEWER cannot decide (403)
- **Done in:** ab07ae2
- **Notes:** Roop's R-05 and R-06 need this by 11 Dec. Design spec: `backend/apps/workflow/WORKFLOW_DESIGN.md`. Plan:
  | piece | runs as | model / effort | branch |
  |---|---|---|---|
  | design spec | nested session | opus / medium | `nikhil/N-10-state-machine--design` |
  | services + decision API + tests | nested session | sonnet / medium | `nikhil/N-10-state-machine--impl` |
  | review | subagent reviewer | opus / high | - |
  **Built (branch `nikhil/N-10-state-machine--impl`):** `apps/workflow/{states,exceptions,services,hooks,serializers,views,urls}.py` + `workflow_resume_pending` command. `transition()` (16-edge table, row lock, status + audit in one transaction, idempotent repeat, `analysis_round`/`recovered_at` handled by the edge), `record_decision()`, `start_execution/dispatch_execution/retry_execution/record_execution_result`, `close_case/reanalyze_case`, Execution/Analysis trigger interfaces with logging+audit stubs. 181 workflow tests, 96% coverage on `apps/workflow/`; whole backend 854 passed; `scripts/run_checks.py` all PASS. Concurrency tests (spec s5.5, Postgres only) NOT written.
  **Decisions:** Q1 yes: decision API needs a human PROCUREMENT_MANAGER JWT, API key = 403, so R-06 must call with the approving user's token. Q2: service functions only (no HTTP); PM and ADMIN may close, re-analysing a REJECTED case is PM only; endpoint proposal `POST /risk-cases/{id}/close` and `/reanalyze` is in the spec for the CONTRACTS freeze. Q3 yes: ANALYZING -> CLOSED is the 16th edge (manual, PM or ADMIN, reason required).
  **Edits in Uday's files (tell Uday):** (1) `apps/accounts/permissions.py`: `recommendations.decision` now `routed=True`. (2) `tests/test_role_matrix.py`: row added to `EXPECTED_ROUTED` and `ROUTES`, plus `EXTRA_OK = {"recommendations.decision": {404}}` (allowed role on an unknown id reaches the lookup). (3) `config/urls.py`: include `apps.workflow.urls` under `api/v1/`. (4) `apps/core/exceptions.py`: a dict `exc.details` becomes `error.details` (3 lines). (5) `config/settings.py`: `WORKFLOW_EXECUTION_TRIGGER`, `WORKFLOW_ANALYSIS_TRIGGER` (env, default stubs).
  **What others call:** R-05/R-06: `POST /api/v1/recommendations/{id}/decision` `{decision, comments}` with the user JWT (comments required for REJECT/REQUEST_CHANGES); 201 body has `execution_id`; retries get 409 `ALREADY_DECIDED` / `CASE_NOT_PENDING_APPROVAL` = already recorded; `error.details.reason` carries the code. U-10: implement `apps.workflow.hooks.ExecutionTrigger.trigger(ExecutionRequest)` and set `WORKFLOW_EXECUTION_TRIGGER`; the result endpoint calls `services.record_execution_result(execution, outcome="SUCCEEDED"|"FAILED", attempt=<ExecutionRequest.attempt>, error_class=, error=, response_status=, response_payload=, actor=request.user)`; U-11 retry endpoint calls `services.retry_execution(execution, actor=request.user)`; `start_execution` runs by itself via on_commit after an APPROVE. N-07: persist, then `transition(case, RECOMMENDATION_READY, actor=request.user, reason=...)` then PENDING_APPROVAL or CLOSED (spec s4.2); N-04: `transition(case, ANALYZING, actor="SYSTEM", reason=...)` in the same atomic as case creation; N-09: implement `AnalysisTrigger.request_analysis(AnalysisRequest)`, set `WORKFLOW_ANALYSIS_TRIGGER`. Never save RiskCase `status` directly.
  **Opus review fixes (2nd commit):** `attempt` is now REQUIRED on results: U-10 must echo `ExecutionRequest.attempt` back in `POST /internal/executions/{id}/result` (U-11 result schema), anything other than `retry_count + 1` gets 409 `STALE_EXECUTION_RESULT`. `record_decision` itself refuses non-PM (403). Same-state `transition()` still checks the actor. `dispatch_execution` skips unless case EXECUTING and execution RUNNING. After-commit steps log instead of raising (a pending execution is left for `workflow_resume_pending`). Uday-file edits changed: `apps/core/exceptions.py` now reads `exc.contract_details` (only workflow errors set it); `config/settings.py` rejects trigger paths outside `apps.` at startup; added `test_workflow_trigger_settings_must_be_inside_apps` to `tests/test_settings.py`. Postgres concurrency tests are in `tests/test_workflow_concurrency.py` (skipped on SQLite) and were NOT run: no Postgres/Docker daemon available locally.

### N-11: What-if simulator backend
- **Status:** done
- **Sprint:** S3 (11-14 Dec) | **Est:** 1.5d | **Depends:** N-04
- **Branch:** `nikhil/N-11-what-if`
- **Model hint:** sonnet / medium
- **Deliverables:** `POST /what-if` (supplier_id, duration_days, event_type) and `POST /risk-cases/{id}/what-if`; reuses impact engine on a fresh snapshot; returns affected POs, inventory gaps, exposure, best option estimate, assumptions; no DB writes except an audit row.
- **Acceptance:**
  - [x] "Supplier A out for 7 days" returns in < 3 s on seed data
  - [x] Response labels everything as estimate + lists assumptions (AC-03)
- **Done in:** 1df1767
- **Notes:** Built: `backend/apps/intelligence/{whatif,views,serializers,urls}.py`; `what-if` matrix row routed; settings `ERP_BASE_URL` (http://localhost:8081), `ERP_API_KEY`, `ERP_TIMEOUT_SECONDS` (2.0 per call), `ERP_TOTAL_TIMEOUT_SECONDS` (2.5 for all calls, then 504); `httpx` in requirements. Roles: ADMIN, PROCUREMENT_MANAGER, OPS_MANAGER; VIEWER and API keys 403. Tenant from JWT, ERP called with `X-Tenant-ID`; a foreign or unknown supplier/case = 404 (a foreign supplier also writes `security.cross_tenant_denied`); snapshot rows with a missing/other tenant_id, bad ERP data (SnapshotError) and ERP 5xx = 502 `DOWNSTREAM_ERROR`; timeout = 504 `DOWNSTREAM_TIMEOUT`. One `what_if.run` audit row per successful call, no other writes. **R-07 shapes.** `POST /api/v1/what-if` body `{supplier_id:'SUP-1008', duration_days: 1..90 int, event_type: FACTORY_OUTAGE|SHIPMENT_DELAY|QUALITY_HOLD|CAPACITY_REDUCTION|LOGISTICS_DISRUPTION, start?: ISO datetime (default now)}`; `POST /api/v1/risk-cases/{id}/what-if` body `{duration_days?, start?}` (start defaults to the case event time, duration to the event's; duration required if the event has none). 200 response: `estimate:true`, `disclaimer`, `labels{...:'ESTIMATE'}`, `scenario{supplier_id,supplier_name,event_type,severity,duration_days,duration_hours,start,end,risk_case_id|null,source:'REQUEST'|'RISK_CASE'}`, `affected_pos[]` (po_id,item_id,line_nos,due_date,affected_qty,estimated_delay_days,exposure_amount{amount,currency},inventory_coverage_days,shortage), `inventory{gaps[],items[],coverage[]}`, `exposure`, `estimated_delay_days`, `shortage`, `risk{score,level,components}`, `best_option_estimate{is_estimate,rule,items[{item_id,affected_qty,status:RECOMMENDED|COVERED_BY_STOCK|NO_OPTION,recommended{option_type:ALTERNATE_SUPPLIER|INVENTORY_TRANSFER,...}|null,note,data_gap}],uncovered_item_ids,total_estimated_cost_delta,cost_delta_complete,max_lead_time_days}|null`, `assumptions[]`, `data_gaps[]`. Demo for the UI: `start: 2026-12-02T10:15:00Z`, 7 days -> PO-1001 + PO-1002, INR 491,400.00, score 83 HIGH, ~0.55 s. Without `start` the window begins now, so against the seed a short outage may touch no PO (stated in `data_gaps`). Typed scenarios derive severity from duration (<=3 d MEDIUM, <=14 d HIGH, else CRITICAL); case-based ones copy the case severity. Alternate capacity (units/week) is compared with the whole affected qty like N-04 (stated in assumptions). CONTRACTS gaps: no what-if request/response shape in s4 (this Notes is the spec), VIEWER excluded per matrix while s2 only names OPS_MANAGER, `ERP_*` env names new. Known small follow-up: bound `start` to ±5 years.

### N-12: Data Hub supplier golden record (OPTIONAL)
- **Status:** todo
- **Sprint:** S4 (15-20 Dec) | **Est:** 1.5d | **Depends:** U-01 (only if Data Hub enabled)
- **Branch:** `nikhil/N-12-data-hub`
- **Model hint:** sonnet / medium
- **Deliverables:** supplier model in Data Hub, match rule on name + tax id, the 3 seeded duplicates resolved; integration processes use the golden ID.
- **Acceptance:**
  - [ ] Duplicate suppliers in seed collapse to one golden record
  - [ ] If Data Hub not enabled: mark `done` with Notes "skipped - not licensed"
- **Done in:** -
- **Notes:** -

### N-13: AI governance + approval tests
- **Status:** done
- **Sprint:** S5 (21-24 Dec) | **Est:** 1.5d | **Depends:** N-07, N-10
- **Branch:** `nikhil/N-13-ai-tests`
- **Model hint:** sonnet / medium write, haiku / low run
- **Deliverables:** tests for TC-04, TC-05, TC-06, hallucination/guardrail suite, unauthorized approval attempts; results in `docs/TEST_REPORT.md`.
- **Acceptance:**
  - [x] All listed TCs pass and are in the report
  - [x] AC-03 evidence: JSON or screenshot showing facts vs estimates vs missing data
- **Done in:** 2cfa029
- **Notes:** `backend/tests/governance/` (54 pass, 1 Postgres-only skip, 0 xfail) drives the real HTTP API: TC-04/05/06, 14-row recovery-plan + 6-row risk-analysis guardrail tables on the saved v1.3.0 runs, unauthorized/stale/double approval, AC-03 evidence `docs/evidence/AC-03_demo.json`, AC-07 trail; report `docs/TEST_REPORT.md`. Also fixed WORKFLOW_DESIGN s4.1 (RECEIVED->ANALYZING is in U-06 wrapper). FINDINGS (both FIXED in N-07 f01-f02): F-01 capacity figures in recovery-option free text are not fact-checked; F-02 alternate supplier for a PO with shortage=false is not flagged (TC-04b). Fixed: `CAPACITY_INVENTED` now also scans option free text; new reason `NO_SHORTAGE_FOR_ITEM`; xfails removed.

### N-14: End-to-end integration tests
- **Status:** todo
- **Sprint:** S5 (22-26 Dec) | **Est:** 1.5d | **Depends:** U-10, U-11, N-10
- **Branch:** `nikhil/N-14-e2e-tests`
- **Model hint:** sonnet / medium to write, haiku / low to run and report
- **Deliverables:** `tests/e2e/` scripts that fire each scenario in `data/scenarios/` and assert outcomes; results table in `docs/TEST_REPORT.md`.
- **Acceptance:**
  - [ ] TC-01, 02, 03, 07, 08, 09 automated and passing
  - [ ] Event-to-risk latency measured and recorded (target < 10 s)
- **Done in:** -
- **Notes:** -

### N-19: Real backend by default; MSW only for tests and opt-in demo
- **Status:** review
- **Branch:** `nikhil/N-19-real-api-default`
- **Deliverables:** `parseApiMock` returns true only for `VITE_API_MOCK=true` (unset in dev no longer starts MSW); `SimulateDisruption` no longer imports `@/mocks/scenarios` (scenario choices moved to `features/risk/inbox/scenarios.ts`, the mock builds on them); env example, frontend README, mocks README and demo script updated.
- **Acceptance:**
  - [x] Unset `VITE_API_MOCK` = real API in dev and prod; vite dev proxy defaults to `http://localhost:8000`
  - [x] No production code outside `src/mocks` imports `@/mocks` except the dynamic import in `main.tsx`
  - [x] Vitest still on MSW; lint, typecheck, tests, build green
- **Done in:** -
- **Notes:** The demo banner and demo hint key off `VITE_DEMO_BANNER` / `VITE_DEMO_HINT`, not the mock flag, so they needed no change.

### N-18: Last three MSW-only routes (risk score, reconciliation, PATCH /me)
- **Status:** review
- **Branch:** `nikhil/N-18-last-mocks`
- **Deliverables:** real endpoints for the routes the browser check found only in MSW: `GET /suppliers/{id}/risk-score` and `/risk-score/history` (`apps/intelligence/risk_score.py`, computed on read from risk cases, shipments, POs and the supplier), `GET /executions/reconciliation` and `POST /executions/reconciliation/run` (new app `apps/reconciliation`: `ReconciliationRun`, `DriftItem`, reads the ERP only through `erp.py`), `PATCH /me` (accounts migration 0005: `phone`, `job_title`, `notification_prefs`).
- **Acceptance:**
  - [x] Response shapes match the MSW mocks and the zod / TS types exactly
  - [x] Risk score and history are tenant-scoped (404 for foreign or unknown supplier), deterministic, no LLM
  - [x] Reconciliation reads through the ERP adapter, ADMIN + PROCUREMENT_MANAGER only, run audited (`reconciliation.run`), 409 while a run is in flight
  - [x] `PATCH /me` changes only name, email, phone, job title, notifications; role / tenant / username are a 400; audited (`user.profile_updated`)
  - [x] Tests (`test_n18_*.py`, role matrix rows `me.update`, `executions.reconciliation.read/run`); ruff clean; suite green on SQLite and Postgres
- **Done in:** -
- **Notes:** Risk inputs with no data source are reported missing, not invented: `port_dependency_pct`, `defect_ppm`, and (without a risk-case snapshot carrying alternates) the single-source inputs. Weights come from `Tenant.settings.risk_score` when valid (the settings API does not accept that key yet), else 30/20/20/15/15. History = weekly re-computation as of each date (12 weeks), nothing stored. Drift kinds: MISSING (PO or split PO absent), PARTIAL (some approved fields match), CHANGED_AFTER_WRITE (all differ); INVENTORY_TRANSFER cannot be checked via PO reads and is skipped. Before the first run GET returns a zeroed COMPLETED placeholder run. `manage.py run_reconciliation` makes SCHEDULED runs (no scheduler wired). Appearance (theme) stays client-side, not part of `PATCH /me`.

### N-17: Supplier Lifecycle backend + agent (S-06 g)
- **Status:** review
- **Sprint:** post-S5 | **Est:** 1.5d | **Depends:** N-16 spec (API_CONTRACT_CHANGES s13 + J), U-04
- **Branch:** `nikhil/N-17-lifecycle`
- **Model hint:** sonnet / medium
- **Deliverables:** `backend/apps/lifecycle` (models, migrations, seed, `/api/v1/lifecycle/*`, Supplier Lifecycle agent), BRD scope update, tests.
- **Acceptance:**
  - [x] Every `frontend/src/mocks/handlers/lifecycle.ts` route has a real endpoint with the same shape
  - [x] Stage move needs a second approver and valid documents; refusals change nothing; every write audited
  - [x] Scorecard derived from real POs, shipments and risk cases
  - [x] Lifecycle agent suggests next stage / flags gaps offline, never moves a stage
  - [x] Backend tests and ruff green
- **Done in:** -
- **Notes:** New keys `lifecycle.read` / `lifecycle.write` / `lifecycle.checklist` in `ROLE_MATRIX` (writes: ADMIN, PROCUREMENT_MANAGER). Demo data: `manage.py seed_lifecycle` after `load_seed` (stages mirror the MSW mock). `LIFECYCLE_TODAY` pins "today". Test sweeps in `tests/test_models_tenancy.py` skip the `lifecycle` app (it tests its own guards). Extra endpoint `GET /lifecycle/suppliers/{id}/agent-suggestion`. Cost variance is 0.0 (no price history in the ERP read model).

### N-16: AI governance backend (S-06 c/d/e: agent registry, usage and cost, budget stop)
- **Status:** review
- **Sprint:** S5 | **Est:** 2d | **Depends:** N-09, N-07
- **Branch:** `nikhil/N-16-ai-governance`
- **Model hint:** sonnet / medium
- **Deliverables:** real endpoints replacing the MSW mocks `mocks/handlers/aiUsage.ts` and `GET /agents`: `GET /agents`, `GET /admin/ai-usage`, `GET`/`PUT /admin/ai-limits`, `GET /admin/ai-capabilities`, `POST /admin/ai-capabilities/{key}/pause` and `/resume`, `GET /admin/billing`. Tokens, cost, latency and model on `AgentRun` (core migration 0004), recorded by the mock, claude and boomi backends (the `none` stub records 0). `AiCapabilityState` and `AiLimits` per tenant (intelligence migration 0001). Budget check before every agent call in the orchestrator: a reached hard-stop limit sets the capability to `blocked`, the analysis is skipped (audit `analysis.refused`, case stays ANALYZING) until an ADMIN approves with `/resume` (audit `ai.capability.approved`; that limit is exempt to the end of its day or month; refused cases restart after commit).
- **Acceptance:**
  - [x] S-06 c: agent registry status ACTIVE / PAUSED / BLOCKED from capability state
  - [x] S-06 d: token and cost fields on `AgentRun`, totals per day, capability and tenant
  - [x] S-06 e: budget limit blocks the agent until an admin approves; refusal audited
  - [x] ADMIN only for `/admin/ai-*` and `/admin/billing` (the page is ADMIN only); `/agents` readable by every role; tenant from the credential; tests in `backend/tests/test_ai_governance.py` and the role matrix
- **Done in:** -
- **Notes:** Covers Uday's share of S-06 d/e at Nikhil's request. Billing is an estimate derived from usage (plan from `Tenant.settings.billing` or the Growth default, `invoices: []`, no payments, FR-20 is 2027). Cost uses INR rates per 1,000 tokens (settings `AI_RATE_INR_PER_1K_IN` / `_OUT`, default 0.9 / 3.6); the mock backend records a 4-characters-per-token estimate, Boomi uses the reply's `usage` when present, else the same estimate. Only the Risk Analyst and Recovery Planner are metered; What-if Simulator and Evidence Check are listed (state, limits) but run no agent yet. A failed budget check is logged and does not stop the analysis. Not done: `RiskCase.analysis_refused_capability` and the 409 on the N-08 analysis callback for a non-active capability (HLD 3.4 steps 3 and 6).

### N-15: ERP retry route, erp-status and single ERP adapter
- **Status:** review
- **Branch:** `nikhil/N-15-erp-retry-whatif`
- **Deliverables:** `POST /api/v1/executions/{id}/retry` (PROCUREMENT_MANAGER; 409 unless FAILED and retryable; same Execution id = same ERP `Idempotency-Key`); `GET /api/v1/integrations/erp-status` (`erp.status.read`, ADMIN, frontend `ErpStatus` shape); S-06 item b: all ERP access now in `backend/apps/integrations/erp.py` (`fetch_snapshot`, `erp_health`), `whatif.py` has no httpx and re-exports the adapter names.
- **Acceptance:**
  - [x] Frontend works with `VITE_API_MOCK=false` for both routes (shapes match the mocks and zod types)
  - [x] what-if and erp-status share one adapter (a Boomi switch is a change in `erp.py` only)
  - [x] Tests: `backend/tests/test_n15_retry_erp_status.py`, role matrix extended; full backend suite green, ruff clean
- **Notes:** Scope taken over at Nikhil's request: the retry route was U-11 (Uday) and erp-status was U-14 / R-21 scope. erp-status is ADMIN-only to match the frontend route guard and `integrations.status`; it reports `down` with HTTP 200 when the ERP is unreachable (never 5xx, never leaks key/URL). `executions.retry` matrix row is now routed.
