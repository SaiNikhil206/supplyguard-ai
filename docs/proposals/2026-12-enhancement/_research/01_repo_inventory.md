# 01 Repo inventory (origin/collaboration 325a7f3, 2026-12-01)

Paths are relative to the repo root. BE = `backend/apps`, FE = `frontend/src`. "MSW-only" = frontend calls it, Django has no route.
Note: the checked-out snapshot has no `deploy/`, `docs/INSTALL.md`, `tests/e2e/`, `boomi/processes/correlation/` (all not found).

## 1. Capability inventory

| Capability | Key files (symbol) | Status | Tests | Notes |
|---|---|---|---|---|
| Event intake | BE/integrations/views.py `EventIntakeView` (POST /events/disruptions); services.py; serializers.py; boomi.py `BoomiClient` | real | backend/tests/test_event_intake.py, test_intake_hardening.py, test_boomi_client.py, test_boomi_budget_and_logging.py | API-key or ADMIN; event_id dedupe; publish to Boomi stored/skipped when `BOOMI_BASE_URL` empty |
| Correlation / impact engine | BE/intelligence/impact.py `compute_impact`, `select_affected_lines`, `inventory_coverage`; IMPACT_DESIGN.md | real (Python). Boomi correlation process: missing | BE/intelligence/tests/test_impact.py | N-08 `todo`; `boomi/processes/correlation/` not found. Django builds the case via `integrations/risk_cases.py create_risk_case_from_snapshot` |
| Risk scoring | impact.py `score_components`, `risk_score`, `severity_band`, `thresholds_from_tenant` | real | test_impact.py | Deterministic 0-100; tenant thresholds in `Tenant.settings` |
| AI risk analyst | BE/intelligence/agents/{orchestrator,runner,claude,boomi,mock,offline,prompts,config}.py; boomi/agents/risk_analyst/ (agent.json, instructions.md, tools.json) | real in Agentstudio (live runs v1.3.0); Django default backend is mock/offline | ai/tests/test_risk_analyst_eval.py; BE/intelligence/tests/test_analysis_persist.py; backend/tests/test_agents.py | `AGENT_BACKEND` selects mock/claude/boomi client. Boomi-native invocation (N-08) not built |
| Recovery planner | boomi/agents/recovery_planner/; same agents/ package | real in Agentstudio; known fail `assumptions_qualitative` (SUP-2002) | ai/tests/test_recovery_plan_eval.py | See boomi/TEST_LOG.md |
| Output validator | BE/intelligence/validation.py `validate_schema`, `validate_agent_output`, `fact_check_recovery_plan`, `_fact_check_risk_analysis`; ai/schema_registry.py; ai/schemas/ | real | BE/intelligence/tests/test_validation.py; backend/tests/governance/test_guardrails.py | F-01/F-02 fixed (TEST_REPORT) |
| Workflow state machine | BE/workflow/states.py (`Edge`, `is_allowed`, `Trigger`); services.py `transition` (L133), `close_case`, `reanalyze_case`; WORKFLOW_DESIGN.md | real | backend/tests/test_workflow_transitions.py, test_workflow_concurrency.py (Postgres), test_models_workflow_guards.py | Status change only via `transition()` |
| Approvals | BE/workflow/views.py `RecommendationDecisionView` (L15); services.py `record_decision` (L248); core/models/cases.py `Approval` | real | test_workflow_decision_api.py; governance/test_unauthorized_approval.py, test_tc04_tc05_tc06.py | PROCUREMENT_MANAGER only; immutable Approval |
| ERP execution | workflow/services.py `start_execution`, `dispatch_execution` (L377), `record_execution_result` (L440); workflow/hooks.py `StubExecutionTrigger`; integrations/executions.py `apply_execution_result`; mock-erp PATCH /erp/purchase-orders/{id} | mock-only. Default trigger is a stub (case stays EXECUTING until a result is POSTed). U-10 Boomi execution process `todo` | test_workflow_execution.py, test_execution_callback.py, mock-erp/tests/test_api.py | `WORKFLOW_EXECUTION_TRIGGER` setting (config/settings.py L209); Idempotency-Key = Execution id |
| Retry / dead-letter | services.py `retry_execution` (L411); permissions.py key `executions.retry` `routed=False` | retry: service only, no route. Dead-letter: missing (no code; grep finds none) | test_workflow_execution.py (service) | U-11 `todo`. FE calls POST /executions/{id}/retry (MSW-only) |
| What-if | BE/intelligence/whatif.py `run_what_if` (L320); views.py `WhatIfView`, `CaseWhatIfView`; FE api/whatif.ts; features/whatif/ | real | BE/intelligence/tests/test_whatif_api.py | whatif.py ~L78 calls ERP directly (S-06 b flags it) |
| Dashboard | BE/portal/views.py `DashboardSummaryView` (L211); FE pages/ExecutiveOverview.tsx, features/overview/ | real | BE/portal/tests/test_portal_api.py; FE features/overview/*.test.tsx, lib/overviewStats.test.ts | |
| Supplier list/detail | portal `SupplierViewSet` (L86); FE pages/SupplierIntelligence.tsx, SupplierDetail.tsx, features/suppliers/ | real | test_portal_api.py; FE SupplierIntelligence.test.tsx, features/suppliers/*/ tests | |
| Risk command center | portal `RiskCaseViewSet` list (L158); FE pages/RiskCommandCenter.tsx, features/risk/inbox | real | test_portal_api.py; FE features/risk/inbox tests | |
| Case detail timeline | portal `RiskCaseViewSet.retrieve` (L195); FE pages/RiskCaseDetail.tsx, features/risk/detail, risk/analysis | real | FE features/risk/detail, analysis tests | |
| Recommendations | FE pages/AiRecommendations.tsx, features/recommendations/; data from risk-case detail | real (read) | FE features/recommendations/__tests__ | |
| Approval center | FE pages/ApprovalCenter.tsx, features/approvals/, api/approvals.ts | real for decision; retry MSW-only | FE features/approvals/__tests__, api/__tests__/approvals.test.ts | Flow UI in `boomi/flow/` is spec-only |
| Integration center | FE pages/IntegrationCenter.tsx, features/admin/integrations, api/admin/integrations.ts; BE `IntegrationStatusView` (L158) | real | FE IntegrationCenter.test.tsx; backend/tests/test_demo_and_status.py | ADMIN only |
| Audit center | FE pages/AuditCenter.tsx; BE/audit (`AuditEventList`, service.py `record`, middleware) | real | FE AuditCenter.test.tsx; backend/tests/test_audit_*.py; governance/test_ac07_audit.py | ADMIN + PROCUREMENT_MANAGER read (matrix comment: suggestion, not approved) |
| Tenant settings / users | BE/accounts/views.py `SettingsView`, `UserListCreateView`; tenants/settings_schema.py; FE pages/TenantSettings.tsx, features/admin/settings | real | backend/tests/test_settings_users_api.py, test_tenant_settings_schema.py; FE features/admin/settings tests | |
| Profile | FE features/profile/ProfilePage.tsx; BE `MeView` GET only | FE real, `PATCH /me` MSW-only | FE profile.test.tsx | U-13 proposed |
| Lifecycle | FE features/lifecycle/, mocks/handlers/lifecycle.ts | mock-only (no BE model/route) | FE features/lifecycle/__tests__ | N-16 proposed |
| AI usage / billing / limits / capability state | FE features/admin/ai-usage/, mocks/handlers/aiUsage.ts, api/agents.ts | mock-only (no BE) | FE ai-usage/__tests__ (2 files), api/__tests__/agents.test.tsx | N-15 / R-21 proposed. `AgentRun` has no token/cost fields on collaboration |
| ERP status | FE features/erp/, layout/ErpStatusPill.tsx, mocks/handlers/erpStatus.ts | mock-only | FE features/erp/__tests__ | R-21 / U-14 proposed |
| Demo simulate | BE `SimulateDisruptionView` (L107), scenarios in data/scenarios; FE api `simulateDisruption` | real | backend/tests/test_demo_and_status.py; FE api/__tests__/simulate.test.ts | ADMIN only |
| Auth / JWT / RBAC / tenancy | BE/accounts/{views,authentication,permissions (`ROLE_MATRIX`),apikeys,principals,throttles}.py; core/tenancy.py `TenantScopedMixin`; FE auth/ | real | backend/tests/test_auth.py, test_role_matrix.py, test_tenancy_mixin.py, test_openapi_tenancy.py, test_security_hardening.py, test_api_keys.py, models_tenancy; FE auth/__tests__ | Roles ADMIN, PROCUREMENT_MANAGER, OPS_MANAGER, VIEWER, SYSTEM |
| Mock ERP | mock-erp/app/main.py (FastAPI, GET suppliers/POs/inventory/alternates/shipments, PATCH PO, `_chaos/_reset/_requests` test endpoints), store.py | real (mock) | mock-erp/tests/test_api.py | |
| Boomi Integration | boomi/processes/SG_Get_{Supplier,Open_POs_By_Supplier,Inventory,Alternate_Suppliers}.md + profiles/samples | built and tested on local runtime (TEST_LOG 2026-11-30), but specs/exports are in repo; `export/` not found | boomi/TEST_LOG.md (manual) | U-07 review |
| Boomi Event Streams | boomi/processes/event_streams/ (README, SG_Disruption_Direct.md, profiles) | built per task notes (U-08 review); subscriber placeholder for N-08; failure path not run | TEST_LOG (manual) | |
| Boomi API Mgmt | boomi/api/README.md, supplyguard-boomi-api.yaml | built (verified 2026-11-30, U-09 review) | manual | |
| Boomi Flow | boomi/flow/{approval-flow-spec,test-plan}.md, values.example.json | spec-only (R-06 done, no Boomi build evidence) | none | |
| Boomi Agentstudio | boomi/agents/* + eval/runs | real | ai/tests eval graders | |
| Boomi execution/retry processes (U-10/U-11), correlation (N-08), Data Hub (N-12) | none | missing | none | all `todo` |
| CI | .github/workflows/ci.yml (backend ruff+pytest, frontend lint/typecheck/test/build, python-suites matrix, `ci-ok`); scripts/run_checks.py | real | n/a | |
| Deployment | docker-compose.yml (db postgres:16, backend); frontend/vercel.json | partial (U-12 `todo`; `deploy/` and INSTALL.md not found) | none | R-19 Vercel done |
| E2E | tests/e2e | missing (N-14 `todo`) | none | |

## 2. API inventory

Django routes (`backend/config/urls.py`; all under `/api/v1/` except the first four):
| Route | View | Roles (ROLE_MATRIX) |
|---|---|---|
| /admin/, /api/health, /api/schema/, /api/docs/ | admin, `core.views.health`, drf-spectacular | public |
| POST auth/token, POST auth/refresh | accounts `TokenObtainView`, `TokenRefreshView` | public |
| GET me | `MeView` | all user roles |
| GET, PATCH settings | `SettingsView` | ADMIN |
| GET, POST users | `UserListCreateView` | ADMIN |
| GET audit | `AuditEventList` | ADMIN, PROCUREMENT_MANAGER |
| POST events/disruptions | `EventIntakeView` | SYSTEM, ADMIN |
| POST demo/simulate-disruption | `SimulateDisruptionView` | ADMIN |
| GET integrations/status | `IntegrationStatusView` | ADMIN |
| POST internal/risk-cases | `RiskCaseCallbackView` | SYSTEM |
| POST internal/executions/{id}/result | `ExecutionResultView` | SYSTEM |
| POST internal/risk-cases/{id}/analysis | `AnalysisView` | SYSTEM |
| POST what-if; POST risk-cases/{id}/what-if | `WhatIfView`, `CaseWhatIfView` | ADMIN, PM, OPS |
| GET dashboard/summary | `DashboardSummaryView` | all user roles |
| GET suppliers, suppliers/{pk}; GET risk-cases, risk-cases/{pk} | portal viewsets (SimpleRouter, no trailing slash) | all user roles |
| POST recommendations/{pk}/decision | workflow `RecommendationDecisionView` | PROCUREMENT_MANAGER |
`apps/core/urls.py` is empty.

Frontend API calls (FE/api/*.ts, features/*/api.ts, mocks/handlers.ts): `/auth/token`, `/auth/refresh`, `/me` (GET, PATCH), `/suppliers`, `/suppliers/{id}`, `/dashboard/summary`, `/risk-cases`, `/risk-cases/{id}`, `/demo/simulate-disruption`, `/what-if`, `/recommendations/{id}/decision`, `/audit`, `/integrations/status`, `/settings` (GET, PATCH), `/users` (GET, POST), plus the MSW-only set below. Note: no frontend call to `/risk-cases/{id}/what-if` found.

MSW-only (no Django route): `PATCH /me`, `GET /agents` (kept, unused since R-14), `POST /executions/{id}/retry`, `GET/PUT /admin/ai-limits`, `GET /admin/ai-usage`, `GET /admin/billing`, `GET /admin/ai-capabilities`, `POST /admin/ai-capabilities/{key}/pause|resume`, `GET /integrations/erp-status`, `GET /lifecycle/suppliers`, `GET /lifecycle/documents`, `GET /lifecycle/scorecards/{supplierId}`, `GET/POST /lifecycle/offboardings`, `PATCH /lifecycle/offboardings/{id}/checklist`. Mock switch: `VITE_API_MOCK` (FE/config.ts, defaults to dev mode). Mock handlers: FE/mocks/handlers.ts, handlers/{aiUsage,erpStatus,lifecycle,profile}.ts, admin/*.ts.

## 3. Data model inventory (collaboration)

- tenants/models.py `Tenant`: id (TEN-*), name, status, currency, locations JSON, settings JSON (risk thresholds), created_at.
- accounts/models.py `User` (AbstractUser + tenant FK, role, name), `ApiKey` (tenant, label, prefix, key_hash, is_active, last_used_at).
- audit/models.py `AuditEvent` (tenant, timestamp, actor, action, entity_type, entity_id, correlation_id, data); append-only queryset.
- core/models/base.py `TenantOwned` (tenant FK, created_at). sequences.py `IdSequence` (prefix, last_value).
- core/models/catalog.py: `Supplier` (erp_id, name, risk_level, on_time_delivery_pct, quality_score, capacity_per_week null), `PurchaseOrder`, `PurchaseOrderLine`, `Inventory` (on_hand, reserved, safety_stock, daily_demand), `Shipment`.
- core/models/events.py `DisruptionEvent` (event_id unique per tenant, supplier, event_type, severity, event_time, correlation_id, publish_status, needs_data_correction).
- core/models/cases.py: `RiskCase` (id, event 1:1, status, risk_level, risk_score, exposure_amount, analysis_round, snapshot/impact/analysis JSON, no_viable_option_reason, correlation_id), `AgentRun` (agent, round, raw, valid, validation_errors; append-only), `AffectedPO`, `Recommendation` (rank, option_type, proposed_action, evidence, status, unsupported), `Approval` (immutable; decision, decided_by), `Execution` (1:1 approval, status, retry_count, error_class, request/response payloads).

R-22 deltas (CONTRACTS section 10, branch origin/roop/R-22-contracts-draft, DRAFT 0.5, pending Nikhil + Uday sign-off), additive: `AgentRun` + tokens_in/tokens_out/cost/latency_ms; `AiUsageDaily`; `AiCapabilityState` (unique tenant+capability; ACTIVE/PAUSED/BLOCKED, blocked_reason, exempt_limit/until); `AiLimits` (tenant 1:1, defaults/overrides JSON); `RiskCase.analysis_refused_capability`; `Tenant.settings.billing` (plan_name, monthly_fee, included_credits, rate_per_credit; rejected by PATCH /settings); `Tenant.erp_type`, `erp_display_name`; `ErpConnectionState` (health, last_sync_at, last_error, latency_ms); `User` phone/job_title/notifications + case-insensitive unique email per tenant; lifecycle models (stage history, documents `DOC-`, offboardings `OFB-`; `INV-` prefix). New CONTRACTS sections 11-16 (shared rules, AI governance, lifecycle, ERP status, profile, decisions/open questions). Section 16 lists 12 decisions and a frontend change list (money objects instead of `*_inr`, 4 capability cards become 2, upper-case enums). Also additive `agent`/`usage` on `POST /internal/risk-cases/{id}/analysis` and `agents_allowed` in the `POST /internal/risk-cases` response (N-08 must honour).
Proposal split (`tasks/proposals/S-06-split.md`, 195 lines): N-15 AI governance, N-16 lifecycle (Nikhil); U-13 PATCH /me, retry route + rate limit in U-11, U-14 ERP adapter (Uday); R-21 billing + erp-status read APIs (Roop); R-22 CONTRACTS; proposes S-06 driver Uday to Nikhil.

## 4. Existing docs map

| Doc (words) | Covers | Revise, not replace |
|---|---|---|
| docs/BRD_HLD_LLD.md (4166) | BRD scope, roles, FRs, AI governance, HLD, LLD entities/APIs/state model (s16), tests, open decisions | s4.1/4.2 scope (lifecycle, AI billing per N-16 note), s16.1 entities, s16.2 APIs, s17 |
| docs/CONTRACTS.md (3283; 16 sections on R-22 branch) | conventions, roles, event, REST API, mock ERP, AI schemas, state machine, fallbacks, changelog, entities | s2 role keys, s4 table, s10 deltas; new 11-16 pending |
| docs/PROJECT_PLAN.md (928) | work split, sprints, critical path, DoD, risks | s2/s3 for S-06 split |
| docs/PRODUCT_STRATEGY.md (552) | target, Boomi services, screens, demo, do-not-build | screens + Boomi roles |
| docs/DEMO_SCRIPT.md (2515) | 8-scene demo, setup, coverage tables | scenes 5-6 (Flow, ERP) depend on U-10 |
| docs/DESIGN_DIRECTION.md (573) | v3 tokens, shell, visual language, UX rules | tokens (R-20 changes palette) |
| docs/TEST_REPORT.md (1061) | N-13 governance matrix, AC-03/AC-07 | full-run counts |
| docs/BOOMI_ENV.md (2827) | account, environments, services, fallbacks, credentials, constraints | s5/s8 |
| boomi/marketplace/* (ARCHITECTURE, COMPONENTS, INSTALL_GUIDE, LISTING, DRY_RUN_CHECKLIST) | accelerator package | alignment with built components |
| Others: AI_WORKFLOW.md, GIT_WORKFLOW.md, docs/demo/{DECK_OUTLINE,QA_PREP,VIDEO_SHOT_LIST}.md, docs/evidence/AC-03_demo.json, docs/source/*.docx | process and demo support | not found: docs/INSTALL.md |

## 5. Test inventory

- Backend: 47 `test_*.py` files (35 in backend/tests, 5 in backend/tests/governance, 6 in apps/intelligence/tests, 1 in apps/portal/tests; plus conftest/helpers), 1060 `def test_` across backend+ai+mock-erp; pytest. ai/tests 3 files; mock-erp/tests 1 file; data/tests 1 file. tests/e2e not found.
- Frontend: 39 Vitest files, about 285 `it(`/`test(` cases (grep count). Playwright/e2e dir not found.
- TEST_REPORT highlights: governance suite 55 tests (54 pass, 1 skipped Postgres-only); full backend run 1244 passed, 6 skipped, 0 xfail; `run_checks.py` ai, data, mock-erp, backend, frontend all PASS. F-01/F-02 fixed. Known gaps: no live Agentstudio/Boomi in tests (saved runs); TC-01/02/03/07/08/09 belong to N-14 (not built). Report predates the 1 Dec frontend count (237 Vitest per PROGRESS R-13 note).
- Manual only: boomi/TEST_LOG.md (agent eval PASS mostly; Recovery Planner DEMO and RP-ADV-04 fail one check; U-07 four processes PASS on 2026-11-30).

## 6. Automation and safeguards (conflicts for a review-only session)

| Item | Trigger | Effect |
|---|---|---|
| `.claude/settings.json` SessionStart hook 1 | session startup or resume | `python scripts/gitflow.py local-sync --quiet`: updates `collaboration`, pulls and merges collaboration into the task branch (skipped when uncommitted changes). Changes refs and worktree: avoid in the review snapshot (use a detached checkout) |
| SessionStart hook 2 | same | `python scripts/progress.py --brief` (read-only) |
| PreToolUse `advisor_guard.py` | Write/Edit/NotebookEdit in main session | blocks edits under backend/ frontend/ mock-erp/ ai/ data/ boomi/ tests/ scripts/ deploy/ unless agent_id set, branch contains `--`, or `SG_ALLOW_ADVISOR_EDITS=1`. `.md` anywhere is allowed. |
| settings permissions | Bash | allow: progress.py, git status/log/diff/fetch/branch. deny: force push main/collaboration, `git push origin main`, reading `.env` |
| settings model | n/a | model opus, effort medium |
| `.github/workflows/auto-merge.yml` | push to `roop/**`, `nikhil/**`, `uday/**` (or dispatch) | if the task is `review` or `done`, merges clean + `run_checks` pass: merges into `collaboration`, deletes `done` branches, syncs open task branches. Pushing a review branch can land code |
| `branch-sync.yml` | push to `collaboration` (or dispatch) | merges collaboration into every open task branch |
| `progress.yml` | push to collaboration/main touching `tasks/**` or `scripts/progress.py` | regenerates and commits `PROGRESS.md` |
| `ci.yml` | PR to collaboration/main; push to those and task branches; nightly 02:00 cron; dispatch | backend, frontend, python-suites, `ci-ok` |
| `.claude/commands/` | slash | `/done`, `/handoff`, `/merge-prs`, `/sync`, `/resume`, `/status`: write, commit, push or merge. Do not run in a review session |
| `.claude/agents/` | Agent tool | implementer, boomi-builder, docs-writer, investigator, reviewer(-lite), test-runner |
| CLAUDE.md protocol | session start/end | requires `/handoff` (commits and pushes) and nested sessions; conflicts with review-only |

Pending branches: R-16 and R-18 branches (and `--page`/`--ui`) show no diff against collaboration (already merged; tasks `review`). R-20 (calm palette + keyboard a11y): 52 files, adds a11y.test.tsx, contrast.test.ts, not merged. R-22 (4 files: CONTRACTS +467, ROOP.md, SHARED.md, proposals/S-06-split.md). R-22--contracts: also adds 103 lines to tasks/NIKHIL.md and 48 to tasks/UDAY.md (N-15/N-16/U-13/U-14 blocks) that the S-06 doc says Roop must not write (unapproved).
