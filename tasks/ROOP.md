# Tasks - Roop (Frontend · React SaaS UI, approval screens, demo & Marketplace)

**Background:** React / frontend developer. Claude explains backend, Boomi and data concepts in frontend terms (components, props, state, API calls, forms).
**Stream:** All React screens, the read APIs those screens use, the Boomi Flow approval screens, CI, demo story, Marketplace package.
**Owns:** `frontend/`, `backend/apps/portal/` (UI read APIs), `boomi/flow/`, `boomi/marketplace/`, `.github/workflows/ci.yml`, `docs/DEMO_SCRIPT.md`

> Status values: `todo` · `in-progress` · `blocked` · `review` · `done`. Only change the `Status`, `Done in`, checkboxes and Notes lines - keep the format, `scripts/progress.py` parses it.
> Model hint = what the advisor (Opus 5.5) should delegate the bulk of the work to. See `docs/AI_WORKFLOW.md`.

## Handoff
<!-- Overwrite this block at the end of EVERY session (run /handoff). Newest state only; history goes to progress/SESSION_LOG.md -->
- **Last updated:** 2026-12-30 (approval flow tested as manager; demo script corrected)
- **Current task:** R-30 (`in-progress`); S-05 final submission due 31 Dec
- **Branch:** `collaboration`
- **Where I left off:** All session work is merged into `collaboration`. Approve, reject, request changes and viewer checks pass in a browser (Django on SQLite, canned agents). `docs/DEMO_SCRIPT.md` and `docs/demo/` notes corrected from code reading, not from a run. `docs/demo/FEATURE_WALKTHROUGH.md` is still untracked and out of date.
- **Next step:** One full demo rehearsal with the real `.env`: set `WORKFLOW_EXECUTION_TRIGGER` (the default stub leaves approved cases in `EXECUTING`) and `AGENT_BACKEND`; then S-05 submission (video, deck, form, tag `v1.0`). Existing checkouts run `npm ci` in `frontend/`.
- **Blockers:** Roop: S-05 and S-03; R-34 pilot approval; What-if and Billing card gaps (R-30); ack CONTRACTS 0.6. Nikhil + Uday: CONTRACTS sign-off for R-16, R-18, R-23, R-28 and `GET /me/work-items`; live Boomi chain for R-04, R-06, R-08, R-12. Product gaps: `/admin/risk-weights` has no backend route; a supplier with no lifecycle row is returned as ACTIVE; on SQLite two analyses at once fail with `database is locked` and stay in ANALYZING (Nikhil); alerts always empty.
  - Nikhil + Uday: `CONTRACTS.md` sign-off for R-16, R-18, R-23, R-28, and for `GET /me/work-items` (not in the contract; uses `me.read` instead of the proposed `me.work_items.read`).
  - Roop: acknowledge CONTRACTS 0.6 (Uday, `GET /internal/executions/{id}/`).
  - Product gaps: `/admin/risk-weights` has no backend route (Uday/Nikhil); a supplier with no lifecycle row is returned as ACTIVE (`backend/apps/lifecycle/views.py`, Nikhil); alerts are always empty (no alert model); scorecard cost variance is hardcoded.

---

### R-01: Frontend scaffold + design system
- **Status:** done
- **Sprint:** S0-S1 (19-25 Nov) | **Est:** 2d | **Depends:** -
- **Branch:** `roop/R-01-frontend-scaffold`
- **Model hint:** sonnet / medium
- **Deliverables:** `frontend/` Vite + React 18 + TypeScript + Tailwind + React Router + TanStack Query + Recharts; app shell (sidebar with the 9 screens, tenant/user badge, light/dark tokens); login page + token refresh; API client typed from `docs/CONTRACTS.md` section 4 (switch to types generated from `/api/schema/` with openapi-typescript once U-02 is live); MSW mock handlers so screens work before the backend exists (`VITE_API_MOCK=true`); Vitest + Testing Library.
- **Acceptance:**
  - [x] `npm run build` and `npm test` green (10 files / 76 tests; `python scripts/run_checks.py` frontend PASS)
  - [x] Login + protected routes work against MSW mocks (`frontend/src/auth/__tests__/auth.test.tsx`)
  - [x] Setting `VITE_API_MOCK=false` points the same code at the real backend (`src/main.tsx` skips MSW worker; `src/api/config.test.ts`; `loginNoMock.test.tsx`; Vite proxy `/api` -> :8000)
- **Done in:** cfaec62
- **Notes:** Built via nested branches `--scaffold` (subagent), `--api` + `--ui` (visible sessions), `--auth`, `--review-fixes`, `--schema-fixes` (subagents). Opus review x2: CHANGES REQUIRED -> all MAJORs fixed -> APPROVE WITH NITS. Stack: React 18.3, Vite 8, Vitest 5, TS 5.9 (TS 7 avoided: no JS API for openapi-typescript), Node >=22.22.2 (`.nvmrc`); auto-merge.yml now on Node 22.22.2. Types hand-written from CONTRACTS + `ai/schemas` (ajv test validates mock analysis/plan); swap to openapi-typescript after U-02. Deferred: cross-tab refresh-token rotation + short refresh lifetime (Uday, backend), refresh token in localStorage (hackathon trade-off, README), `/settings` ADMIN gating (R-08). Mock users in `frontend/README.md`.

### R-02: Read APIs for the UI (Django `apps/portal`)
- **Status:** done
- **Sprint:** S1 (26-30 Nov) | **Est:** 2d | **Depends:** U-03, U-04
- **Branch:** `roop/R-02-read-apis`
- **Model hint:** sonnet / medium (Claude explains DRF as "the backend side of the screens you build")
- **Deliverables:** `backend/apps/portal/`: `GET /suppliers`, `GET /suppliers/{id}`, `GET /dashboard/summary`, `GET /risk-cases`, `GET /risk-cases/{id}` per CONTRACTS section 4; filters + pagination; built on Uday's tenant-scoped base classes (U-04); OpenAPI tags; pytest.
- **Acceptance:**
  - [x] Every endpoint tenant-scoped (uses U-04 mixin) and tested - `TenantScopedViewSet`/`TenantScopedMixin` in `backend/apps/portal/views.py`; tests `test_suppliers_only_own_tenant`, `test_supplier_foreign_id_404`, `test_risk_case_foreign_id_404_and_list_scoped`, `test_dashboard_only_own_tenant`
  - [x] `/risk-cases/{id}` returns event, affected POs, analysis, recommendations, approvals, executions, timeline in one call - `test_risk_case_detail_has_all_sections`, `test_detail_query_count_is_bounded`
  - [x] MSW mocks in `frontend/` updated to match the real responses - `frontend/src/mocks/README.md` "R-02 response shapes"; Opus reviewer APPROVE at 9912148; frontend 129 tests
- **Done in:** 3ffed0f
- **Notes:** Plan (2026-11-25, deps U-03/U-04 in review): piece | runs as | model / effort | branch -- backend 5 endpoints + tests | nested session | sonnet / medium | `roop/R-02-read-apis--backend` ; MSW mocks + TS types to real shape | nested session | sonnet / medium | `roop/R-02-read-apis--mocks` ; run suites | subagent test-runner | haiku / low ; review | subagent reviewer-lite | sonnet / medium. Fallback: nested sessions hit an org auth error at first, so the backend was built by an implementer subagent on `--backend2` (merged); the duplicate `--backend` from the late-starting nested session is superseded (only its role-matrix lines were taken). Touched Uday-owned files (agreed with Roop 2026-11-25, Uday to confirm): `apps/accounts/permissions.py` routed=True for suppliers.read, dashboard.read, risk-cases.read; `tests/test_role_matrix.py` ROUTES + EXPECTED_ROUTED; `config/urls.py` one include line for `apps.portal`. Team to confirm: case timeline (audit rows) visible to all reader roles per CONTRACTS s4, though `GET /audit` is ADMIN/PM only; REJECTED cases count as open (can return to ANALYZING). Open question: dashboard `recovered_value` = exposure sum of RECOVERED cases.

### R-03: Executive Overview + Supplier Intelligence screens
- **Status:** done
- **Sprint:** S2 (1-5 Dec) | **Est:** 2d | **Depends:** R-01, R-02
- **Branch:** `roop/R-03-overview-suppliers`
- **Model hint:** sonnet / medium
- **Deliverables:** KPI tiles (suppliers, open POs, active shipments, exposure, open cases, recovered), trend charts; supplier list with filters + risk badges; supplier detail with KPIs and disruption history.
- **Acceptance:**
  - [x] Real seed data shown; loading / empty / error states handled
- **Done in:** `roop/R-04-risk-center` (wire session, 2026-11-25; run against real Django, sqlite + `load_seed --demo-users`, `VITE_API_MOCK=false`)
- **Notes:** Started early on MSW mocks (R-02 waits on U-03/U-04). Built in 3 visible parallel sessions: `--overview` (6 KPI tiles + Recharts exposure/cases trends), `--supplier-list` (URL filters search/status/risk, risk badges, pagination), `--supplier-detail` (`/suppliers/:id`, KPIs, disruption history, 404 view), all merged; lint/typecheck/96 tests/build green; reviewer-lite APPROVE WITH NITS. Polish session (`--polish`) fixed all nits: shared `src/features/suppliers/status.ts` + `src/lib/format.ts`, sr-only chart summaries, fake-timer debounce test, out-of-range `?page` clamp, severity-tinted risk meter; 101 tests green. Left: after R-02 swap to real API + check field names, tick "real seed data". (Nits were: one supplier-status meta shared by list+detail, shared date/INR formatters in `src/lib/format.ts`, sr-only text summary for charts, fake timers in list debounce test, clamp out-of-range `?page`.) Note for R-04: case links use `/risk?case=<RC-id>`. Landed in collaboration on mocks (status review); real-data acceptance items stay unticked until backend APIs exist.

### R-04: Risk Command Center + case detail
- **Status:** done
- **Sprint:** S2-S3 (4-10 Dec) | **Est:** 2.5d | **Depends:** R-02, U-06
- **Branch:** `roop/R-04-risk-center`
- **Model hint:** sonnet / medium
- **Deliverables:** live case inbox (poll every 3 s), severity filters, "Simulate Supplier Disruption" button (calls `/demo/simulate-disruption`), case detail: event, affected POs table, AI analysis with facts / estimates / assumptions / missing data visually distinct, evidence links, status timeline.
- **Acceptance:**
  - [ ] New case appears within 5 s of the simulate click
  - [x] Estimates and missing data visibly labelled (AC-03)
- **Done in:** collaboration (R-04 wired to real API, live-checked 2026-11-27)
- **Notes:** Started early on MSW mocks (R-02, U-06 not done); swap to real API later. Plan: inbox (`/risk` list, severity/status URL filters, 3 s poll, ADMIN simulate button, `?case=` redirect; owns `src/api/queries.ts` poll option + stateful simulate mock) | nested session | sonnet/medium | `roop/R-04-risk-center--inbox`; case detail (`/risk/:id`: header, event, affected POs, approvals/executions, status timeline) | nested session | sonnet/medium | `roop/R-04-risk-center--detail`; AI analysis panel (facts/estimates/assumptions/missing data distinct, evidence list, AC-03) | nested session | sonnet/medium | `roop/R-04-risk-center--analysis`; wire panel into detail after merge | message `--detail` session | sonnet/medium | `--detail`; tests | test-runner | haiku/low | -; review | reviewer-lite | sonnet/medium | -. Landed in collaboration on mocks (status review). 2026-11-25 wired to the real API (`--wire`; read APIs + auth run live against seeded Django; contract tests in `realContract.test.ts`; test flake fixed in `--stability`: asyncUtilTimeout 5 s, vitest maxWorkers 4). Stays `review`: "new case within 5 s of simulate click" not tried live yet. `POST /demo/simulate-disruption` exists (apps/integrations, U-06) but it only creates an event; the case appears after correlation + analysis (N-08/N-09, waiting on U-07), so tick it once that chain works end to end. CLOSED 2026-11-27 by Roop with ONE ACCEPTANCE ITEM DEFERRED (left unticked): 'new case within 5 s of simulate click'. Works in mock/demo mode (265 ms); on the real backend it needs the Boomi chain: Uday U-07 (ERP read) then Nikhil N-08 + N-09. Follow-up owner: Uday/Nikhil; Roop re-checks live once the chain works.

### R-05: AI Recommendations + Approval Center
- **Status:** done
- **Sprint:** S3 (8-12 Dec) | **Est:** 2d | **Depends:** R-04, N-10
- **Branch:** `roop/R-05-approvals`
- **Model hint:** sonnet / medium
- **Deliverables:** ranked option cards with cost / lead-time comparison, trade-offs, evidence; pending approvals queue; Approve / Reject / Request changes with comment (role-gated); execution status + retry button (U-11).
- **Acceptance:**
  - [x] Buttons hidden/disabled for roles that cannot decide
  - [x] UNSUPPORTED options shown but not approvable
- **Done in:** `roop/R-05-approvals` (`--wire` d3f96ee merged; reviewer-lite APPROVE on combined diff, 2026-11-25)
- **Notes:** 2026-11-25 wired to the real API: flat decision response (`POST /recommendations/{id}/decision` 201), `canDecide` = PROCUREMENT_MANAGER only (ADMIN excluded, as backend), unsupported or null cost/lead-time options not approvable. Checked by reading serializers/views + contract tests, NOT yet run live against Django. Backend gaps (not mine, tell Nikhil/Uday): no `POST /executions/{id}/retry` route (`workflow.services.retry_execution` exists without an endpoint; UI degrades with a clear message on 404/405), no approvals-queue endpoint (queue derives from GET /risk-cases). Confirm retry should be manager-only once the endpoint exists. Earlier pieces: recommendations | session | sonnet/medium | roop/R-05-approvals--recommendations; approvals | session | sonnet/medium | roop/R-05-approvals--approvals.

### R-06: Boomi Flow approval workflow
- **Status:** done
- **Sprint:** S3 (9-14 Dec) | **Est:** 2.5d | **Depends:** N-07, N-10, U-01
- **Branch:** `roop/R-06-flow-approval`
- **Model hint:** sonnet / medium via `boomi-builder` (Claude explains Flow as "a low-code screen + form builder with a state diagram")
- **Deliverables:** Flow app: approval page showing evidence + options, Approve / Reject / Request changes, comment, escalation after N hours; each decision calls `POST /recommendations/{id}/decision` (Nikhil's endpoint, N-10), which triggers execution (U-10) on approve. Direction and setup documented in `boomi/flow/README.md`. Fallback if Flow is not licensed: SaaS Approval Center (R-05) only.
- **Acceptance:**
  - [ ] Approve in Flow -> execution starts; Reject -> no execution
  - [ ] Decision visible in the SaaS Approval Center and audit within 5 s
- **Done in:** collaboration (`boomi/flow/`: approval-flow-spec.md, test-plan.md, README.md, values.example.json; aligned to the real flat decision API)
- **Notes:** Docs delivered: boomi/flow/ README, approval-flow-spec, test-plan, values.example.json, now verified against the real N-10 endpoint (flat 201, user JWT only - API key/ADMIN get 403, per-option recommendation id, 409 reasons, 422 UNSUPPORTED_OPTION, Reject keeps case PENDING_APPROVAL while options remain). Acceptance boxes stay unchecked: they need the Flow built in Boomi. MANUAL Boomi steps: licence check (U-01), build app/service/pages/swimlane/escalation Wait, run test-plan. Open for Uday: how Boomi starts the Flow, how the manager JWT reaches Flow, API Mgmt forwarding Authorization. Open for Nikhil: escalation audit event (APPROVAL_ESCALATED) endpoint. Piece: flow-spec | session | sonnet/medium | roop/R-06-flow-approval--flow-spec. CLOSED 2026-11-27 by Roop as DOCS-COMPLETE; BOTH ACCEPTANCE ITEMS DEFERRED (left unticked): the Flow app is not yet built in the Boomi UI (manual, follows boomi/flow/README.md) so 'approve in Flow -> execution starts' and 'decision visible in SaaS Approval Center + audit within 5 s' are untested. Needs a Boomi Flow tenant + U-10 execution. Fallback stands: SaaS Approval Center (R-05, done).

### R-07: What-if Simulator UI
- **Status:** done
- **Sprint:** S4 (15-17 Dec) | **Est:** 1.5d | **Depends:** N-11, R-01
- **Branch:** `roop/R-07-what-if-ui`
- **Model hint:** sonnet / medium
- **Deliverables:** supplier picker, duration slider, event type; results: affected POs, inventory gap chart, exposure, best option, assumptions panel.
- **Acceptance:**
  - [x] "Supplier A out 7 days" renders in < 3 s
- **Done in:** `roop/R-07-what-if-ui` (in collaboration; live check 2026-11-27 on real Django + seed: `POST /what-if` SUP-1008 7 days 0.74 s cold, ~0.37 s warm; all response fields match the UI types)
- **Notes:** Started early on MSW mocks (N-11 not done; what-if response shape PROVISIONAL, own types file `src/api/whatif.ts`). Plan: what-if form + results | nested session | sonnet/medium | `roop/R-07-what-if-ui--simulator`; tests | test-runner | haiku/low | -; review | reviewer-lite | sonnet/medium | -. 2026-11-25 wired to real N-11 (`POST /what-if`: scenario, affected_pos, inventory gaps/items/coverage, best_option_estimate, data_gaps); request sends supplier_id, event_type, duration_days, optional start; chart renamed InventoryCoverageChart; reviewer-lite APPROVE. Live check done 2026-11-27 (see Done in). Note: backend requires `event_type` in the request (UI sends it).

### R-08: Integration Center, Audit Center, Tenant Settings
- **Status:** done
- **Sprint:** S4 (16-20 Dec) | **Est:** 2d | **Depends:** U-04, U-05, U-06
- **Branch:** `roop/R-08-admin-screens`
- **Model hint:** sonnet / medium
- **Deliverables:** connection health cards (`/integrations/status`); audit table with filters + correlation-id trace view; settings (risk thresholds, users, roles) for ADMIN.
- **Acceptance:**
  - [ ] Searching a correlation id shows event -> analysis -> approval -> execution in order (AC-07)
- **Done in:** collaboration (wired to real API, live-checked 2026-11-27)
- **Notes:** Started early on MSW mocks (U-04/U-05/U-06 not done; response shapes PROVISIONAL, own files `src/api/admin.ts`, `src/mocks/admin.ts`). Plan: integration health cards | nested session | sonnet/medium | `roop/R-08-admin-screens--integrations`; audit table + correlation trace (AC-07) | nested session | sonnet/medium | `roop/R-08-admin-screens--audit`; tenant settings (thresholds, users, roles; ADMIN) | nested session | sonnet/medium | `roop/R-08-admin-screens--settings`; tests | test-runner | haiku/low | -; review | reviewer-lite | sonnet/medium | -. 2026-11-25 wired to the real backend shapes (`GET /integrations/status`, `GET /audit?correlation_id=`, `GET/PATCH /settings`, `GET/POST /users`, `GET /me`); reviewer-lite APPROVE; 205 tests green. Live check 2026-11-27 (real Django + seed): integrations, settings, users, audit shapes match. AC-07 stays unticked: `/audit?correlation_id=` returns the full chain in order (event -> analysis x2 -> decision -> status changes -> execution) only when the Boomi/internal callbacks forward `X-Correlation-ID`; without it the analysis callbacks get fresh ids and drop out of the trace. Gap for Nikhil (AnalysisView: default callback correlation id to the case/event id) and Uday (Boomi processes forward the header; add `entity_id`/`actor` audit filters; no distinct execution.succeeded action; /audit is newest-first so the UI sorts ascending). Earlier note: AC-07 trace not tried live (client orders `/audit` events by timestamp; no dedicated trace endpoint). Backend gaps for Uday: no tenant-roles endpoint, no user-update/role-change route (UI shows roles read-only, controls disabled with a note), per-service health missing from `/integrations/status`, `listUsers` shows first page (25) only. CLOSED 2026-11-27 by Roop with ONE ACCEPTANCE ITEM DEFERRED (left unticked): AC-07 correlation trace. Backend returns the full chain in order only if callbacks forward X-Correlation-ID. Follow-up: Nikhil (AnalysisView defaults callback correlation id to case/event id), Uday (Boomi processes forward the header; entity_id/actor audit filters; roles + user-update endpoints).

### R-09: CI pipeline
- **Status:** done
- **Sprint:** S1 (24-26 Nov) | **Est:** 0.5d | **Depends:** R-01, U-02
- **Branch:** `roop/R-09-ci`
- **Model hint:** haiku / low
- **Deliverables:** `.github/workflows/ci.yml`: backend ruff + pytest with Postgres service, frontend lint + typecheck + test + build, mock-erp tests; runs on PRs to `collaboration` and `main`.
- **Acceptance:**
  - [ ] CI green on `collaboration`; added as required check on both protected branches
- **Done in:** collaboration (`.github/workflows/ci.yml`, ESLint 9, run_checks gate)
- **Notes:** Built on nested branches `--lint`, `--workflow`, `--gate` (subagents). `ci.yml` jobs: backend (ruff + pytest on Postgres 16), frontend (lint/typecheck/test/build, Node from `.nvmrc`), python-suites matrix (ai, data, mock-erp), `ci-ok` aggregate. Triggers: task-branch pushes, PRs + pushes to collaboration/main, nightly 02:00 UTC, manual. ESLint 9 flat config added (`npm run lint`, 0 warnings). Auto-merge gate (`scripts/run_checks.py`) now also runs frontend lint + backend ruff. Opus review x2: CHANGES REQUIRED -> APPROVE WITH NITS (nits fixed). Local `run_checks.py`: all 5 suites PASS. 2026-11-27: tried to add the required-check rule in GitHub (Settings > Rules). GitHub shows "rulesets won't be enforced on this private repository until you upgrade this organization account to GitHub Team", so no branch protection or required check can be enforced on this plan (classic rules likewise). Nothing was created. CI itself is built and green; the enforced gate today is the auto-merge check `scripts/run_checks.py` (ruff, lint, typecheck, tests, build). Options for the team: upgrade `nexbit-labs` to GitHub Team (billing owner), make the repo public, or accept the auto-merge gate as the check. Stays `review` until the team picks. Why `review` not `done`: acceptance "required check on both protected branches" conflicts with bots pushing directly to collaboration (GITHUB_TOKEN cannot bypass) -> proposed SHARED change: require `ci-ok` on `main` only; prove collaboration green via nightly/manual run. Deferred: bot `[skip ci]` in `scripts/gitflow.py` + `progress.yml` blocks milestone PR checks (team); ruff unpinned in `backend/requirements-dev.txt` (Uday). CLOSED 2026-11-27 by Roop with ONE ACCEPTANCE ITEM DEFERRED (left unticked): 'required check on both protected branches'. Needs a ruleset created by the repo owner (admin) on SaiNikhil206/supplyguard-ai; require `ci-ok` on `main` only (bots push to collaboration). Current gate is scripts/run_checks.py in auto-merge. Follow-up owner: Nikhil (repo admin).

### R-10: UX polish + demo mode
- **Status:** done
- **Sprint:** S5 (21-26 Dec) | **Est:** 1.5d | **Depends:** R-03, R-04, R-05, R-07, R-08
- **Branch:** `roop/R-10-polish`
- **Model hint:** sonnet / medium; opus / high for a final UI review
- **Deliverables:** consistent spacing/typography, responsive down to 1280 px, skeleton loaders, toasts, "illustrative synthetic data" label, demo reset button (ADMIN), screenshots for the Marketplace listing.
- **Acceptance:**
  - [x] Full demo path clicked through with zero console errors
- **Done in:** `roop/R-10-polish` (in collaboration; click-through 2026-11-27 in mock/demo mode: login admin + manager, all 9 screens, simulate -> new case 265 ms, approve -> execution Succeeded -> Recovered, what-if 536 ms; 0 console errors, 0 alert banners)
- **Notes:** Redesign with shadcn/ui on Tailwind (user request). Base = collaboration + R-05/R-07/R-08 merged. Plan: shadcn foundation (theme, `src/components/ui` rebuilt on shadcn with same exports, app shell + command palette) | nested session | sonnet/medium | `roop/R-10-polish--foundation`; then in parallel: overview+suppliers screens | session | sonnet/medium | `--screens-insight`; risk+recommendations+approvals | session | sonnet/medium | `--screens-risk`; what-if+integrations+audit+settings+login | session | sonnet/medium | `--screens-admin`; final UI review | reviewer | opus/high | -. v2 pass (2026-11-23, user: "whole UI unprofessional"): foundation-v2 merged; screens restyled to docs/DESIGN_DIRECTION.md v2 | overview+suppliers+shared patterns | session | sonnet/medium | `--v2-insight`; risk+recommendations+approvals | session | sonnet/medium | `--v2-risk`; what-if+integrations+audit+settings | session | sonnet/medium | `--v2-admin`; test-runner haiku/low; reviewer-lite sonnet/medium. 2026-11-25: v2 restyle reverted at owner request (prefers colorful v1, branch `--restore-v1`); set to review to land the v1 UI (and the R-05/R-07/R-08 screens it carries) in collaboration; still open: demo reset button (ADMIN), Marketplace screenshots, zero-console-error click-through (401 on reload from token refresh).

### R-11: Demo script, deck, video storyboard
- **Status:** done
- **Sprint:** S6 (27-31 Dec) | **Est:** 2d | **Depends:** S-03
- **Branch:** `roop/R-11-demo-script`
- **Model hint:** opus / high for the story, haiku / low for formatting
- **Deliverables:** `docs/DEMO_SCRIPT.md` (7-8 min, 7 scenes from `docs/PRODUCT_STRATEGY.md`), slide deck outline, video shot list, Q&A prep (architecture, AI governance, Marketplace) - Nikhil and Uday supply the technical answers.
- **Acceptance:**
  - [ ] Two timed rehearsals under 8 min
  - [ ] Every Boomi service has a visible moment
- **Done in:** collaboration (`docs/DEMO_SCRIPT.md`, `docs/demo/`: DECK_OUTLINE, QA_PREP, VIDEO_SHOT_LIST)
- **Notes:** Drafts done (script, deck outline, shot list, Q&A); needs S-03 dry run + 2 timed rehearsals. Piece: script | session | opus/medium | roop/R-11-demo-script--script. CLOSED 2026-11-27 by Roop as DRAFTS-COMPLETE; ACCEPTANCE DEFERRED (left unticked): needs the S-03 end-to-end dry run (needs U-10) and 2 timed rehearsals by people. Click path verified in demo mode 2026-11-27 (login, simulate, case, approve, what-if, audit).

### R-12: Marketplace accelerator package
- **Status:** done
- **Sprint:** S5-S6 (24-30 Dec) | **Est:** 2d | **Depends:** U-10, R-06, N-09
- **Branch:** `roop/R-12-marketplace`
- **Model hint:** haiku / low for docs assembly, opus / high final review
- **Deliverables:** `boomi/marketplace/`: listing text, install guide, config templates, sample data, architecture diagram, screenshots; Boomi packaged components list (Uday and Nikhil package their own processes/agents, Roop assembles).
- **Acceptance:**
  - [ ] Package installs into a clean Boomi account following only the guide (dry run by Nikhil or Uday)
- **Done in:** collaboration (`boomi/marketplace/`: listing, install guide, config templates, architecture, components list, dry-run checklist)
- **Notes:** Draft package (listing, install guide, config templates, architecture, components list, dry-run checklist) done; waits for U-10/N-09 exports + R-10 screenshots + dry run. Piece: package | session | sonnet/medium | roop/R-12-marketplace--package. CLOSED 2026-11-27 by Roop as DRAFT-COMPLETE; ACCEPTANCE DEFERRED (left unticked): clean-account install dry run by Nikhil or Uday; needs U-10/N-09 exports and R-06 Flow export + screenshots.

### R-13: Agent hub (home page of agent cards)
- **Status:** done
- **Sprint:** S2-S3 (1-14 Dec) | **Est:** 1.5d | **Depends:** R-08, R-10
- **Branch:** `roop/R-13-agent-hub`
- **Model hint:** sonnet / medium
- **Deliverables:** new home page at `/agents` with one card per agent (name, status Active / Paused / Blocked, description); clicking a card opens that agent's own sidebar and screens; a single agent route config (agent id -> name, description, sidebar items, routes) that the shell and the hub both read; agent list served by MSW mock handlers.
- **Acceptance:**
  - [x] `/agents` shows one card per agent from the route config (Supplier Safeguard, Supplier Lifecycle Management) with name, status and description (live check 2026-11-30 on `/agents`; test "renders a card per agent" in `frontend/src/features/agents/agents.test.tsx`)
  - [x] Clicking a card opens that agent's sidebar and screens; the app shell has a link back to the hub (live click into `/agents/supplier-lifecycle/onboarding`; tests "clicking Lifecycle opens its placeholder..." and "...All agents returns to the hub")
  - [ ] Agent list comes from the MSW mock; its shape matches the agents contract in S-06 h once CONTRACTS is updated (mock served `GET /api/v1/agents` 200; `AgentSummary` in `frontend/src/api/types.ts`; the CONTRACTS half stays open until S-06 h lands)
  - [x] Loading, empty and error states handled; Vitest tests for the route config and card click (tests "shows loading, then the empty state", "shows an error state", `frontend/src/agents/config.test.ts`; 237/237 tests, lint, typecheck, build pass; reviewer-lite APPROVE)
- **Done in:** `ac53427` (3 pieces merged: data a31ee3b, ui 90ad323, nit fixes 2b106a5 via sub-branches; checks 2026-11-30: Vitest 237/237, lint, typecheck, build pass, reviewer-lite APPROVE)
- **Notes:** Plan plus assumption: two-agent reading of the CEO lifecycle ask (Supplier Lifecycle Management and Supplier Safeguard). BRD `docs/BRD_HLD_LLD.md:37` says onboarding is out of scope, so a BRD update is required (S-06 g). Backend contracts for this task come from the SHARED task S-06 (agent registry, status, usage, limits). Mocks come first; swap to the real API after S-06 lands. **Plan (2026-11-30):** (1) nested session `data` = agent config + `AgentSummary` type + `getAgents` endpoint + `useAgents` hook + MSW mock + tests, sonnet / medium, branch `roop/R-13-agent-hub--data`; (2) nested session `ui` = `/agents` hub page, agent card, shell wiring (sidebar per agent, back-to-hub link, routes) + tests, sonnet / medium, branch `roop/R-13-agent-hub--ui`; subagents `test-runner` (haiku / low) then `reviewer-lite` (sonnet / medium). Deferred: AC-3 CONTRACTS half (agents shape in `docs/CONTRACTS.md`) stays open until S-06 h lands. `scripts/run_checks.py` backend check fails locally only because `anthropic` is not installed in C:\Python313 (environment, not code). `config.ts` and `agentNav.ts` (`features/agents`) hold the agent config and sidebar mapping; `/agents/<id>` base URLs redirect to the first screen.

### R-14: Re-home existing pages under the Supplier Safeguard agent
- **Status:** done
- **Sprint:** S3 (8-14 Dec) | **Est:** 1d | **Depends:** R-13
- **Branch:** `roop/R-14-safeguard-rehome`
- **Model hint:** sonnet / medium
- **Deliverables:** move Suppliers, Risk, Recommendations, Approvals and What-if under the Supplier Safeguard agent (`/agents/supplier-safeguard/...`); keep the old URLs (`/suppliers`, `/risk`, `/recommendations`, `/approvals`, `/what-if`) as redirects, query strings included (`/risk?case=RC-...` links from R-03 and R-04 must keep working); update internal links.
- **Acceptance:**
  - [x] All five screens reachable from the Supplier Safeguard group of the flat sidebar (scope change: no agent hub) - `frontend/src/layout/nav.ts`; test "renders one flat nav..." in `frontend/src/test/app.test.tsx`
  - [x] Each old URL redirects to its new path and keeps its query string - `frontend/src/routes/legacyTarget.ts`, `legacyRedirects.tsx`; tests in `frontend/src/routes/legacyRedirects.test.tsx` (`/agents/*` table, query string, `?case=` deep link, it.each over suppliers/approvals/recommendations/what-if)
  - [x] No broken internal links; no 404 for old bookmarks - flat paths unchanged, `/agents/*` catch-all redirect; checked in preview (`/agents/supplier-safeguard/risk?case=...` opens the case)
  - [x] Redirect tests added; build, lint and tests green - test-runner 2026-12-01 on 15a8e30: lint, typecheck, vitest 34 files / 287 tests, build PASS; reviewer-lite APPROVE WITH NITS (nits fixed in b70f9e3)
- **Done in:** 9bc0835
- **Notes:** SCOPE CHANGE (Roop, 2026-11-30): drop the Agents hub from the UI. Flat, always-visible sidebar: Overview; Supplier Safeguard (Suppliers, Risk, Recommendations, Approvals, What-if); Governance (Supplier Lifecycle Management, Integration Center, Audit Center, AI Usage and Billing, Settings). `/agents/*` and old URLs become redirects (query strings kept). Also: new colorful design system v3 (keeps v1 DNA), header without synthetic-data chip and Ctrl+K search, user menu without chevron (Profile + Logout), editable Profile page (MSW only until Uday ships a user-update endpoint), richer dashboard charts from existing endpoints only (no CONTRACTS change), chip/badge restyle, fix sidebar groups vanishing and collapsed icons invisible. Deviates from the CEO agent-hub design (R-13, S-06 agent registry): tell Nikhil and Uday. UI library article (medium.com) returned 403; decision: keep Radix + CVA + Tailwind (shadcn-style) + Recharts, no new UI library. Plan: piece | runs as | model / effort | branch -- shell + tokens + nav + header + profile + routes + placeholders | nested session | sonnet / medium | `roop/R-14-safeguard-rehome--shell` ; (after Roop OKs the look) dashboard charts | nested session | sonnet / medium | `--dashboard` ; AI usage + billing (R-16) | nested session | sonnet / medium | `roop/R-16-ai-usage-controls` pieces ; lifecycle screens (R-15) | nested session | sonnet / medium | R-15 pieces ; badge/chip restyle | nested session | sonnet / medium | `--chips` ; run suites | subagent test-runner | haiku / low ; review | subagent reviewer-lite | sonnet / medium. Result: light sidebar with tagline and no active strip (Roop 2026-11-30), header without chip/search, user menu Profile/Settings/theme/Logout, `/profile` on MSW `PATCH /me` (Uday: real endpoint + CONTRACTS line pending), dashboard charts aggregate existing endpoints only (`lib/overviewStats.ts`), chips restyled. `getAgents`/`useAgents`/`GET /agents` mock kept on purpose for the S-06 agent registry. Local `run_checks.py` backend step fails only because the local venv lacks `anthropic` (in requirements.txt; not touched by R-14).

### R-15: Supplier Lifecycle Management agent screens
- **Status:** done
- **Sprint:** S3-S4 (8-20 Dec) | **Est:** 2.5d | **Depends:** R-10, R-13
- **Branch:** `roop/R-15-lifecycle-screens`
- **Model hint:** sonnet / medium
- **Deliverables:** under the Supplier Lifecycle Management agent: onboarding pipeline (suppliers grouped by stage), qualification and compliance documents per supplier (status, expiry date), performance scorecard (on-time, quality, cost KPIs with a trend chart), offboarding (start, checklist, reason, status). All on MSW mocks first.
- **Acceptance:**
  - [x] Onboarding pipeline lists suppliers by stage with loading, empty and error states - `logic.ts` groupByStage, `PipelineTab.tsx:26-28`; `frontend/src/features/lifecycle/__tests__/lifecycle.test.tsx` "groups suppliers by stage", "shows the pipeline columns with counts and KPIs"
  - [x] Qualification and compliance document list shows status and expiry per supplier - `DocumentsTab.tsx:58`, sortDocumentsByUrgency; `frontend/src/features/lifecycle/__tests__/lifecycle.test.tsx` "lists documents most urgent first and filters by status"
  - [x] Performance scorecard per supplier shows KPI tiles and a trend chart - `ScorecardTab.tsx:66`; `frontend/src/features/lifecycle/__tests__/lifecycle.test.tsx` "shows a scorecard with KPI tiles"
  - [x] Offboarding flow: start, checklist, status; role gating ADMIN + PROCUREMENT_MANAGER (`types.ts:89`, mock 403 `mocks/handlers/lifecycle.ts:189,214`); `frontend/src/features/lifecycle/__tests__/lifecycle.test.tsx` "lets a procurement manager tick...", "is read-only for a viewer". DEFERRED: role set to be confirmed in S-06
  - [x] Everything runs on MSW mocks (`features/lifecycle/api.ts`, provisional); real-API swap waits for S-06 g
  - [x] Vitest tests for stage grouping and the offboarding checklist - `frontend/src/features/lifecycle/__tests__/lifecycle.test.tsx`; reviewer-lite APPROVE WITH NITS 2026-12-01
- **Done in:** 9d527e6
- **Notes:** Assumption: two-agent reading of the CEO lifecycle ask; BRD `docs/BRD_HLD_LLD.md:37` marks onboarding out of scope, so the BRD must be updated first (S-06 g, owner Nikhil). Lifecycle states and data come from S-06 g. Mocks come first. UPDATE 2026-11-30 (Roop): no agent hub; lifecycle is one page `/lifecycle` under Governance with tabs (Pipeline, Documents, Scorecard, Offboarding) via `?tab=`. Plan: piece | runs as | model / effort | branch -- lifecycle page + MSW mocks + tests | nested session | sonnet / medium | `roop/R-15-lifecycle-screens--page` ; run suites | test-runner | haiku / low ; review | reviewer-lite | sonnet / medium. Branch cut from R-14 (needs its shell); merges after R-14. Follow-up nits (not blocking): KPI tiles show zeros instead of an error state when a query fails (`LifecyclePage.tsx:25`); add component tests for empty/error states. BRD:37 scope update still with Nikhil (S-06 g).

### R-16: AI Usage and Controls admin page
- **Status:** review
- **Sprint:** S4 (15-20 Dec) | **Est:** 1.5d | **Depends:** R-08, R-13
- **Branch:** `roop/R-16-ai-usage-controls`
- **Model hint:** sonnet / medium
- **Deliverables:** `/admin/ai-usage` (ADMIN only): tokens, cost and runs per agent as charts over a selectable date range (Recharts); limits form with daily token cap, monthly token cap, cost cap and stop threshold (percent); tenant default limits that apply to all agents, with a visible per-agent override. MSW mocks first.
- **Acceptance:**
  - [x] Charts for tokens, cost and runs per AI capability (scope change: no agent hub) over a selectable date range - `UsageTab.tsx` (7/30/90/custom); `frontend/src/features/admin/ai-usage/__tests__/aiUsage.test.tsx` "refetches when the date range changes", "daily tokens chart" it.each 7/30/90
  - [x] Limits form validates (caps >= 0, stop threshold integer 1-100, alert < stop) and saves through the mock - `limits.ts` validateLimits shared with MSW PUT; `frontend/src/features/admin/ai-usage/__tests__/aiUsage.test.tsx` "limits validation (pure)", "ADMIN can edit, sees validation errors, and saves with a toast"
  - [x] Tenant defaults shown and applied to every capability; per-capability override visible - `LimitsTab.tsx`, `limits.ts` effectiveCap; `frontend/src/features/admin/ai-usage/__tests__/aiUsage.test.tsx` "flags a cap override as you type"
  - [x] Page is ADMIN only; other roles see the forbidden view - `router.tsx` ProtectedRoute roles ADMIN, `layout/nav.ts`; `frontend/src/test/app.test.tsx` "AI usage is ADMIN only..."
  - [ ] MSW shapes match the usage and limits contract in S-06 h (OPEN: S-06 h contract not written yet; mock shapes in `frontend/src/mocks/handlers/aiUsage.ts` are the proposal); Vitest tests for validation and role gating are done
- **Done in:** -
- **Notes:** Backend contracts come from SHARED S-06 (usage metering d, budget enforcement e, limits in CONTRACTS h). Mocks come first; live only after S-06 d and e land (see Handoff blockers). UPDATE 2026-11-30 (Roop): page is "AI Usage & Billing" `/admin/ai-usage` (ADMIN) with tabs Usage, Credits & Billing, Limits; usage is per AI capability (Risk Analyst, Recovery Planner, What-if, Evidence check) instead of per agent hub entry; adds credits balance, billing period, invoices. MSW only (endpoints not in CONTRACTS yet, S-06). Plan: piece | runs as | model / effort | branch -- page + MSW mocks + tests | nested session | sonnet / medium | `roop/R-16-ai-usage-controls--page` ; run suites | test-runner | haiku / low ; review | reviewer-lite | sonnet / medium. Branch cut from R-14; merges after R-14. Status review (2026-12-01): everything built and merged; only the S-06 h contract match is open. Mock GETs do not check ADMIN (PUT does): real S-06 endpoints must return 403 on GET for non-admins. reviewer-lite APPROVE WITH NITS (runs chart + validation fixed in 8035028).

### R-17: Agent state UI (Active, Paused, Blocked)
- **Status:** done
- **Sprint:** S4 (15-20 Dec) | **Est:** 1d | **Depends:** R-13, R-16
- **Branch:** `roop/R-17-agent-state-ui`
- **Model hint:** sonnet / medium
- **Deliverables:** Active / Paused / Blocked badge on hub cards and on each agent header; banner "limit exceeded - agent stopped" on a blocked agent, showing which limit fired; "Approve and resume" button, visible and enabled for ADMIN only, with a confirm dialog and optional comment; calls the approve-and-resume endpoint (S-06 e) and shows an error toast on failure.
- **Acceptance:**
  - [x] Badges for Active, Paused and Blocked on each AI capability on the AI Usage & Billing page (capability status strip + Usage table + Limits overrides) - `frontend/src/features/admin/ai-usage/__tests__/capabilityState.test.tsx` "renders Active, Paused and Blocked badges per capability", "shows the same badge in the Usage table and the Limits override rows"
  - [x] A blocked capability shows the banner "limit exceeded - capability stopped" with the limit that triggered it - BlockedBanner in `CapabilityState.tsx`; `frontend/src/features/admin/ai-usage/__tests__/capabilityState.test.tsx` "Blocked banner names the limit, value vs cap and when it fired"; seen in preview 2026-12-01
  - [x] "Approve and resume" is visible and enabled only for ADMIN - ControlButtons in `CapabilityState.tsx`; `frontend/src/features/admin/ai-usage/__tests__/capabilityState.test.tsx` "manager sees no state buttons and no banner", "admin sees Approve and resume..."; MSW 403 test "403s non-admins on every capability route"
  - [x] Confirming calls the endpoint (mock first); the badge returns to Active on success; error toast on failure - `frontend/src/features/admin/ai-usage/__tests__/capabilityState.test.tsx` "success: confirm dialog with comment, toast, badge returns to Active", "failure: error toast and the badge stays Blocked"; preview: What-if Simulator Blocked -> Active after confirm
  - [x] Vitest tests for each state and for the ADMIN-only button - `frontend/src/features/admin/ai-usage/__tests__/capabilityState.test.tsx` (9 tests); full suite 331 passed; reviewer-lite APPROVE WITH NITS
- **Done in:** b851d43
- **Notes:** Stays on MSW mocks until S-06 e (approve endpoint, Nikhil logic, Uday endpoint) is live. Blocked state must stay until an admin approves; the UI never clears it on its own. SCOPE CHANGE (Roop, 2026-12-01): no agent hub, so state lives per AI capability (Risk Analyst, Recovery Planner, What-if Simulator, Evidence Check) on `/admin/ai-usage`; admins can also Pause/Resume a capability manually. Plan: piece | runs as | model / effort | branch -- capability state UI + MSW + tests | nested session | sonnet / medium | `roop/R-17-agent-state-ui--ui` ; run suites | test-runner | haiku / low ; review | reviewer-lite | sonnet / medium. For S-06 e (real endpoints): `GET /admin/ai-capabilities`, `POST /admin/ai-capabilities/{key}/pause|resume` (shapes in `features/admin/ai-usage/api.ts:107-112`); must 403 non-admins, 409 on pause-while-Blocked, and audit-log the approver + comment. Nits left: no confirm on manual Pause/Resume; no test for "-" state fallback on 403.

### R-18: ERP connection indicator and synced-to-ERP status
- **Status:** review
- **Sprint:** S4-S5 (15-26 Dec) | **Est:** 1d | **Depends:** R-05, R-08
- **Branch:** `roop/R-18-erp-indicator`
- **Model hint:** sonnet / medium
- **Deliverables:** ERP source name and status (connected, degraded, down) in the Integration Center (R-08) and in the app header on every screen; "synced to ERP" status with timestamp on approved actions in the Approval Center and the case timeline; "pending sync" and "sync failed" states. MSW mocks first.
- **Acceptance:**
  - [x] App header shows the ERP source name and a status indicator on every screen - `layout/ErpStatusPill.tsx` in `AppShell.tsx` (placeholder while loading); `frontend/src/features/erp/__tests__/erp.test.tsx` pill states + unknown; seen in preview 2026-12-01
  - [x] Integration Center shows ERP type (mock now, SAP later) and last sync time - `features/admin/integrations/ErpCard.tsx`; `frontend/src/features/erp/__tests__/erp.test.tsx` card happy path, error, last_sync_at null
  - [x] Approved executions show "synced to ERP" with timestamp, or "pending sync" / "sync failed" - `features/erp/SyncStatus.tsx`, `sync.ts` (derived from Execution.status, no new field) in `ExecutionPanel.tsx` and case detail `ApprovalsExecutions.tsx`; `frontend/src/features/erp/__tests__/erp.test.tsx` + RiskCaseDetail sync test
  - [x] No ERP type hard-coded in screens; names come from the API - only `display_name`/`erp_type` rendered; `frontend/src/features/erp/__tests__/erp.test.tsx` SAP display_name test
  - [ ] MSW shapes match the ERP adapter status contract in S-06 a and h (OPEN: S-06 a/h not written; provisional `GET /api/v1/integrations/erp-status` shape in `features/erp/api.ts`); Vitest green: 39 files / 350 tests, lint, tsc, build pass
- **Done in:** -
- **Notes:** Backend items come from SHARED S-06 (canonical layer and ERP adapter a, erp_type per tenant, status in CONTRACTS h). Mocks come first; the live indicator goes live only after S-06 a lands (see Handoff blockers). Plan (2026-12-01): piece | runs as | model / effort | branch -- ERP status pill in header + Integration Center ERP card + sync status on approvals and case timeline + MSW + tests | nested session | sonnet / medium | `roop/R-18-erp-indicator--ui` ; run suites | test-runner | haiku / low ; review | reviewer-lite | sonnet / medium. One session because header, approvals and timeline share the ERP status hook. Status review (2026-12-01): built and merged; only the S-06 a/h contract match is open. Also gated `/integrations` and `/audit` route + nav to the backend ROLE_MATRIX roles (fixes viewers seeing pages they cannot open). reviewer-lite APPROVE, fixes in aa1f4b0.
### R-19: Frontend hosting on Vercel
- **Status:** done
- **Sprint:** S5 (1-7 Dec) | **Est:** 0.5d | **Depends:** R-01
- **Branch:** `roop/R-19-vercel-frontend`
- **Model hint:** sonnet / medium
- **Deliverables:** `frontend/vercel.json` (Vite build, SPA rewrites, security + cache headers); two documented modes: demo (`VITE_API_MOCK=true`, works standalone today) and live (`VITE_API_MOCK=false` + backend URL); README "Deploy on Vercel" section with exact env vars and the backend settings Uday must set (CORS_ALLOWED_ORIGINS, ALLOWED_HOSTS).
- **Acceptance:**
  - [x] `vercel.json` makes deep links (e.g. `/risk/RC-000001`) load instead of 404 - `frontend/vercel.json:7` SPA rewrite (filesystem first, so `/assets/*` and `mockServiceWorker.js` still served); deep-link refresh checked in `vite preview` by the build session
  - [x] Demo mode builds and runs with MSW in a production build (`vite build` + `vite preview`) - `src/main.tsx` starts MSW when `VITE_API_MOCK=true`; preview login admin/demo123 verified by the build session; reviewer build PASS
  - [x] Live mode documented: env vars, backend CORS/hosts, optional `/api` rewrite to the backend - `frontend/README.md` "Deploy on Vercel" (mode table, options a/b, "For Uday" checklist)
  - [x] Build, lint and tests green - build session 2026-12-01: lint, typecheck, vitest 350/350, build PASS; reviewer-lite APPROVE, independent build PASS
- **Done in:** cfa147b
- **Notes:** Added 2026-12-01 at Roop's request (nothing is hosted; U-12 backend hosting is Uday's). Plan: piece | runs as | model / effort | branch -- vercel config + docs + prod-build check | nested session | sonnet / medium | `roop/R-19-vercel-frontend--config`.

### R-20: Calm color pass + keyboard accessibility
- **Status:** done
- **Sprint:** S5 (1-7 Dec) | **Est:** 1d | **Depends:** R-14
- **Branch:** `roop/R-20-calm-a11y`
- **Model hint:** sonnet / medium
- **Deliverables:** neutral UI chrome (sidebar icons, KPI tile icons, cards, tabs) with one brand accent; color reserved for meaning (severity, status, ERP state, deltas, blocked/failed); charts single-hue except severity/status charts; full keyboard use: skip-to-content link, visible focus rings everywhere, logical tab order, Escape closes dialogs/menus, arrow keys in tabs/menus, keyboard-operable lifecycle board/checklist and capability controls, no keyboard traps; WCAG 2.1 AA contrast.
- **Acceptance:**
  - [x] Non-semantic decoration uses neutral tones; color appears only where the user must notice something (severity, status, alerts) - `nav.ts` per-item tones removed, `SidebarNav` neutral tiles with one indigo accent, semantic severity/status tokens in `index.css`; reviewer-lite APPROVE (3 Dec); preview checked
  - [x] Every interactive element is reachable and operable by keyboard with a visible focus ring; skip link works - skip link to `<main id="main">` in `AppShell.tsx`, `RouteAnnouncer.tsx`; tests "tab order starts: skip link -> nav -> header controls -> main", "skip link moves focus to main"; no positive tabIndex (asserted)
  - [x] Dialogs trap focus and return it on close; Escape closes dialogs and menus - Radix Dialog/Sheet; tests "dialog traps focus, closes on Escape and returns focus to its trigger", "user menu opens with Enter and closes with Escape"
  - [x] Vitest keyboard tests (tab order on shell, skip link, dialog focus) and an axe check on main pages; build, lint, tests green - `src/test/a11y.test.tsx` (vitest-axe on Overview, Risk, Lifecycle, AI Usage), token contrast test; test-runner 3 Dec: lint, typecheck, 362/362, build PASS; colors session after contrast fix 374/374
- **Done in:** 0fbd8b2
- **Notes:** Roop 2026-12-01: "many colors might distract users; show color only where they need to see concerns; add keyboard accessibility." Keep v3 layout and light sidebar; not the flat v2 (rejected as too basic). Plan: piece | runs as | model / effort | branch -- calm colors (tokens, components/ui, SidebarNav/nav icons, KPI tiles, chart palettes) | nested session | sonnet / medium | `roop/R-20-calm-a11y--colors` ; keyboard a11y (AppShell skip link, focus mgmt, widgets, tests) | nested session | sonnet / medium | `roop/R-20-calm-a11y--keyboard` ; run suites | test-runner | haiku / low ; review | reviewer-lite | sonnet / medium. Follow-up (BRD V2, approved 4 Dec): WCAG 2.2 AA delta (NFR-05: 24 px targets, focus not obscured, dragging alternative, consistent help, redundant entry, accessible authentication), about 4 h, tracked under R-26 notes / UI_UX_IMPROVEMENT_PLAN.md.

### R-23: Impact chain view on case detail
- **Status:** review
- **Sprint:** S4 (8-14 Dec) | **Est:** 3d | **Depends:** R-22, N-04 (done)
- **Branch:** `roop/R-23-impact-chain`
- **Model hint:** sonnet / medium (UI, serializers, tests); opus / medium only if the chain needs a new model
- **Deliverables:**
  - `GET /risk-cases/{id}/impact-chain` in `backend/apps/portal/` (tenant-scoped, all 4 user roles), built from `RiskCase.impact` and `AffectedPO`; nodes event > supplier > POs > items > plants/locations > customer orders, each with exposure. Missing data is stated per node, never invented.
  - Chain component on `pages/RiskCaseDetail.tsx`: keyboard-navigable tree (arrow keys, Enter to expand), text alternative for the exposure figures, MSW handler matching the contract.
  - Seed check: if customer-order data is absent in the seed, show "not in ERP data" and record the gap in Notes.
- **Acceptance:**
  - [ ] Shape matches API_CONTRACT_CHANGES.md as signed in CONTRACTS
  - [x] Foreign or unknown case id returns the same 404 (NFR-01); pytest names recorded - `test_foreign_id_same_404_as_unknown` (see Notes)
  - [x] Exposure per node sums to the case exposure, or the gap is shown - `test_totals_match`, `test_totals_gap`; EVENT/SUPPLIER roll up from POs (2780a71); UI `chain-gap` note
  - [x] Vitest for expand/collapse and keyboard use; axe clean on the page - `ImpactChain.test.tsx` keyboard tree, single tab stop incl. supplier row, axe; `realContract` on `real-impact-chain.json` (23e1d97)
  - [x] Screenshot saved at `docs/evidence/impact-chain.png` (mock mode, RC-000045, 4 Dec)
- **Done in:** -
- **Notes:** Implements FR-03. Started 2026-12-04 against the draft endpoint (API_CONTRACT_CHANGES.md section A, PROPOSED - pending Nikhil + Uday sign-off). Plan: piece | runs as | model / effort | branch -- portal read API + pytest | nested session | sonnet / medium | `roop/R-23-impact-chain--api` ; chain component + MSW + Vitest/axe | nested session | sonnet / medium | `roop/R-23-impact-chain--ui` ; run suites | test-runner | haiku / low ; review | reviewer-lite | sonnet / medium. Cut-down version: read API plus one component reusing case-detail data. Progress 4 Dec: API (`backend/apps/portal/impact_chain.py`) and UI (`ImpactTree.tsx`) merged on the task branch; pytest incl. `test_foreign_id_same_404_as_unknown`, `test_every_user_role_can_read`, `test_customer_orders_unavailable`, `test_totals_match`, `test_totals_gap`, `test_query_count_bounded`; Vitest keyboard tree + axe + `realContract` on `real-impact-chain.json`. Seed check: no customer-order (or plant) data in the ERP model, so that level returns `available: false` and the UI shows "Not in ERP data" (moved to 2027, R27-13). Response adds `link_id`, `missing[]`, `exposure_check{matches,node_sum,gap}` beyond the draft section A; spec updated in docs/proposals API_CONTRACT_CHANGES.md section A. Blocker: section A still needs Nikhil + Uday sign-off (with R-22), so the first acceptance box stays open.


### R-24: My work inbox, saved views, guided empty states
- **Status:** review
- **Sprint:** S5 (15-20 Dec) | **Est:** 2.5d | **Depends:** R-22, R-23 (shell), N-16 (documents, for the expiry feed)
- **Branch:** `roop/R-24-my-work`
- **Model hint:** sonnet / medium
- **Deliverables:**
  - `GET /me/work` in `apps/portal`: cases awaiting the user, approvals (managers), documents expiring within 30 days, alerts. Role-aware; tenant-scoped.
  - "My work" page and nav entry.
  - Saved views (filter presets) on Suppliers, Risk and Lifecycle tables. Decision first: browser storage only (no contract) or a server `SavedView`; default is browser storage.
  - Shared `EmptyState` component with a next action, used on every list page.
- **Acceptance:**
  - [x] Inbox shows only the signed-in user's role-relevant items; a VIEWER sees no approval items
  - [x] Expiring-document item appears at 30 days and not at 31
  - [x] Saved view can be saved, applied and deleted; survives reload
  - [ ] Empty states checked on each list page with an empty tenant
  - [x] Vitest + axe; screenshots in `docs/evidence/`
- **Done in:** -
- **Notes:** 30 Dec: boxes ticked from tests and `docs/evidence/R-24/`; empty-tenant box open (checked with mock data, no empty tenant tried). 28 Dec: moved to `review` (reviewer APPROVE; 762 frontend and 54 portal tests pass). Left before `done`: `GET /me/work-items` sign-off in CONTRACTS (Nikhil, Uday), empty-tenant check on the remaining list views, ISO dates in item titles, tick boxes (evidence in `docs/evidence/R-24/`). Implements FR-10, FR-11, FR-13, light FR-09. First item to cut. FR-12 (command bar) is 2027.


### R-25: Supplier 360 page and visual regression baseline
- **Status:** review
- **Sprint:** S5 (15-20 Dec) | **Est:** 14h (FR-22 8 h, NFR-09 6 h) | **Depends:** R-20
- **Priority:** Should; first Should to drop at the 10 Dec freeze
- **Branch:** `roop/R-25-supplier-360`
- **Model hint:** sonnet / medium
- **Deliverables:**
  - Supplier 360 page (FR-22): profile, risk score and factors (when FR-04 exists, else a stated gap), open POs and exposure, cases and disruption history, lifecycle stage and documents, scorecard and audit trail. Reuses existing APIs (`portal/views.py:120-141`); sections lacking data say so; tenant-scoped.
  - Visual regression baseline (NFR-09): Playwright screenshot comparison (dev dependency only, no new UI library) for main screens, light and dark, 1440 px and 375 px.
- **Acceptance:**
  - [x] Page opens from the supplier list; sections without data state it
  - [x] Foreign or unknown supplier id returns the same 404 (NFR-01)
  - [x] Vitest and axe clean on the page; keyboard reachable
  - [x] Baseline screenshots committed; diff run passes locally or in CI
- **Done in:** -
- **Notes:** 30 Dec: reviewer APPROVE; page and Playwright baseline (64 pictures, installed Edge, Windows only, not run in CI; `npm run test:visual`). axe test has contrast off (covered by the token contrast test). Run `npm ci` in existing checkouts. Implements FR-22 and NFR-09. Advisor estimate; Roop confirms by 6 Dec.

### R-26: December enhancement plan (BRD V2 review package)
- **Status:** review
- **Sprint:** S4 (3-6 Dec) | **Est:** 1d | **Depends:** -
- **Branch:** `roop/R-26-enhancement-plan`
- **Model hint:** opus / medium (advisor), sonnet / medium (research and writing subagents)
- **Deliverables:** `docs/proposals/2026-12-enhancement/` covering BRD V2 (FR-01..22, NFR-01..10), the V1-to-V2 change log, competitor and 3-way benchmark, gap analysis, HLD/LLD, API and data model changes, UI/UX plan with screenshots, traceability matrix, task proposals, critical path, test plan, risk register, feasibility, demo script v2, Marketplace checklist, TAM/SAM/SOM, 2027 roadmap and executive summary.
- **Acceptance:**
  - [x] Every V1 statement verified against `collaboration` 325a7f3 (`_research/06_v1_verification.md`)
  - [x] Review decisions RD-01..RD-13 applied (`BRD_V1_V2_CHANGELOG.md`, 53 rows)
  - [x] Cross-document consistency check passed after fixes (reviewer-lite, 4 Dec)
  - [x] Plan approved by Roop (4 Dec)
  - [ ] Nikhil and Uday confirm their parts (D1-D12, task blocks, CONTRACTS sign-off)
- **Done in:** -
- **Notes:** Approved by Roop on 4 Dec 2026. Cross-team items stay PROPOSED until Nikhil and Uday confirm. Proposed deltas to Roop's own tasks: R-20 WCAG 2.2 AA follow-up (NFR-05), R-21 adds the reconciliation report UI (FR-21), R-19 adds the kiosk judge user doc (NFR-10). Key finding: ERP execution is stubbed at baseline (`StubExecutionTrigger`), so U-10 heads the critical path.

### R-27: WCAG 2.2 AA upgrade and UI review fixes
- **Status:** done
- **Sprint:** S4 (4-9 Dec) | **Est:** 3.5d | **Depends:** R-20, R-23
- **Branch:** `roop/R-27-ui-fixes-wcag22`
- **Model hint:** sonnet / medium
- **Deliverables:** NFR-05 WCAG 2.2 AA delta (24x24 px targets 2.5.8, focus not obscured 2.4.11, dragging alternative 2.5.7, consistent help 3.2.6, redundant entry 3.3.7, accessible authentication 3.3.8) and the no-backend items from UI_UX_IMPROVEMENT_PLAN.md section 8: auto-select first case in Approvals/Recommendations (#1), mobile case cards below 640 px (#3), real links in rows + `Table.tsx` scroll-region a11y (#4), Overview KPI order/links and suppressed low-base deltas (#5), case detail compact stepper + sticky action bar (#7), login demo hint behind an env flag (#9), standard error/retry with MSW 500 tests on 3 main pages (#10).
- **Acceptance:**
  - [x] Interactive targets >= 24x24 px or spaced per 2.5.8; focused elements never hidden behind the sticky header; tests or documented manual checks for each 2.2 criterion - `src/test/wcag22.test.tsx`, `index.css` scroll-padding, `CaseActionBar.tsx`, README WCAG 2.2 table
  - [x] Approvals and Recommendations open with the first case selected; selection kept in the URL - `R27Pages.test.tsx` "writes the first waiting case into the URL", "keeps an explicit ?case"
  - [x] Risk list shows cards below 640 px with no horizontal page scroll; rows are real links reachable by keyboard - `CaseCardList.tsx`, `CaseTable.tsx`, `SupplierTable.tsx`; tests "below 640px renders one link card per case", "supplier rows are real links"
  - [x] Overview deltas hidden or labelled when the base is too small; KPIs link to their lists - `format.ts` trendDelta (MIN_DELTA_BASE=5) unit tests; `KpiCard.tsx` `to` links
  - [x] Login demo hint only when `VITE_DEMO_HINT=true`; error states share one pattern with Retry; MSW 500 tests on Overview, Risk, Suppliers - `config.ts` parseDemoHint; `ErrorState` with onRetry; MSW 500 tests in ExecutiveOverview/OverviewWidgets/RiskInbox/SupplierIntelligence tests
  - [x] Lint, typecheck, full tests, build green; axe clean on main pages - combined branch 403/403 after the erp sync timing-flake fix (f911550); lint, typecheck, build PASS; reviewer-lite APPROVE (4 Dec)
- **Done in:** c824aa1
- **Notes:** From BRD V2 (approved 4 Dec). Plan: piece | runs as | model / effort | branch -- a11y + components (WCAG 2.2 delta, Table.tsx, SupplierTable links, login hint, error/retry standard) | nested session | sonnet / medium | `roop/R-27-ui-fixes-wcag22--a11y` ; pages (approvals/recommendations auto-select, risk mobile cards + row links, overview KPIs, case detail stepper + sticky bar) | nested session | sonnet / medium | `roop/R-27-ui-fixes-wcag22--pages` ; run suites | test-runner | haiku / low ; review | reviewer-lite | sonnet / medium. Deferred to R-24 (cut candidate): nav count badges (#6), risk default sort (#8); item #2 waits on U-11 retry.

### R-28: Frontend for BRD V2 backend features on mocks
- **Status:** review
- **Sprint:** S4 (4-10 Dec) | **Est:** 3d | **Depends:** R-27, R-22 (draft)
- **Branch:** `roop/R-28-v2-frontend-mocks`
- **Model hint:** sonnet / medium
- **Deliverables:** frontend on MSW mocks, built to `docs/proposals/2026-12-enhancement/API_CONTRACT_CHANGES.md` (PROPOSED, pending Nikhil + Uday sign-off):
  - FR-04 supplier risk score panel: score, 5 factors with weight, value, evidence coverage, missing inputs, formula version, "insufficient evidence" state (section B). Score history sparkline (C). Admin risk-weights form in Settings: sum 100, validation, audited (N).
  - FR-09 minimal lifecycle qualify/activate: request a stage move, approve or reject by allowed role, refused when documents are invalid (J).
  - FR-21 execution verification badge (VERIFIED / MISMATCH / PENDING) on execution rows (K), and a reconciliation report page for ADMIN and PROCUREMENT_MANAGER (L).
- **Acceptance:**
  - [x] Risk score panel shows all factors, coverage and the insufficient-evidence state; weights form rejects sums other than 100; ADMIN-only edit - `RiskScorePanel.tsx`, risk-weights tab; tests incl. "PUT with a bad sum", "procurement manager sees it read-only", "viewer gets a 403 state"; never-computed case and section E list fields (e990b45)
  - [x] Lifecycle qualify/activate request and approve flow works on mocks; invalid documents refuse the move with a reason; role gating - `stageRequests.test.tsx` (14 tests), 422 BUSINESS_RULE with failing documents, requester cannot self-approve, paginated list (4200ee8)
  - [x] Verification badge on executions; reconciliation page lists drift items with filters; role gating - `VerificationBadge`, `/reconciliation` (ADMIN, PROCUREMENT_MANAGER), server-side filters + pagination, 409 on run in flight, 401 via protectedRoute (72b18d3)
  - [x] MSW handlers mirror the spec exactly; Vitest + axe for each feature; lint, typecheck, tests, build green - review deviations fixed; combined branch 0ba96e5: lint, typecheck, 453/453 tests, build PASS (4 Dec)
- **Done in:** -
- **Notes:** Roop 4 Dec: "frontend with mock for now is enough". Real APIs come later from N-17, N-16, U-10/U-11 once R-22 and the proposal sections are signed. Plan: piece | runs as | model / effort | branch -- risk score + weights | nested session | sonnet / medium | `roop/R-28-v2-frontend-mocks--risk` ; lifecycle qualify/activate | nested session | sonnet / medium | `roop/R-28-v2-frontend-mocks--lifecycle` ; verification badge + reconciliation page | nested session | sonnet / medium | `roop/R-28-v2-frontend-mocks--recon` ; run suites | test-runner | haiku / low ; review | reviewer-lite | sonnet / medium. Status review (4 Dec): built and green on mocks; done once the PROPOSED sections B, C, E, J, K, L, N are signed by Nikhil and Uday and the real endpoints (N-17, N-16, U-10/U-11) replace the mocks. Extra field kept beyond spec L: drift item `status` OPEN/RESOLVED (added to the proposal).

### R-32: Guided product tour and in-page help
- **Status:** review
- **Sprint:** S4 (8-10 Dec) | **Est:** 1d | **Depends:** R-29, R-30, R-31
- **Branch:** `roop/R-32-guided-tour`
- **Model hint:** sonnet / medium
- **Deliverables:** 3D animated guide bot (procedural three.js + @react-three/fiber, lazy-loaded only when the tour opens, still SVG bot for reduced motion / no WebGL) that reads each step aloud with the Web Speech API (Play/Pause, Replay, Mute, Auto-play, captions always shown, auto-advance on utterance end, prefs remembered, "Start guided tour" click starts speech); first-login guided tour (6-8 steps: Overview, simulate disruption, case + impact chain + AI evidence, approve, verification badge, Reconciliation, AI Usage budget, Lifecycle) built with existing Radix components, no new library; skippable, restartable from user menu (Help > Restart tour), keyboard operable, remembered per user; a "?" page-help popover in the same place on every page (one line purpose + key action); optional demo banner behind `VITE_DEMO_BANNER`.
- **Acceptance:**
  - [x] Tour starts once on first login, can be skipped, resumed and restarted; state persisted per user
  - [x] Each step highlights its target, works with hash routing, and handles a missing target without breaking
  - [ ] Keyboard: Next/Back/Escape, focus trapped in the step and returned after; WCAG 2.2 AA (consistent help 3.2.6, focus not obscured)
  - [x] Page help on every main page in the same position; tests + axe; lint, typecheck, build green; checked at 1366/1440/1920/2560/375
- **Done in:** -
- **Notes:** 30 Dec: open: WCAG 2.4.11 focus not obscured not checked (`docs/evidence/R-32/`). Roop 8 Dec approved. Branch based on the combined R-29 + R-30 + R-31 preview (ea93930), so it merges after them. Roop approved three + @react-three/fiber on 8 Dec (bot + voice scope added). Plan: piece | runs as | model / effort | branch -- tour + help | nested session | sonnet / medium | `roop/R-32-guided-tour--tour`.

### R-33: Advanced sidebar (test version, behind a toggle)
- **Status:** review
- **Sprint:** S4 (8-10 Dec) | **Est:** 1d | **Depends:** R-32
- **Branch:** `roop/R-33-sidebar-v2-test`
- **Model hint:** sonnet / medium
- **Deliverables:** new `SidebarNavV2` as an experimental test version, switchable at runtime (user menu "Try new sidebar" toggle, remembered per user; default off) and by `VITE_SIDEBAR_V2=true`: depth styling (frosted panel, layered shadow, hover lift, animated active pill), collapsible groups, "Find a page" filter, count badges, pinned favourites, collapsed rail with tooltips and group fly-outs, bottom user card with quick links and EasyStepIn branding; reduced-motion safe; WCAG 2.2 AA.
- **Acceptance:**
  - [x] Toggle switches between current and V2 sidebar instantly without reload; choice persisted
  - [x] V2: groups collapse, filter finds pages, pins persist, badges show mock counts, rail fly-outs work by keyboard
  - [x] Existing sidebar tests unchanged and green; new V2 tests + axe; checked at 1366/1440/1920/2560/375
- **Done in:** -
- **Notes:** 30 Dec: boxes ticked from tests and `docs/evidence/R-33/`. Roop 8 Dec: "make it test version" (asked for a 3D / advanced sidebar; advanced depth styling chosen over a literal 3D object for usability). Plan: piece | runs as | model / effort | branch -- sidebar V2 | nested session | sonnet / medium | `--v2`. Built 7 Dec on `--v2`: all 559 tests, lint, typecheck, build green. Toggle: user menu or VITE_SIDEBAR_V2=true. Visual check only at ~800/1440/375 drawer; 1366/1920/2560 not checked.

### R-29: EasyStepIn branding ("SupplyGuard AI by EasyStepIn")
- **Status:** review
- **Sprint:** S4 (7-9 Dec) | **Est:** 1d | **Depends:** R-27
- **Branch:** `roop/R-29-easystepin-branding`
- **Model hint:** sonnet / medium
- **Deliverables:** EasyStepIn official logo (downloaded from easystepin.com with Roop's approval, 7 Dec) in sidebar header, login and favicon; product name stays "SupplyGuard AI" with "by EasyStepIn"; palette moves to EasyStepIn blue #0F52BA (primary) with lime #ACDC04 as a sparing accent, keeping the calm v3.1 rule (colour only for meaning); font Outfit; DESIGN_DIRECTION.md updated.
- **Acceptance:**
  - [x] Logo shows in the expanded sidebar, the login page and the browser tab; a square "esi" emblem is used when the sidebar is collapsed
  - [x] "SupplyGuard AI by EasyStepIn" on login and sidebar; footer or about line credits EasyStepIn
  - [x] Primary blue and lime tokens in light and dark mode pass WCAG 2.2 AA contrast (token contrast test updated)
  - [ ] Outfit font loaded; no layout breaks at 1440 px and 375 px; lint, typecheck, tests, build green; axe clean
- **Done in:** -
- **Notes:** 30 Dec: code is in `collaboration`; open: the last box needs a fully clean axe run (one finding left on the impact tree). Brand source: easystepin.com (primary rgb 15,82,186 = #0F52BA; accent rgb 172,220,4 = #ACDC04; font Outfit). Logo file `easystepin-01-blue-1-1-1.png` (5396x2263) is the registered EasyStepIn logo; it is resized for the web. Plan: piece | runs as | model / effort | branch -- branding | nested session | sonnet / medium | `roop/R-29-easystepin-branding--brand` ; tests | test-runner | haiku / low ; review | reviewer-lite | sonnet / medium.

### R-31: Hash routing for the whole app
- **Status:** review
- **Sprint:** S4 (7-8 Dec) | **Est:** 0.5d | **Depends:** R-19
- **Branch:** `roop/R-31-hash-routing`
- **Model hint:** sonnet / medium
- **Deliverables:** switch the SPA from browser history routing to hash routing (`/#/risk/RC-000045`) for every route: router config, all internal links and redirects (including the R-14 `/agents/*` legacy redirects and query strings like `?case=`), auth redirect after login, 404 page, deep links and refresh. Old path URLs (`/risk?case=...`) still land on the right hash route. Static-hosting friendly (Vercel rewrite no longer required for deep links; keep `vercel.json` valid).
- **Acceptance:**
  - [x] Every route works as `/#/...` including refresh and back/forward; query strings preserved
  - [x] Legacy path URLs and `/agents/*` redirect to the matching hash route with query string
  - [x] No raw `<a href="/...">` internal links remain (lint rule or test guards it)
  - [x] Login redirect returns to the requested hash route; tests updated; lint, typecheck, tests, build green
- **Done in:** -
- **Notes:** 30 Dec: all boxes proven (`docs/evidence/R-31/`, `noRawHref` test). Roop 7 Dec: "make it # routing, entire application". Plan: piece | runs as | model / effort | branch -- hash routing | nested session | sonnet / medium | `roop/R-31-hash-routing--router` ; tests | test-runner | haiku / low ; review | reviewer-lite | sonnet / medium. R-29/R-30 sessions told to use Link only.

### R-30: Enterprise polish - no card gaps, richer pages, big-screen layouts
- **Status:** in-progress
- **Sprint:** S4 (7-10 Dec) | **Est:** 2.5d | **Depends:** R-28 (R-29 merges alongside)
- **Branch:** `roop/R-30-enterprise-polish`
- **Model hint:** sonnet / medium (uses frontend-design, ui-ux-pro-max, design:design-critique skills)
- **Deliverables:** fix the card gaps found on 7 Dec (Overview, case detail, AI Usage, Lifecycle, Supplier detail, Integration Center, What-if: stretched cards with empty space, orphan cards in a last grid row); richer enterprise page design (page headers with context and actions, consistent card anatomy, dense professional tables, meaningful empty states); layouts verified at 100% zoom at 1366, 1440, 1920 and 2560 px wide plus 375 px.
- **Acceptance:**
  - [ ] No card has more than 24 px of unintended empty space and no grid leaves an orphan card at 1366, 1440, 1920 or 2560 px (Vitest layout checks where possible; advisor visual check)
  - [ ] Every page has a consistent header (title, context line, primary action) and consistent card anatomy
  - [x] Tables are dense and readable (sticky header, aligned numbers, row hover, truncation with tooltip)
  - [x] Large screens use the space well (no over-stretched lines; grids add columns instead of stretching)
  - [ ] Lint, typecheck, tests, build green; axe clean; WCAG 2.2 AA kept
- **Done in:** -
- **Notes:** 30 Dec (later): Supplier 360 gaps and line length fixed (81c3d0f); table and large-screen boxes ticked. Only What-if and Billing card gaps wait for Roop; card anatomy not measured; impact tree axe finding. 30 Dec: in `collaboration` but not met: stretched cards on What-if and Billing (Roop design call), Supplier detail replaced by R-25 and not re-measured, row heights outside v4, line length not judged (`docs/evidence/R-30/`). Roop 7 Dec: "some pages have gaps in cards; login and a few pages very basic; make it a rich enterprise-level application; test at 100% window size and on big screens". Login and branding are in R-29. Plan: piece | runs as | model / effort | branch -- Overview, Supplier detail, Case detail | nested session | sonnet / medium | `--insight` ; AI Usage, Lifecycle, Integration, What-if, Reconciliation | nested session | sonnet / medium | `--admin` ; Risk list, Suppliers list, Approvals, Recommendations, Audit, Settings, Profile + shared PageHeader | nested session | sonnet / medium | `--lists` ; tests | test-runner | haiku / low ; design review | design:design-critique + reviewer-lite.

### R-34: Visual excellence - design system v4 and page polish
- **Status:** review
- **Sprint:** S5 (22-26 Dec) | **Est:** 2d | **Depends:** R-27
- **Branch:** `roop/R-34-visual-excellence`
- **Model hint:** sonnet / medium
- **Deliverables:** design system v4 per `docs/DESIGN_DIRECTION.md` (tokens, type scale, radius, depth, motion, self-hosted fonts); one shared version of every repeated component (page header, stat strip, chart card, tabs, segmented control, pagination, stage rail); restyled app shell and all screens; loading, empty, error and success states; motion with reduced-motion support; layout fixed at every width. Frontend only: no API, route, role or business-logic change.
- **Acceptance:**
  - [x] v4 tokens are the only colour source: no raw palette classes or hex colours in `src/components`, `src/features`, `src/layout`, `src/pages` (guard test); fonts self-hosted, no Google Fonts request
  - [ ] One of each shared component; the duplicate page headers, stat cards, chart cards and paginations are deleted
  - [ ] Roop approved the pilot (app shell + Overview, before/after screenshots) before the other pages were restyled
  - [ ] Every screen follows v4; before/after screenshots checked at 1440 light, 1440 dark and 375
  - [ ] No horizontal page scroll, clipped content, card overflow or empty chart at 375, 768, 1366, 1440, 1920 and 2560 px (measured by script)
  - [ ] WCAG 2.2 AA kept: axe tests green, contrast test covers the new tokens, visible focus, 24 px minimum targets, reduced motion respected
  - [ ] No functionality removed: routes, roles, API calls, test ids and tour anchors unchanged; existing tests green (only style assertions updated)
  - [x] `python scripts/run_checks.py` green
- **Done in:** -
- **Notes:** 30 Dec: `run_checks.py` green in the auto-merge gate (1593 backend, 788 frontend tests). Open: pilot approval (Roop), no before pictures, impact tree axe finding, shared-component and no-removal boxes not audited. 28 Dec: security review of approvals APPROVE (8b9e2fb); browser smoke test passed (24 routes, light/dark, 1440/375, mock, admin). Moved to `review`. Left before `done`: measured width/dark/axe pass and evidence, contrast test, tick boxes, delete `docs/design/r34/`. Roop 22 Dec: "Frontend UI/UX modernization & visual excellence" brief (elevate the existing identity, no random redesign, no removed features, no unnecessary dependencies). Audit 22 Dec found: page scrolls sideways at 375 px on AI Usage, Integrations, Lifecycle, What-if, Settings and Recommendations (60-column grid); "Suppliers by category" chart renders blank; 4 page headers, 5 stat cards, 4 paginations; muddy status tints; Google Fonts load late. Visual reference while building: `docs/design/r34/`. Plan: piece | runs as | model / effort | branch -- tokens, fonts, shared components, then duplicates + dialogs + forms + grid fix | nested session | sonnet / medium | `--foundation` ; app shell + Overview (pilot) | nested session | sonnet / medium | `--pilot` ; STOP: Roop approves the pilot ; risk list, case detail, approvals, recommendations, what-if | nested session | sonnet / medium | `--risk` ; suppliers, supplier detail, lifecycle, integrations, audit, reconciliation, AI usage, settings, profile, login, 404 | nested session | sonnet / medium | `--suppliers-admin` ; all suites | subagent test-runner | haiku / low | - ; review | subagent reviewer-lite | sonnet / medium | -. Findings 22 Dec to carry into the page pieces: (1) the real `GET /dashboard/summary` returns new cases and new exposure per day for 30 days, not running totals, so nothing may say "since <date>"; the pilot fixes the Overview. (2) The backend counts REJECTED as open (`backend/apps/portal/views.py` CLOSED_STATES), the Overview charts do not (`src/lib/overviewStats.ts`); not changed, Roop decides. (3) Lifecycle, Scorecard, AI usage and Billing pass skeletons as `StatStrip` values; use `loading={n}` so `aria-busy` returns. (4) Money assertions in the ImpactChain and RiskCaseDetail tests are substring matches now; anchor them. (5) Stale `gridFill` comment in `UsageTab.tsx`. (6) `features/approvals` changes need the `reviewer` subagent before done. (7) Final pass once against the real backend, not only the mock. Update 23 Dec: first real-backend trial done for all pages, results are in `docs/design/r34/PAGES.md`; repeat it after the page pieces. `reviewer-lite` on pilot rounds 2 to 4: APPROVE with minor findings, fixed in round 5 (merged as f2780ca, checked against the real backend). It asked for the `reviewer` subagent because the approvals link and badge changed: run that once over all approvals changes before done. Mock mode only: "Recovered value" stays fixed when a case recovers. Roop, 23 Dec, asked "Roll this look out to the other pages?", answered "continue where you have been left from..."; taken as the go-ahead for the roll-out. The page pieces are built in three rounds (section 0 of PAGES.md), with a stop after the first page of each. Remaining: `--risk`, `--suppliers-admin`, final checks at all widths, `scripts/run_checks.py`, delete `docs/design/r34/`. 27 Dec, Roop asked to finish all pending tasks in parallel. Plan: piece | runs as | model / effort | branch -- R-34 round 3 risk pages | nested session | sonnet / medium | `--risk-r3` ; R-34 round 3 admin pages | nested session | sonnet / medium | `--admin-r3` ; R-24 part 1 (GET /me/work + My work page) | nested session | sonnet / medium | `roop/R-24-my-work--part1` ; R-25 part 1 (Supplier 360) | nested session | sonnet / medium | `roop/R-25-supplier-360--page` ; R-29..R-33 acceptance check, contract blockers | subagent investigator | haiku / low | - . Held until round 3 merges: R-24 saved views and empty states, R-25 screenshots, measured pass at all widths, approvals review, run_checks.
