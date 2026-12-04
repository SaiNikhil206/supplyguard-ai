# Testing and Acceptance Plan

Status: PROPOSED - review only, not approved
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f
Date: 2026-12-03 (deadline 2026-12-31)
Supersedes / revises: `docs/TEST_REPORT.md` (adds levels and TC-20+), `docs/DEMO_SCRIPT.md` (acceptance checklist). TC-01..TC-09 stay as defined in TEST_REPORT; proposed cases start at TC-20.
Updated 2026-12-04 for BRD V2 (adds TC-50..TC-62 for FR-21, FR-04, FR-09 minimal, FR-22, NFR-09, NFR-10, NFR-05 WCAG 2.2; execution is stubbed at baseline so TC-26 and FR-21 cases depend on U-10; entry and exit criteria updated).

## 1. Test levels

| Level | Tool | Where | Run by |
|---|---|---|---|
| Unit | pytest; Vitest | `backend/tests`, `apps/*/tests`, `ai/tests`, `mock-erp/tests`, `data/tests`; `frontend/src/**/__tests__` | `scripts/run_checks.py`, CI |
| API | pytest + DRF client | `backend/tests/test_*api*.py`, `apps/portal/tests` | CI |
| Contract | Vitest with `realContract` fixtures (the same JSON shape as signed CONTRACTS), plus pytest asserting the response keys | `frontend/src/api/__tests__`; proposed fixtures per new endpoint | CI |
| E2E | pytest against the running stack (N-14); optional Playwright | `tests/e2e` (not built) | Nikhil, on hosted stack |
| Boomi manual | `boomi/TEST_LOG.md` row per run: date, process, input, result, latency | manual | Uday (Integration), Nikhil (agents) |
| Accessibility | axe via vitest-axe (R-20 adds `a11y.test.tsx`, `contrast.test.ts`) + WCAG 2.2 AA criterion checklist + manual keyboard pass | `frontend` | Roop |
| Visual check | screenshots of each main page in light theme at 1280 px and 375 px, saved under `docs/evidence/` | manual | Roop |
| Visual regression (NFR-09, Should) | Playwright screenshot comparison (dev dependency, none today), light and dark, 1440 px and 375 px | `frontend` (R-25) | Roop |
| Performance | timed run on seed data, recorded in TEST_LOG | script or manual | Nikhil |

## 2. Existing coverage (from the repo inventory)

| Area | Evidence |
|---|---|
| Backend | 47 test files, about 1060 `def test_` across backend, ai and mock-erp; TEST_REPORT full run 1244 passed, 6 skipped |
| Governance | 55 tests (54 pass, 1 skipped, Postgres-only): approvals, guardrails, audit |
| Frontend | 39 Vitest files; 350 passing at R-19 (2026-12-01) |
| Agents | `ai/tests` eval graders over saved runs; live runs in TEST_LOG; Recovery Planner `assumptions_qualitative` (SUP-2002) known fail |
| Boomi | U-07 four processes PASS 2026-11-30; Event Streams end to end PASS, failure path not run; API Management 401/200/429 PASS |
| Gaps | **ERP execution is stubbed** (`workflow/hooks.py:73`, `settings.py:209`), so no test can show a real ERP write yet (U-10, U-11 `todo`); no verification or reconciliation tests; no Playwright; counts above are not re-run for V2 and may be stale; no `tests/e2e`; no hosted run; Flow spec-only; no live-Boomi tests in CI; TC-01/02/03/07/08/09 belong to N-14; no performance timings; the 6 MSW-only areas not run against Django |

## 3. Proposed test cases

Owner = writer of the test. Auto = automated in CI (yes/no).

| ID | Req | Steps | Data | Expected result | Owner | Auto |
|---|---|---|---|---|---|---|
| TC-20 | FR-01a | GET lifecycle suppliers by stage; POST offboarding twice; PATCH checklist to complete | seed tenant A | stages grouped; second POST 409; completing writes `offboarding.completed` | Nikhil | yes |
| TC-21 | FR-01b | Set tenant monthly token cap low; run analysis | seed case | capability BLOCKED, call refused, audit `analysis.refused`, case ANALYZING | Nikhil | yes |
| TC-22 | FR-01c | Pause then resume capability as ADMIN; as VIEWER | seed | ADMIN ok and audited; VIEWER 403; resume restarts refused cases | Nikhil | yes |
| TC-23 | FR-01d | GET `/admin/billing` as ADMIN; as OPS | seed | amounts match plan + usage; OPS 403 | Roop | yes |
| TC-24 | FR-01e | Post successful and failed execution results; GET erp-status | mock-erp, chaos on | CONNECTED with `last_sync_at`; failure shows sanitised `last_error`; UNKNOWN before data; non-admin sees masked error | Uday | yes |
| TC-25 | FR-01f | PATCH `/me` name, phone; try role; duplicate email (also POST `/users`) | seed users | fields saved; role unchanged; 409 `details.email` | Uday | yes |
| TC-26 | FR-02 | Approve, execute, force retryable failure, POST retry as manager and as OPS; non-retryable error | mock-erp `_chaos` | success updates PO in mock ERP; retry increments count; OPS 403; non-retryable 409 | Uday | yes |
| TC-27 | FR-03 | Open case detail, expand chain with keyboard; request foreign case id | seed cases, 2 tenants | tree shows all node levels with exposure; foreign id equals missing id (404) | Roop | yes |
| TC-28 | FR-04 | Compute score for a supplier twice; supplier with missing quality data | seed | identical score; breakdown sums; missing factor stated | Nikhil | yes |
| TC-29 | FR-05 | Seed history +14 then +15 in 30 days; cross High | seeded history | no warning at +14; one warning at +15; one on crossing | Nikhil | yes |
| TC-30 | FR-06 | Item with 1 and 2 suppliers | seed + alternates | flagged vs not; supplier flag follows | Nikhil | yes |
| TC-31 | FR-07 | Record outcome on executed vs unexecuted recommendation; KPI with 0 outcomes | seed | allowed only when executed; KPI stated as no data, not 0% | Nikhil | yes |
| TC-32 | FR-09 | Document expiring in 30 and 31 days | seed documents | 30-day item in inbox, 31-day not | Roop | yes |
| TC-33 | FR-10 | Open inbox as PM, OPS, VIEWER | seed | PM sees approvals; VIEWER none; only own tenant | Roop | yes |
| TC-34 | FR-11 | Save, apply, delete a view; reload | UI | persists across reload; delete removes | Roop | yes |
| TC-35 | FR-13 | Open each list page with empty tenant | empty seed | message and next-action button on each page | Roop | yes |
| TC-36 | FR-14 | Run reset script on hosted stack; log in as each demo role | hosted | reset < 2 min; 4 roles log in; seed counts match | Uday | no (timed manual) |
| TC-37 | FR-15 | Run 4 demo scenarios end to end on hosted stack | scenarios | each reaches audit row; recorded video | Roop + all | partial |
| TC-38 | FR-16 | Run a11y and contrast tests; tab through each page | R-20 branch | no axe serious/critical; focus visible; text contrast >= 4.5:1 | Roop | yes |
| TC-39 | FR-17 | Follow `boomi/marketplace/DRY_RUN_CHECKLIST.md` | package | all boxes ticked; components named as built | Roop | no |
| TC-40 | FR-18 | Grep for direct ERP URLs outside adapter; run flows | code | none found; flows pass | Uday | yes |
| TC-41 | FR-19 | Post event; check correlation path | Boomi runtime | case created via Boomi, or fallback documented and Django path passes | Nikhil | no |
| TC-42 | NFR-01 | For each new endpoint call with other tenant id | 2 tenants | same status and body as missing id | endpoint owners | yes |
| TC-43 | NFR-02 | Role matrix for each new route; hit auth endpoint over limit | seed | 403 for wrong role; 429 over limit; no secrets in logs | Uday | yes |
| TC-44 | NFR-03 | Limit change, resume, outcome, offboarding writes | seed | audit row with correlation id each; no state change outside `transition()` | Nikhil | yes |
| TC-45 | NFR-04 | Invalid agent output; missing data in input | saved runs | schema failure not stored as actionable; missing data stated | Nikhil | yes |
| TC-46 | NFR-05 | axe on dashboard, suppliers, risk, case detail, approvals, lifecycle, AI usage, inbox | UI | no serious or critical; charts have text alternatives | Roop | yes |
| TC-47 | NFR-06 | Time dashboard, event-to-case, analysis on seed; list 100+ rows | seed | < 2 s; < 10 s; < 60 s; paginated | Nikhil | no (timed) |
| TC-48 | NFR-07 | Kill Boomi or agent mid-run; retry | mock-erp `_chaos` | case recoverable; retry path works | Uday | partial |
| TC-49 | NFR-08 | Run `scripts/run_checks.py` and CI on `collaboration` | HEAD | all green; reviewer verdict recorded | all | yes |
| TC-50 | FR-21 | Approve and execute; replay the same ERP write with the same `Idempotency-Key` (duplicate submit); retry after a timeout | mock-erp, chaos timeout | second call returns the first result (`Idempotent-Replayed: true`); PO changed once; retry reuses the execution id; no second change | Uday | yes |
| TC-51 | FR-21 | Execute, then alter the PO in the mock ERP before read-back (injected mismatch); also a clean run | mock-erp edit hook | injected difference gives `verification_status=MISMATCH` with `mismatch_details`, alert and audit `execution.mismatch`; clean run gives `VERIFIED` with `verified_at`; nothing is auto-corrected | Uday | yes |
| TC-52 | FR-21 | Run reconciliation on demand and scheduled after a missing write, a partial write and a change-after-write; GET report as ADMIN, PM, OPS, VIEWER, other tenant | seeded drift | report lists the 3 drift items by kind; ADMIN and PM 200; OPS and VIEWER 403; foreign data never shown; job does not write to the ERP | Uday | yes |
| TC-53 | FR-04 | Compute the score for one supplier 10 times with the same inputs, weights and formula version | seed | identical score and factors every time; no LLM call; `formula_version` stored | Nikhil | yes |
| TC-54 | FR-04 | PUT risk weights summing to 99, to 101, then to 100, as ADMIN and as PM | seed tenant | 99 and 101 give 400; 100 saved; PM 403 on write; audit `risk_weights.updated` with old and new values; later scores carry the new version | Nikhil | yes |
| TC-55 | FR-04 | Supplier with missing quality and geography inputs below the coverage threshold, then one above | seed (low and full coverage) | below: `insufficient_evidence=true`, UI shows "insufficient evidence", missing inputs listed, no confident score; above: score shown with coverage % | Nikhil | yes |
| TC-56 | FR-09 | Request and approve a move to Qualified: without a recorded approval; with an invalid or expired document; with valid documents and approval; requester approving own request | seed suppliers | no approval: error, stage unchanged; invalid documents: 422, stage unchanged; valid: moves and audit row written; own approval 409 | Nikhil | yes |
| TC-57 | FR-22 | Open Supplier 360 for a full supplier, a supplier with no score or lifecycle data, and a foreign-tenant id; tab through sections | seed, 2 tenants | all sections render with data; empty sections say "not available"; foreign id equals missing id; keyboard reaches every section | Roop | yes |
| TC-58 | NFR-09 | Run Playwright screenshot suite on the main screens in light and dark at 1440 px and 375 px; change a colour token and re-run | committed baseline | diff run passes on unchanged code; the token change fails the diff until the baseline is updated on purpose | Roop | yes (local or CI) |
| TC-59 | NFR-10 | On hosted stack: try public sign-up; open Django admin URL; exceed auth, simulate and agent rate limits; grep logs for secrets | hosted | no sign-up route; admin URL 404 or 403 (or allow-listed); 429 on each limit; no secret in logs | Uday | partial (checklist) |
| TC-60 | NFR-10 | Log in as the kiosk judge user and attempt approve, retry, settings change and reset; run the one-command reset and time it; health check and warm-up | hosted, seed | all writes refused (403); reset under 2 minutes; health OK; credentials come from host env, rotated before the event, never in git | Uday + Roop | no (timed manual) |
| TC-61 | NFR-05 | Run axe plus a checklist for WCAG 2.2 criteria 2.4.11, 2.5.7, 2.5.8, 3.2.6, 3.3.7, 3.3.8 on the main pages | UI | 2.4.11: focused control never hidden by the sticky header or action bar; 2.5.7: drag has a button alternative; 2.5.8: targets at least 24 px; 3.2.6: help link in the same place on every page; 3.3.7: no field asked twice; 3.3.8: login allows paste and autofill, no cognitive test | Roop | partial (axe auto, rest checklist) |
| TC-62 | NFR-05 | Manual keyboard-only pass: log in, open a case, approve, see verification result, open Supplier 360, reconciliation report, stage request; Windows narrator spot check | hosted or MSW | every step reachable and operable by keyboard; focus order logical; focus visible; note recorded in TEST_LOG | Roop | no (manual) |

## 4. Demo acceptance checklist

| # | Check | Evidence |
|---|---|---|
| 1 | Login as each of 4 roles on hosted URL | screenshot |
| 2 | Simulate disruption; case appears < 10 s | TEST_LOG timing |
| 3 | Impact chain shows supplier, POs, plants, exposure | screenshot |
| 4 | AI explanation shows evidence and states missing data | screenshot |
| 5 | Recommendation approved by PROCUREMENT_MANAGER only | pytest name + video |
| 6 | ERP change executed through Boomi (needs U-10; stubbed today); mock ERP shows it; verification badge `VERIFIED` | TEST_LOG PATCH row |
| 7 | Failed execution retried by manager | video |
| 8 | Audit center shows decision with correlation id | screenshot |
| 9 | AI usage page and capability state agree with backend | screenshot, `VITE_API_MOCK=false` |
| 10 | Keyboard-only walk of approval flow | note in TEST_LOG |
| 11 | Reset script returns clean state < 2 min | timing |
| 12 | Fallback ready: demo mode `VITE_API_MOCK=true` loads standalone | URL |
| 13 | Duplicate submit makes no second change; injected mismatch shows `MISMATCH`; reconciliation report lists drift (TC-50..52) | pytest names, screenshot |
| 14 | Supplier score shows factors, weights, coverage and "insufficient evidence" case (TC-53..55) | screenshot |
| 15 | Stage move without approval or with invalid documents is refused (TC-56) | pytest name |
| 16 | Kiosk judge user cannot write; admin URL hidden; reset under 2 min (TC-59, TC-60) | checklist, timing |

## 5. Entry and exit criteria

| Gate | Entry | Exit |
|---|---|---|
| 24 Dec demo live (S-03 dry run) | R-22 signed (6 Dec); scope freeze held (10 Dec) and feature stop (20 Dec); **U-10 real execution with idempotent write and read-back merged (stubbed today)**, U-11, U-12 merged; N-14 written; feature freeze held (hard stop 20 Dec); hosted stack reachable by Django to Boomi | TC-20..TC-49 and TC-50..TC-62 for in-scope tasks pass or have a named waiver (Must: TC-50..TC-56, TC-59..TC-61; Should: TC-57, TC-58); TC-62 manual pass noted; checklist section 4 all done; `ci-ok` green; no open High finding from S-04 |
| 31 Dec submission | 24 Dec exit met; S-05 package assembled | video and package reviewed; marketplace dry run done; known failures (SUP-2002) documented; `main` tagged only at the milestone; handoffs current |

Waiver rule: a cut task (R-24, N-18, N-17 parts, N-08, R-25 for FR-22 and NFR-09) or a feature cut at the 10 Dec freeze (FR-07, FR-10) removes its TC rows from the exit criteria only if the cut is recorded in the task file. FR-21, FR-09 minimal, FR-04, NFR-10 and NFR-05 are Must and have no waiver. If U-10 slips, TC-50..TC-52 and the checklist row 6 fall back to the stub shown honestly, recorded as a named waiver, never as a fake verified state.

## 6. Regression rules

| Rule | Detail |
|---|---|
| Green before merge | backend, frontend, python suites pass; no merge on failing tests or a CHANGES REQUIRED verdict |
| No count drops | Vitest and pytest counts may not fall unless tests are deleted with a reason in the commit |
| Contract change = test change | any CONTRACTS edit updates `realContract` fixtures and the pytest key assertions in the same PR |
| Flip to live | each MSW-only area gets a live run before its task is `done`; after the flip, rerun TC-38, TC-46 and TC-61; after a palette change rerun the NFR-09 diff (TC-58) |
| Tenancy and role | every new endpoint adds TC-42 and a ROLE_MATRIX test |
| Boomi changes | each rebuild adds a TEST_LOG row; U-07 four processes rerun after any env change |
| Last 3 days | from 28 Dec only fixes for failing checklist items; each fix reruns the full checks |
| Known failures | stay listed in this plan and TEST_REPORT; no silent skips |
