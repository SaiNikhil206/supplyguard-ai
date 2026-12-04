# SupplyGuard AI - Enhancement BRD V2 (December 2026)

Status: PROPOSED - review only, not approved (planning approval pending)
Updated 2026-12-04 for BRD V2 (FR-07 set to Should, cut candidate, aligned with FR-10)
Baseline: origin/collaboration @ 325a7f3ca311e5073ba04010eba6defd7822b10f (verified 2026-12-04)
Revises: BRD V1 draft (Claude Doc, 2026-12-03) and docs/BRD_HLD_LLD.md requirements

Review date 2026-12-04. Cross-team items need Nikhil and/or Uday to confirm. Every change from V1 is listed in `BRD_V1_V2_CHANGELOG.md`. Evidence references are repo paths at the baseline (`file:line`).

## 1. Purpose and fixed dates

Purpose: close the gap between the built core (event, impact, AI analysis, approval, audit) and a hosted, demo-ready, submission-ready product whose approved change is really written to the (mock) ERP and verified.

Dates are fixed and confirmed (RD-13):

| Gate | Date | Meaning |
|---|---|---|
| R-22 sign-off | 6 Dec | CONTRACTS 11-16 accepted by Nikhil and Uday |
| Scope freeze | 10 Dec | Part B and cut candidates decided (D7) |
| Feature stop | 20 Dec | No new features after this date |
| Demo URL live | 24 Dec | Hosted frontend and backend |
| Package ready | about 29 Dec | Marketplace package, video, rehearsals done |
| Deadline | 31 Dec | Submit |

## 2. Current state, verified (baseline 325a7f3)

| Area | Status | Evidence |
|---|---|---|
| Detect, case, AI analysis, state machine, approvals, audit | Real | `backend/apps/workflow/services.py`, `apps/integrations/risk_cases.py`; 55 governance tests, `docs/TEST_REPORT.md:7` |
| ERP execution | **Stubbed** | Default `StubExecutionTrigger` only logs and audits `execution.dispatch_stubbed` (`workflow/hooks.py:73-90`, `config/settings.py:209-211`); case stays EXECUTING. No Boomi `SG_Execute_Approved_Action` exists (`boomi/processes`: four `SG_Get_*` read specs). U-10 and U-11 are `todo`, no boxes ticked |
| Execution result callback | Real, trusts a Boolean | `apps/integrations/executions.py:78-108`; SUCCEEDED without `verified:true` becomes FAILED. No VERIFIED or MISMATCH state (`core/models/cases.py:346`) |
| Retry | Service only | `retry_execution()` at `workflow/services.py:411`; no route; frontend notes the gap (`frontend/src/api/approvals.ts:46-53`) |
| Mock ERP idempotency | Real, tested | `mock-erp/app/main.py:194-240`: header required, replay, 409 KEY_REUSED and IN_FLIGHT; tests in `mock-erp/tests/test_api.py` |
| Verification, reconciliation | Missing | No `reconcil` or `MISMATCH` hits in `backend`, `mock-erp` |
| Boomi evidence | Reads only | `boomi/TEST_LOG.md:26-29, 39-64` are reads; no PATCH row |
| Integration status | Partly real | Boomi reachability real; no ERP health, no `erp-status` endpoint |
| Mock-only screens (five) | Mock | Lifecycle, AI usage/billing, capability state, ERP status, profile save; no backend apps for them (`backend/apps` has no lifecycle, usage or billing) |
| Supplier risk | One level | `core/models/catalog.py:27` `risk_level`; no supplier score. `intelligence/impact.py:14` scores the case, constant weights |
| Customer orders, plants | No model | No entity in `apps/core/models` |
| Calm palette and keyboard pass | Pending R-20, not merged | Baseline is "violet/indigo" `frontend/src/index.css:7`. Skip link and dark mode exist (`AppShell.tsx:62`, `tailwind.config.js:6`) |
| Hosting | Not deployed | `frontend/vercel.json` only (R-19 done); demo mode is MSW (`VITE_API_MOCK=true`); U-12 `todo` |
| Demo protection | Partial | Auth throttles `settings.py:135-141`; Django `admin/` exposed `config/urls.py:8`; no agent throttle; no kiosk user; no full reset command |
| Tests | Not re-run for V2 | Vitest 350/350 (1 Dec, R-19); backend 1244 passed (`docs/TEST_REPORT.md`), may be stale. No Playwright, no `tests/e2e/` |
| Pending, not baseline | R-20, R-22, S-06 split | R-22 on `origin/roop/R-22-contracts-draft`. Unapproved NIKHIL.md and UDAY.md edits sit only on `--contracts` sub-branch; do not merge |

## 3. Goals and success measures

| Goal | Measure | Target / basis |
|---|---|---|
| G1 Real loop | Approve leads to a real ERP write, verified, on the demo path | 4 scenarios on hosted stack; mock deploy is fallback only |
| G2 No mock-only screen on the demo path | Screens using MSW-only routes | 0 by 24 Dec |
| G3 Explainable impact | Case shows supplier, POs, items, locations with exposure per node | All seeded cases; customer orders "not available" |
| G4 Governed writes | Unapproved ERP writes; duplicate writes | 0 and 0 (tested); AI budget stop tested (N-15) |
| G5 Trustworthy supplier risk | Deterministic score with evidence coverage | Same input gives same score; coverage shown |
| G6 Hosted, reproducible, protected | HTTPS demo, reset, NFR-10 checks | Live 24 Dec; reset under 2 min |
| G7 Submission | Package, video, two timed rehearsals | About 29 Dec; submit by 31 Dec |

Latency targets (event to case under 10 s, analysis under 60 s) are targets, unmeasured until N-14 (`todo`).

## 4. Scope

### Part A - December 2026 mandatory (Must)
FR-01 backends for mock-only screens; FR-02 execute and retry; FR-03 impact chain (reduced form); FR-04 supplier risk score; FR-09 minimal lifecycle qualification and activation; FR-14 hosting; FR-15 rehearsal; FR-16 calm UI and keyboard; FR-17 Marketplace package; FR-21 idempotency, verification, reconciliation; NFR-10 demo protection.

### Part B - December Should (only if time allows after the 10 Dec freeze)
FR-05 risk-rising alert; FR-06 single-source flag; FR-07 outcome metrics (cut candidate, rank 3, decided at the 10 Dec freeze); FR-10 inbox (cut candidate, rank 2); FR-11 saved views; FR-13 empty states; FR-18 mock ERP adapter; FR-19 Boomi correlation; FR-22 Supplier 360; FR-09 expiry tasks; NFR-09 visual regression.

### Part C - 2027 enterprise roadmap (Won't for December)
FR-08 automatic approval (RD-01); FR-12 command bar (RD-02); FR-20 supplier self-service, tier-2 mapping, external risk feeds, real SAP connector, production billing (RD-11); customer-order chain (needs an order model, R27); offboarding approval (RD-03); SAP adapter (FR-18 2027 half). Autonomous ERP changes without approval are out in all releases.

## 5. Personas

| Persona | Needs |
|---|---|
| Procurement manager (approver) | Evidence, approve or reject, retry, verification result, reconciliation report |
| Ops manager | Impact chain and exposure per node |
| Category manager | Supplier 360, score with factors, qualification and activation |
| Tenant admin | Risk weights, AI limits and usage, ERP status, audit |
| CIO / integration lead | Hosted stack, Boomi packaging, tenancy and audit assurance |
| Judge (kiosk, read-only) | Safe public demo user |

## 6. Functional requirements

Release: Dec = December 2026. Owners and tasks from `00_scope.md`. "Dep" lists blocking items.

| ID | Requirement | Pri | Rel | Owner / task | Dep |
|---|---|---|---|---|---|
| FR-01 | Backend for the five mock-only screens per CONTRACTS 11-16: lifecycle, AI usage, limits, capability state, billing estimate, ERP status, `PATCH /me` | Must | Dec | Nikhil N-15, N-16; Uday U-13; Roop R-21 | R-22 sign-off |
| FR-02 | Execute the approved ERP change via Boomi; retry failed executions (manager, retryable errors only) | Must | Dec | Uday U-10, U-11 | U-07, N-10; **U-10 currently stubbed** |
| FR-03 | Impact chain: event, supplier, POs, items, locations, exposure per node. Customer orders shown "not available (no model)" | Must (reduced) | Dec | Roop R-23 | R-22 |
| FR-04 | Deterministic supplier risk score 0-100, five factors, configurable weights, evidence coverage, formula version | Must (reduced) | Dec | Nikhil N-17 | N-04 reuse; D10, D11 |
| FR-05 | "Risk rising" alert: +15 points in 30 days or crossing High | Should | Dec | Nikhil N-17 | FR-04 |
| FR-06 | Single-source flag per item and supplier | Should | Dec | Nikhil N-17 | catalog data |
| FR-07 | Decision outcome metrics (RD-07 table) | Should, cut candidate (decided at 10 Dec freeze; aligned with FR-10) | Dec | Nikhil N-18 | FR-02, FR-21 |
| FR-08 | Automation level per tenant | Won't | 2027 | Nikhil + Uday | - |
| FR-09 | Minimal lifecycle: Prospect/Onboarding to Qualified to Active needs recorded approval and valid documents | Must (minimal); expiry tasks Should; offboarding approval 2027 | Dec / 2027 | Nikhil N-16; Roop R-15 follow-up | FR-01, R-22 |
| FR-10 | "My work" inbox | Should, cut candidate | Dec | Roop R-24 | FR-05 and FR-09 expiry feed optional sources |
| FR-11 | Saved views (Suppliers, Risk, Lifecycle) | Should | Dec | Roop R-24 | - |
| FR-12 | Command bar | Won't | 2027 | Roop | - |
| FR-13 | Guided empty states | Should | Dec | Roop R-24 | - |
| FR-14 | Hosted frontend (Vercel) and backend with seed, demo users, reset | Must | Dec | Uday U-12; Roop R-19 | D3, hosting account, Boomi reachability |
| FR-15 | Rehearsal script and video, 4 scenarios | Must | Dec | Roop S-03, R-11, S-05 | FR-02, FR-14 |
| FR-16 | Calm palette and keyboard accessibility | Must | Dec | Roop R-20 | merge |
| FR-17 | Boomi Marketplace candidate package | Must | Dec | Roop R-12, S-05 | built components |
| FR-18 | Canonical ERP layer and adapter port | Should | Dec mock / 2027 SAP | Uday U-14 | - |
| FR-19 | Boomi correlation process | Should | Dec | Nikhil N-08 | D2 |
| FR-20 | Self-service portal, tier-2, external feeds, real SAP, production billing | Won't | 2027 | - | roadmap |
| FR-21 | Idempotency, write-back verification, reconciliation | Must | Dec | Uday U-10/U-11; reconciliation UI Roop (D9) | FR-02 |
| FR-22 | Supplier 360 page | Should | Dec | Roop | existing APIs; FR-04 optional |

### Acceptance criteria

**FR-01** (1) Each of the five mock handlers has a Django route and works with `VITE_API_MOCK=false`. (2) Responses match CONTRACTS 11-16. (3) Each route has a tenancy test and a role test. (4) Billing returns a computed estimate and `invoices: []`.

**FR-02** (1) Approve produces a real PATCH to the mock ERP through a Boomi process; the stub is not the default on the demo path. (2) `POST /executions/{id}/retry` is routed, PROCUREMENT_MANAGER only; non-retryable errors give 409; validation and auth errors never auto-retry. (3) The PO and case timeline update after retry. (4) Audit row per attempt; no secrets in logs. (5) TC-06, TC-07, TC-08 pass. Note: depends on U-10, which is stubbed today; this is the critical path.

**FR-03** (1) Chain shows event, supplier, POs, items, locations, each node opening its record. (2) Exposure totals match the case exposure. (3) Customer-order nodes show "not available (no model)", never invented. (4) Foreign tenant id returns the same response as a missing id.

**FR-04** (1) Score is deterministic: same inputs and weights give the same score; no LLM involved; test with repeated runs. (2) Five factors: delivery performance, disruption history, single-source concentration, geography, quality. (3) Tenant ADMIN sets weights; they must sum to 100, are validated and an audit row is written. (4) Each factor returns evidence coverage (share of required inputs present) and lists missing inputs. (5) Coverage below the threshold (D10) shows "insufficient evidence", not a confident score. (6) Formula version is stored with each score. (7) Score and breakdown appear on supplier detail; the existing case score stays unchanged.

**FR-05** Seeded supplier triggers the flag; it clears when the condition ends; audit row on raise. **FR-06** Flag true when an item has one qualified supplier; shown on supplier and item; count on dashboard.

**FR-07** (Should, cut candidate; decided at the 10 Dec freeze) (1) The eight metrics below are computed per tenant per 30 days, shown on the dashboard and exportable. (2) With n < 5 show "not enough data (n < 5)". (3) Never invented. If cut at freeze, the definitions stay for 2027.

| Metric | Definition |
|---|---|
| Predicted vs actual delay | Absolute error in days per executed recommendation |
| Predicted vs actual cost | Percentage error |
| Recommendation acceptance rate | Approved / decided |
| Time to decision | Case created to decision, median |
| Time to recovery | Case created to RECOVERED, median |
| Exposure protected | Sum of exposure of cases recovered before PO due date |
| Execution success rate | Verified / executed |
| Override rate | Changes requested or rejected / decided |

**FR-09** (1) Prospect/Onboarding to Qualified to Active requires a recorded approval by an allowed role. (2) The move is refused unless required documents are valid. (3) An audit row is written for each move. (4) A move without approval returns an error and changes nothing. (5) Should: tasks 30 days before document expiry. (6) 2027: offboarding approval.

**FR-10** (1) One list of items waiting for me, filter by type, one click to open. (2) Core sources are cases, approvals and failed executions (existing data). (3) Alerts and expiring documents appear only if FR-05 and FR-09 expiry are delivered. (4) Cut at freeze if slippage (rank 2).

**FR-11** Save, rename, delete, default view per user; survives reload. **FR-13** Every list has an empty state with one primary action.

**FR-14** (1) Public HTTPS URL, login works with real APIs. (2) Reset to known seed under 2 minutes. (3) Secrets only in host variables. (4) Mock (MSW) deploy is a fallback only. (5) Meets NFR-10.

**FR-15** Two timed rehearsals under 5 minutes each, on the hosted stack, four scenarios; video recorded; each step has a fallback.

**FR-16** R-20 merged; contrast and a11y tests green. **FR-17** Package matches built components; dry-run checklist complete.

**FR-18** App code calls the canonical API only; mock adapter passes contract tests. **FR-19** A message produces a case through the Boomi process; Django path stays as fallback.

**FR-21** (1) Every ERP write carries an `Idempotency-Key` equal to the execution id; retries reuse it. (2) A duplicate submit with the same key returns the first result and makes no second change. (3) After the write the PO is read back through Boomi and compared field by field to the approved change. (4) Match gives `VERIFIED`; difference gives `MISMATCH`, an alert and an audit row. (5) A scheduled or on-demand job lists drift (missing, partial, changed-after-write); the report is visible to ADMIN and PROCUREMENT_MANAGER. (6) The job never corrects automatically; a fix needs a new approval. (7) An injected mismatch is detected in a test.

**FR-22** One page with profile, risk score and factors, open POs and exposure, cases and disruption history, lifecycle stage and documents, scorecard and audit trail. Reuses existing APIs (`portal/views.py:120-141`); sections lacking data say so. Tenant-scoped.

## 7. Non-functional requirements

| ID | Requirement | Verification |
|---|---|---|
| NFR-01 | Tenancy: tenant only from JWT or API key; all queries filtered; foreign id equals missing id | Tenancy test per new endpoint |
| NFR-02 | Security: role check on every route; no secrets in git or logs; rate limits on auth, simulate and agent calls (agent throttle does not exist yet) | Role-matrix test, secret scan, throttle test |
| NFR-03 | Governance: no ERP write without approval; state change only via `transition()`; audit with correlation id | Governance suite green; audit tests on new writes |
| NFR-04 | AI: schema-validated, fact-checked; missing data stated; usage metered; budget stop before each agent call (no code yet) | Budget-exceeded run makes no agent call; usage row per run |
| NFR-05 | Accessibility WCAG 2.2 AA: contrast, full keyboard, visible focus, chart text alternatives, plus 2.2 criteria: focus not obscured 2.4.11; focus appearance (guidance); dragging alternative 2.5.7; target size at least 24x24 px 2.5.8; consistent help 3.2.6; redundant entry 3.3.7; accessible authentication 3.3.8 | axe (R-20 test), manual keyboard pass, checklist |
| NFR-06 | Performance: dashboard under 2 s on seed; event to case under 10 s; analysis under 60 s; paginated lists | Measured on hosted seed, recorded in TEST_REPORT |
| NFR-07 | Reliability: failure leaves case recoverable with retry; reset under 2 min | Chaos test with `mock-erp/_chaos`; timed reset |
| NFR-08 | Quality: tests with each feature; lint, typecheck, build green; reviewer sign-off | `run_checks.py`; reviewer verdict |
| NFR-09 | Visual regression (Should): baseline for main screens, light and dark, 1440 px and 375 px; Playwright screenshot comparison or equivalent dev dependency; no new UI library. Owner Roop | Baseline committed; diff run passes in CI or locally |
| NFR-10 | Hosted demo protection (Must): seeded demo users, public sign-up off; credentials rotated before the event, never in git; Django admin and admin URLs not exposed or allow-listed; rate limits on auth, simulate, agent; low AI budget caps on demo tenant; synthetic data only; one-command reset under 2 min; backup or redeploy-from-seed; health check and warm-up; read-only kiosk user for judges; secrets in host variables, logs checked for leaks; uptime check during judging | Checklist run on hosted stack on 24 Dec; reset timed; admin URL returns 404/403; kiosk write attempt refused; log grep |

## 8. Business rules preserved

- No ERP write without a recorded approval; approvals are insert-only; only PROCUREMENT_MANAGER decides.
- RiskCase state changes only via `apps.workflow.services.transition()`.
- AI output is schema-validated and fact-checked; estimates and missing data are labelled.
- Tenant never taken from request body or query.
- Audit trail with correlation id for event, recommendation, decision, execution.
- No autonomous purchasing or contracting; no automatic ERP correction by reconciliation.
- Existing CONTRACTS sections 1-10 unchanged; R-22 is additive.

## 9. Assumptions and constraints

- 6 productive hours per member per day; 27 days; team need about 246 h (204 h base + 42 h added Must work for FR-21, FR-09 minimal, FR-04 weights and coverage, NFR-10 and the WCAG 2.2 delta) of 486 h (51%), or of 342 h weekdays-only (72%). The 42 h are advisor estimates; owners confirm by 6 Dec. R-25 (FR-22 + NFR-09, Should) adds 14 h if kept.
- Uday's local Boomi runtime (ESI-PC28) stays online until a hosted runtime or tunnel exists.
- N-15, N-16, U-13, U-14 are accepted by Nikhil and Uday; R-22 merges by 6 Dec.
- Supplier seed lacks quality, lead-time and geography sources (U-03 notes); evidence coverage makes this visible instead of hiding it.
- Market figures are secondary (SAP and Interos from search summaries); none are inputs to requirements.
- No new UI library. Implementation is not approved.

## 10. Critical path and capacity note

Critical path: R-22 sign-off (6 Dec), then **U-10 real execution (stubbed today)**, then U-11 retry, then U-12 hosting, then N-14 e2e, S-04 security, S-03 rehearsals, S-05 submission. Task-file windows: U-10 9-14 Dec, U-11 12-17 Dec. V1 dates (4-10 Dec, 8-13 Dec) are outdated.

Verdict from DELIVERY_FEASIBILITY: **feasible with cuts**. Hours suffice (246 of 486 h; 246 of 342 h, 72%, weekdays-only) but the chain is serial through one person and one local runtime. Because execution is stubbed rather than partly built, and FR-21 adds verification and reconciliation on top, the risk is higher than V1 stated. Expected real-backend demo about 20-22 Dec (about 24 Dec weekdays-only).

Ranked cuts (DELIVERY_FEASIBILITY s8): 0 R-25 (FR-22, NFR-09); 1 N-12; 2 R-24 (FR-10/11/13); 3 N-18 (FR-07); 4 U-14 beyond mock; 5 N-17 reduced; 6 R-23 reduced; 7 N-08; 8 N-16 live backend. FR-21 and FR-09 minimal are Must and are not on the cut list, so a slip in them displaces Should work first.

## 11. Open decisions

| # | Decision | Needed from | By |
|---|---|---|---|
| D1 | Accept S-06 split (N-15, N-16, U-13, U-14); who edits `apps/core` migrations | Nikhil, Uday | 6 Dec |
| D2 | N-08 cross-account Boomi decision | Uday, Nikhil | 8 Dec |
| D3 | Hosted backend provider; reach to Boomi runtime | Uday | 10 Dec |
| D4 | Audit read access for PROCUREMENT_MANAGER | All | 8 Dec |
| D5 | N-12 Data Hub: include or drop | Nikhil | 10 Dec |
| D6 | Approve or discard the unapproved NIKHIL.md and UDAY.md edits on `--contracts` | Nikhil, Uday | 6 Dec |
| D7 | Scope freeze 10 Dec: cut order above; FR-07 and FR-10 cut candidates; R-23, N-17 reduced | Roop + team | 10 Dec |
| D8 | Move S-06 driver from Uday to Nikhil | Uday, Nikhil | 6 Dec |
| D9 | Owner of the reconciliation report UI (R-21 or a small new item) | Roop, Uday | 8 Dec |
| D10 | Evidence-coverage threshold for "insufficient evidence" | Nikhil, Roop | 10 Dec |
| D11 | Default risk weights and data source per factor; N-17 build-order | Nikhil | 10 Dec |
| D12 | Data source and owner for locations in the impact chain; order model for 2027 | Nikhil, Uday | 10 Dec |

## 12. Blockers

| # | Blocker | Affects |
|---|---|---|
| B1 | No Boomi execution process; hosted Django cannot reach Uday's local runtime | FR-02, FR-14, FR-21 |
| B2 | Hosting account not named; Boomi account expiry unconfirmed | FR-14 |
| B3 | R-22 CONTRACTS sign-off pending | FR-01, FR-09 |
| B4 | Supplier seed lacks quality, lead-time, geography | FR-04 |
| B5 | R-20 not merged | FR-16, NFR-05 |
| B6 | Django admin exposed; no agent throttle; no kiosk user | NFR-10 |
| B7 | Flow unavailable (Uday); UI approval stays the demo path | optional |

## 13. Proposed changes to docs/BRD_HLD_LLD.md

| Section | Proposed change |
|---|---|
| 1 Purpose | Add: Dec 2026 release adds verified ERP write-back, supplier-level risk and a minimal lifecycle approval |
| 3 Objectives | Add G1-G7 |
| 4.1 In scope | Add Part A and Part B items; hosted deployment |
| 4.2 Out of scope, line 37 | Change "A production-grade global supplier marketplace or supplier onboarding network" to: "A production-grade global supplier marketplace or external supplier network. Internal lifecycle qualification and activation with recorded approval (FR-09 minimal) is in scope; offboarding approval and the supplier self-service portal are 2027 (FR-20)." Reason: Lifecycle UI and N-16 already implement internal stages |
| 5 Stakeholders | Add CIO / integration lead and kiosk judge |
| 7 Functional requirements | Append FR-01 to FR-22 |
| 8 AI governance | Add budget stop, metering, deterministic scoring with no LLM in the score |
| 9 Non-functional | Replace with NFR-01 to NFR-10 (WCAG 2.2 AA) |
| 11 Assumptions | Add section 9 |
| 12 Acceptance | Add ACs: impact chain, supplier score and coverage, verified write-back and duplicate no-op, reconciliation report, reset under 2 min, keyboard path to approve |
| 15.4 Deployment | Reference hosted stack, `deploy/`, NFR-10 once U-12 lands |
| 16.1 Entities | Reference CONTRACTS 16.1; add verification state, risk-score formula version, weights |
| 17 Open decisions | Close ERP choice (mock); add D1-D12 |
