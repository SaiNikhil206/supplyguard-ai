# SupplyGuard AI - Existing vs Proposed Gap Analysis

Status: PROPOSED - review only, not approved
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f
Date: 2026-12-03
Updated 2026-12-04 for BRD V2 (ERP execution corrected to stubbed; adds FR-21, FR-22, NFR-09, NFR-10; FR-08 and FR-12 marked 2027; FR-04 and FR-09 reshaped; FR-07 and FR-10 are Should and cut candidates; R-25 is new).
Supersedes / revises: `docs/PROJECT_PLAN.md` sections 2-3 (work split), `docs/CONTRACTS.md` (R-22 draft sections 11-16, pending sign-off).

Source: `01_repo_inventory.md`. `BE` = `backend/apps`, `FE` = `frontend/src`. Gap types: missing backend / UI / contract / test / infra. Pending branches (R-20, R-22, S-06 split) are not in baseline. Task IDs N-15, N-16, U-13, U-14 await Nikhil and Uday confirmation; R-23, R-24, R-25, N-17, N-18 are new proposals.

## 1. Capability table

| Capability | Existing (path, status) | Proposed Dec 2026 | 2027 | Gap type | FR/NFR | Task |
|---|---|---|---|---|---|---|
| Event intake | `BE/integrations/views.py` real; tests present | Keep | - | none | - | - |
| Correlation (Django) | `BE/intelligence/impact.py:376` real | Keep | - | none | - | - |
| Correlation (Boomi-native) | `boomi/processes/correlation/` not found | Process + subscriber | - | missing infra (Boomi) | FR-19 | N-08 |
| Case risk score | `impact.py:323,354` real | Keep | - | none | - | - |
| Supplier 5-factor score + breakdown (deterministic, tenant weights, evidence coverage, formula version; "insufficient evidence" below threshold) | Only on-time % (`BE/core/models/catalog.py:28`); case score weights are code constants (`impact.py:14`); seed lacks quality, lead-time, geography sources | Score API + UI + weights in tenant settings with audit | Add external factors | missing backend, UI, test, data sources | FR-04 | N-17 |
| Risk-rising warning | none | +15 pts / 30 days or crossing High | - | missing backend, UI | FR-05 | N-17 |
| Single-source flag | none | Per item + supplier | - | missing backend, UI | FR-06 | N-17 |
| Impact chain view (reduced: customer orders "not available (no model)") | `RiskCaseDetail.tsx` timeline only; no customer-order or plant entity in `apps/core/models` | Chain to PO, item, location + portal read API | Customer-order chain (needs order model), tier-2 map | missing backend (read API), UI, test | FR-03 | R-23 |
| AI analyst and planner | `BE/intelligence/agents/` real; Agentstudio live; SUP-2002 known fail | Keep; fix check if time | - | missing test (fail open) | NFR-04 | - |
| Output validator | `validation.py` real | Keep | - | none | NFR-04 | - |
| State machine | `BE/workflow/services.py:133` real | Keep | - | none | NFR-03 | - |
| Approvals | `services.py:248` real | Keep | Auto-approve level (FR-08, 2027) | none (Dec) | NFR-03, FR-08 | - |
| ERP execution | **Stubbed**: default `StubExecutionTrigger` only logs and audits `execution.dispatch_stubbed` (`workflow/hooks.py:73`, `config/settings.py:209`); case stays EXECUTING; no Boomi execution process, no PATCH row in `boomi/TEST_LOG.md`; U-10 `todo` | Boomi execution process writing the approved change to the mock ERP | SAP | missing infra (U-10), critical path head | FR-02 | U-10 |
| Idempotent write, read-back verification (`VERIFIED`/`MISMATCH`) | Mock ERP idempotency real and tested (`mock-erp/app/main.py:194-240`); callback trusts only a Boolean `verified` (`integrations/executions.py:90`); no stored state (`core/models/cases.py:346`) | Boomi write with `Idempotency-Key` = execution id, read-back, field-by-field compare, verification state | - | missing infra (Boomi leg), backend, test | FR-21 | U-10 |
| Reconciliation report (drift: missing, partial, changed-after-write) | none (grep `reconcil` empty) | Scheduled or on-demand job via Boomi, `GET /executions/reconciliation`, report UI; never auto-corrects | - | missing backend, contract, UI, test | FR-21 | U-11, R-21 |
| Retry / dead-letter | `services.py:411` service; `permissions.py:58` `routed=False`; no dead-letter | Retry route (retryable only) | Dead-letter queue view | missing backend (route), contract, test | FR-02 | U-11 |
| Canonical ERP layer | What-if calls ERP directly (`whatif.py`); mock ERP `mock-erp/app/main.py` | Port + mock adapter + SAP stub | SAP adapter | missing backend, contract | FR-18 | U-14 |
| What-if | `whatif.py:320` real | Route ERP via canonical API | Saved scenarios | missing contract | FR-18 | U-14 |
| Outcome tracking + accuracy KPI (Should, cut candidate, decided at 10 Dec freeze) | none | Predicted vs actual; KPI | - | missing backend, UI, contract, test | FR-07 | N-18 |
| Dashboard | `portal/views.py:211` real | Add accuracy KPI tile | - | missing backend (KPI) | FR-07 | N-18, R-21 |
| Supplier / risk lists | `portal/views.py:86,158` real | Saved views | - | missing UI, backend (store) | FR-11 | R-24 |
| My-work inbox (Should, cut candidate) | Approval Center + Risk list, separate | Cross-type inbox | Command bar (Ctrl+K), FR-12 deferred to 2027 | missing UI, backend (read API) | FR-10, FR-12 | R-24 |
| Empty states | `PagePlaceholder.tsx` | Per-screen next action | - | missing UI | FR-13 | R-24 |
| Lifecycle | `FE/features/lifecycle/` mock-only; no backend app | Backend + FR-09 minimal: Qualified and Active moves need recorded approval and valid documents, audit (Must); expiry tasks (Should) | Offboarding approval, full lifecycle workflows | missing backend, contract, test | FR-01, FR-09 | N-16, R-15 follow-up, R-24 |
| AI usage / limits / capability | `FE/features/admin/ai-usage/` mock-only; `AgentRun` lacks token/cost | Backend + budget stop | - | missing backend, contract, test | FR-01, NFR-04 | N-15 |
| Billing | mock-only | Read API (no production billing) | Production billing | missing backend, contract | FR-01, FR-20 | N-15, R-21 |
| ERP status | `FE/features/erp/` mock-only | Read API | - | missing backend, contract | FR-01 | U-14, R-21 |
| Profile | `MeView` GET only; `PATCH /me` MSW-only | `PATCH /me` | - | missing backend | FR-01 | U-13 |
| Auth / RBAC / tenancy | `BE/accounts/`, `core/tenancy.py` real | Tests for each new route | - | missing test (new routes) | NFR-01, NFR-02 | per task |
| Rate limits | `BE/accounts/throttles.py` auth only (`settings.py:135-141`); no agent throttle | Agent-call limits | - | missing backend, test | NFR-02, NFR-10 | S-04, U-12 |
| Audit | `BE/audit/` real | Rows for retry, limit change, resume | - | missing backend (new events) | NFR-03 | N-15, U-11 |
| Boomi Flow approval app | `boomi/flow/*.md` spec-only | Optional; web approval is primary | Build | missing infra | - | R-06 (done spec) |
| Marketplace package | `boomi/marketplace/*` docs | Align with built components | - | missing contract (docs vs build) | FR-17 | R-12, S-05 |
| Data Hub | none | Optional, decision D5 | - | missing infra | - | N-12 |
| Hosting | `frontend/vercel.json`, `docker-compose.yml`; `deploy/` not found | Hosted backend, seed, reset | - | missing infra | FR-14, NFR-07 | U-12 |
| Install guide | `docs/INSTALL.md` not found | Write | - | missing infra (docs) | FR-14 | U-12 |
| End-to-end tests | `tests/e2e/` not found | Full scenarios on hosted stack | - | missing test | FR-15, NFR-08 | N-14, S-03 |
| Calm palette + a11y (WCAG 2.2 AA) | R-20 branch, not merged; V1 target was 2.1 | Merge R-20; add 2.2 delta (2.4.11, 2.5.7, 2.5.8, 3.2.6, 3.3.7, 3.3.8) | - | missing UI (merge, 2.2 delta) | FR-16, NFR-05 | R-20, R-20 follow-up |
| Demo and video | `docs/DEMO_SCRIPT.md` scenes 5-6 depend on U-10 | Rehearsal, 4 scenarios, video | - | missing test (rehearsal) | FR-15 | S-03, R-11, S-05 |
| Performance | no measurements recorded | Measure on hosted seed | - | missing test | NFR-06 | S-03 |
| CI | `.github/workflows/ci.yml` real | Add e2e job when N-14 lands | - | missing infra (small) | NFR-08 | N-14 |
| Supplier self-service, tier-2, external feeds, SAP, billing | none | Not built | Roadmap (2027) | not applicable | FR-20 | - |
| Automation level per tenant | none; fixed human approval gate | Not built | 2027 (RD-01) | not applicable | FR-08 | - |
| Command bar (Ctrl+K) | none | Not built | 2027 (RD-02) | not applicable | FR-12 | - |
| Supplier 360 page | `SupplierDetail.tsx`, `apps/portal/views.py:120-141` (profile, kpis, 50 events); lacks factors, lifecycle (mock), scorecard, per-supplier audit | One page composed from existing APIs, sections say "not available" when empty (Should) | - | missing UI, test | FR-22 | R-25 (new) |
| Visual regression baseline | none: no Playwright, no snapshot tests | Playwright screenshots, light and dark, 1440 px and 375 px (Should) | - | missing test, infra (dev dependency) | NFR-09 | R-25 (new) |
| Hosted demo protection | Auth throttles only; Django `admin/` exposed (`config/urls.py:8`); no kiosk user; no full reset command; `load_seed --demo-users` exists | Sign-up off, admin hidden or allow-listed, rate limits incl. agent, low AI caps, one-command reset under 2 min, read-only kiosk judge user (Must) | - | missing backend, infra, docs | NFR-10 | U-12, R-19 |
| Customer-order chain | no model | Shown as "not available (no model)" | Order model and feed (2027) | missing data model | FR-03, FR-20 | - |
| Offboarding approval | FE tab mock-only | Not built in Dec | 2027 (RD-03) | missing backend | FR-09 | - |

## 2. Mock-only screens (frontend real, Django has no route)

| Screen / call | Frontend | MSW handler | Proposed backend | Task |
|---|---|---|---|---|
| Lifecycle | `FE/features/lifecycle/` | `mocks/handlers/lifecycle.ts` | Model + routes (CONTRACTS 16) | N-16 |
| AI usage, limits, capability state | `FE/features/admin/ai-usage/`, `api/agents.ts` | `mocks/handlers/aiUsage.ts` | Usage fields on `AgentRun`, limits, budget stop | N-15 |
| Billing | same screen group | same | Read API | N-15, R-21 |
| ERP status pill | `FE/features/erp/`, `layout/ErpStatusPill.tsx` | `mocks/handlers/erpStatus.ts` | Status endpoint from ERP adapter | U-14, R-21 |
| Profile save | `FE/features/profile/ProfilePage.tsx` | profile handler | `PATCH /me` | U-13 |
| Retry execution | `FE/features/approvals/` | approvals handler | `POST /executions/{id}/retry` | U-11 |

Switch `VITE_API_MOCK=false` only after all six have routes.

## 3. Spec-only or missing Boomi items

| Item | State | Task |
|---|---|---|
| Flow approval app (`boomi/flow/`) | Spec and test plan only; no build evidence | optional |
| Execution process (`SG_Execute_Approved_Action`, includes read-back verify) | Missing; execution is stubbed at baseline | U-10 |
| Retry process, reconciliation job | Missing | U-11 |
| Correlation process | Missing; blocked by U-07 (1/3) and U-08 (1/2) open boxes and the cross-account decision | N-08 |
| Event Streams subscriber | Placeholder; does not start N-08; failure path not run | U-08, N-08 |
| Data Hub golden record | Missing, optional | N-12 |
| Read processes, API Mgmt | Built and manually tested 2026-11-30; no exports in repo (`export/` not found), no automated tests | U-07, U-09 |
| Marketplace package | Docs only; must match built components | R-12 |

## 4. Missing infrastructure

| Item | Evidence | Task | Risk |
|---|---|---|---|
| Hosted Django + Postgres + mock ERP | `deploy/` not found | U-12 | Hosted backend must reach Boomi |
| Boomi runtime off a personal PC | Runtime `ESI-PC28` is Uday's PC | decision D3 | Single point of failure for demo |
| Boomi account expiry | U-01 open item | U-01 | Unknown date; confirm |
| `docs/INSTALL.md` | not found | U-12 | Submission needs it |
| Demo reset script | not found in inventory | U-12 | NFR-07 under 2 min |
| `tests/e2e/` | not found | N-14 | Depends on U-10, U-11 |
| Dead-letter store | no code | U-11 | Retry only for Dec |
| Secrets management for hosted env | not documented | U-12 | NFR-02 |

## 5. Critical path (from `02_capacity.md`)
R-22 (6 Dec) then U-10 (about 11 Dec; Boomi build slot, task-file window ends 14 Dec), U-11 (14 Dec), U-12 hosted (17 Dec; can start now), live switch and N-14 (about 20-22 Dec), S-04 (22 Dec), S-03 (24 Dec), S-05 (29 Dec). Weekdays-only leaves almost no float. R-22 gates R-21, R-23, R-24, N-15, N-16, U-13, U-14. Hours: Roop 52, Nikhil 85, Uday 67 of 162 available each (estimates exclude integration and debug time). BRD V2 adds about 42 h of Must work (Uday 16, Nikhil 11, Roop 15: FR-21, FR-09 minimal, FR-04 weights and coverage, NFR-10, WCAG 2.2) on top of the 204 h base, and Should work FR-22 (8 h) and NFR-09 (6 h) in the new R-25. U-10 is the head of the chain and is still a stub; Uday's lane has the least slack.
