# V1 BRD verification against code (baseline collaboration @ 325a7f3, 4 Dec 2026)

Paths are relative to `D:/hackathon/sg-review` unless noted. "R-22" and "R-20" branches read via `git show`. The V1 BRD contains no test counts, so there is nothing to check there (see section 1, last row).

## Bottom line
- ERP execution is **stubbed** in the baseline. The approval-to-ERP path is wired in Django, but nothing ever calls the ERP or Boomi, and no Boomi execution process exists.
- The V1 "Real" label for Recommendations/approvals plus ERP execution is wrong. "Integration and ERP status: Partly real" is also unproven, because Integration Center has Boomi-read evidence only.
- There is no retry route, no verification state stored, no reconciliation. U-10 and U-11 are `todo` with no boxes ticked.
- V1 contradicts itself on several priorities and on customer orders.

## 1. Statement table

| V1 section | Statement | Verdict | Evidence | Correction |
|---|---|---|---|---|
| Exec summary | "must move from screens on mock data to a working loop... Execute it in the ERP" | OUTDATED/PARTLY | `backend/config/settings.py:209-211` default `StubExecutionTrigger`; `backend/apps/workflow/hooks.py:73-90` | Goal is fine; baseline cannot execute |
| Current state | "The core risk loop runs on the real Django backend" | PARTLY | Detect, case, analysis, approval, state machine are real (`backend/apps/workflow/services.py`, `apps/integrations/risk_cases.py`; `docs/TEST_REPORT.md:7` 55 governance tests). Execution is stubbed | Say: "Real up to approval; execution stubbed" |
| Current state | "The five newest screens run on mock data only" | CORRECT | `frontend/src/features/lifecycle/` present, no backend app named lifecycle/usage/billing (`backend/apps` = accounts, audit, core, integrations, intelligence, portal, tenants, workflow) | Make "five" explicit (lifecycle, AI usage/billing, capability state, ERP status, profile save) |
| Current state | "Nothing is hosted yet" | CORRECT | `frontend/vercel.json` exists only; R-19 `tasks/ROOP.md:248-257` says "nothing is hosted"; no `deploy/`, U-12 `todo` (`tasks/UDAY.md:164-166`) | Keep |
| Current state | Executive dashboard Real; gap "No outcome or accuracy metrics" | CORRECT | `backend/apps/portal/urls.py:11` dashboard summary; no outcome model (grep MISMATCH/VERIFIED: nothing) | Keep |
| Current state | Suppliers: Real; risk is one level | CORRECT | `backend/apps/core/models/catalog.py:27` `risk_level`; `apps/portal/views.py:120-141` detail has kpis and events only | Add: `risk_score` not on Supplier (only RiskCase) |
| Current state | Risk Command Center Real; "No impact-chain view (event to customer orders)" | PARTLY | Cases and detail real (`apps/portal/views.py:160+`). No customer-order or plant model: grep in `apps/core/models` finds none | "Customer orders" has no data source; chain ends at PO/item |
| Current state | Recommendations and approvals, ERP execution: **Real (retry pending U-11)** | **WRONG** | Approve creates `Execution(PENDING, target_system="mock-erp")` `workflow/services.py:315-322`, then `start_execution` sets RUNNING and `dispatch_execution` calls `get_execution_trigger().trigger()` `:401`; default trigger only logs and audits `execution.dispatch_stubbed`, "does NOT fake a result" `hooks.py:73-90`. Case stays EXECUTING. No Boomi `SG_Execute_Approved_Action` (`ls boomi/processes`: four `SG_Get_*` specs plus event_streams; only references in docs). | Approvals Real; ERP execution **Stubbed** (Django side wired, Boomi side missing) |
| Current state | "retry pending U-11" | PARTLY | `retry_execution()` exists `workflow/services.py:411`; no route: `grep retry` in `apps/*/urls.py` and `views.py` is empty; frontend states "BACKEND GAP... no route `POST /executions/{id}/retry`" `frontend/src/api/approvals.ts:46-53`; CONTRACTS lists it as Uday's `docs/CONTRACTS.md:74` | Service exists, endpoint missing |
| Current state | What-if Real | UNVERIFIED-light/CORRECT | `backend/apps/intelligence/whatif.py` present | Keep |
| Current state | Lifecycle mock only, "N-16 backend" | CORRECT | No lifecycle backend code (`grep -ril lifecycle backend --include=*.py` empty). N-16 is not in any baseline task file; it exists only on `roop/R-22-contracts-draft--contracts` `tasks/NIKHIL.md` | Mark N-16 as proposed, not yet in tasks |
| Current state | AI Usage & Billing mock only; "N-15 backend, R-21 billing" | CORRECT (same caveat) | No usage/limits models. N-15 and R-21 appear only on R-22 branches | Same |
| Current state | Integration and ERP status "Partly real" | PARTLY | `GET /integrations/status` is real, hostname probe (U-06 notes in `tasks/UDAY.md`); Boomi read processes tested only on local runtime: `boomi/TEST_LOG.md:26-29` and rows 39-64. No ERP-adapter health, `erp-status` endpoint missing (R-21 `todo` on R-22 branch) | Say: Boomi reachability real; ERP health absent; execution path untested |
| Current state | Audit/settings/profile Real; "profile save is mock"; U-13 `PATCH /me` | CORRECT | U-13 exists only on the R-22 `--contracts` sub-branch (`tasks/UDAY.md`, `todo`) | Keep, note U-13 not on collaboration |
| Current state | UX: "Calm v3.1 palette, keyboard access, skip link, dark mode" | **PARTLY/WRONG** | Dark mode CORRECT: `frontend/tailwind.config.js:6` `darkMode:'class'`, `src/index.css:59`, toggle `src/layout/AppShell.tsx:130-133`. Skip link CORRECT: `AppShell.tsx:62`, test `src/test/app.test.tsx:113`. Palette baseline is "Design system v3: violet/indigo" `src/index.css:7`. R-20 (calm v3.1 and keyboard pass) is `in-progress` on `origin/roop/R-20-calm-a11y` (adds `a11y.test.tsx`, `contrast.test.ts`, 52 files); acceptance unticked | Move "Calm v3.1" and "full keyboard" to "pending R-20"; keep skip link and dark mode |
| Current state | Hosting: "Vercel config R-19; Not deployed; U-12" | CORRECT | `frontend/vercel.json`; R-19 `done` cfa147b, vitest 350/350 `tasks/ROOP.md` R-19 | Add: demo mode is MSW with `VITE_API_MOCK=true` |
| Current state | "R-22 contract (CONTRACTS 11-16) waiting for Nikhil and Uday sign-off" | CORRECT | `git show origin/roop/R-22-contracts-draft:docs/CONTRACTS.md` sections 11-16 (lines 252, 275, 460, 553, 573, 592), "DRAFT 0.5, pending sign-off" | Keep |
| Market research | Platform claims, 55%/63% stats | UNVERIFIABLE | No code; V1 says SAP and Interos came from search summaries | Cite or label as secondary |
| Goals | "Event received to risk case under 10 s + analysis under 60 s" | UNVERIFIABLE | N-14 e2e (`tasks/NIKHIL.md`) is `todo`; no latency evidence in `docs/TEST_REPORT.md` | Mark as target, unmeasured |
| Goals | "0 unapproved writes; budget stop tested" | PARTLY | Approval gate tested (`docs/TEST_REPORT.md` rows: unauthorized approval, double approve = 1 Execution, TC-06 reject never executes). Budget stop: no code (no usage model) | Split the two claims |
| Goals | "axe: 0 serious issues" | UNVERIFIABLE | axe test is only on R-20 branch (`frontend/src/test/a11y.test.tsx`) | Pending R-20 |
| Goals | "Outcome recorded for 100% of closed cases" | n/a (target) | No outcome model | Target |
| FR-01 | Backends per CONTRACTS 11-16 | n/a | Not built | OK |
| FR-02 | "Retry... updates the PO and timeline" | n/a/PARTLY | PO update only via Boomi (missing); retry route missing | Depends on U-10 and U-11 |
| FR-03 | "customer orders at risk" | **WRONG data assumption** | No customer-order or plant entity (`apps/core/models/*.py` grep) | Drop customer orders or add a data source |
| FR-04 | Supplier risk 0-100, 5 factors | PARTLY | `impact.py:14` WEIGHTS shortage 40, exposure 20, mitigation 15, delay 15, severity 10 (case impact score, not supplier). Supplier has no score (`catalog.py:27`). Tenant settings carry only thresholds (`apps/tenants/settings_schema.py:14-22`) | A new supplier score would sit beside the case score |
| Delivery plan | "R-23, N-17, N-18, R-24 new tasks" | CORRECT (proposed) | Not in `tasks/*.md` at baseline | Fine |
| Delivery plan | "U-10 4-10 Dec", "U-11 8-13" | OUTDATED | Task files: U-10 Sprint S3 (9-14 Dec), U-11 S3-S4 (12-17 Dec) `tasks/UDAY.md:139-163` | Align dates |
| Risks | "Decisions: keep the two task-file edits R-22 made to NIKHIL.md and UDAY.md" | PARTLY | They are on `roop/R-22-contracts-draft--contracts` (NIKHIL +103, UDAY +48 lines), **not** on `roop/R-22-contracts-draft` (diff vs collaboration touches CONTRACTS, ROOP.md, SHARED.md, S-06-split only) | Say which branch |
| Whole BRD | Test counts | n/a | Not stated in V1. If added: Vitest 350/350 (1 Dec, R-19); backend 1129 SQLite, 1133 Postgres (24 Nov, U-06, may be stale); governance 55 (54 pass, 1 skip) `docs/TEST_REPORT.md:7` | Re-run before quoting |

## 2. ERP execution deep-dive
**What runs on approve.** `POST` decision, `services.py` ~300-320: transition to APPROVED, create `Execution(status=PENDING, target_system="mock-erp", request_payload=rec.proposed_action)`, then after commit `start_execution` (`:353`): APPROVED to EXECUTING, execution RUNNING. `dispatch_execution` (`:384-409`) builds `ExecutionRequest` (`hooks.py:20-28`, `execution_id` = ERP Idempotency-Key, `attempt = retry_count+1`) and calls `get_execution_trigger().trigger()`. Setting `WORKFLOW_EXECUTION_TRIGGER` defaults to `apps.workflow.hooks.StubExecutionTrigger` (`settings.py:209-211`; must start with `apps.`). The stub logs and writes audit `execution.dispatch_stubbed`. If the trigger raises, the execution is FAILED/DOWNSTREAM. No real trigger class exists in the repo. A Boomi-calling trigger is U-10's work.

**Result callback.** `POST /api/v1/internal/executions/<id>/result` (API key only; `apps/integrations/executions.py:78-108`, `backend/README.md:71`): body `status, attempt, verified?, error_class?, error?, response_*`. Tenant-scoped lookup (foreign = 404 plus audit). `SUCCEEDED` without `verified:true` becomes FAILED/BUSINESS "ERP change not verified" (`:90-93`). Delegates to `record_execution_result` (`services.py:440`): SUCCEEDED to RECOVERED, FAILED to EXECUTION_FAILED; stale attempt 409 `STALE_EXECUTION_RESULT`, repeat identical result 200 no-op. Note the Django side only trusts a Boolean from Boomi. No `VERIFIED` or `MISMATCH` value exists (`Execution.Status` = PENDING/RUNNING/SUCCEEDED/FAILED, `core/models/cases.py:346`), and `verified` is not stored.

**Mock ERP idempotency.** Enforced: PATCH without `Idempotency-Key` gives 400 `VALIDATION_ERROR` (`mock-erp/app/main.py:194-195`); same key plus same fingerprint replays the first result with `Idempotent-Replayed: true` (`:199-207`); same key with a different body gives 409 `KEY_REUSED` (`:205`); in-flight key gives 409 `IN_FLIGHT` (`:202`); chaos timeout applies the write after hanging so a same-key retry is a replay (`:224`); chaos 500 releases the key (`:213-216`); `/erp/_reset` clears keys (`:265-267`). Tests: `mock-erp/tests/test_api.py`.

**Write-back verification.** In Django: only the `verified` Boolean. In Boomi: specified in U-10 deliverables ("re-reads PO to verify") but not built; no field-by-field compare anywhere.

**Reconciliation.** Not found (grep `reconcil` and `MISMATCH` across `backend`, `mock-erp`: no hits).

**U-10 / U-11.** U-10: `todo`, Depends U-07, N-10; deliverable `SG_Execute_Approved_Action` (verify approval ref, PATCH with Idempotency-Key, re-read, callback, publish `recovery.status`); acceptance TC-07 and TC-06 both unticked, Done in "-". U-11: `todo`; error classification, bounded retry, failed-message store, `POST /executions/{id}/retry`; acceptance TC-08, no auto-retry of validation/auth, no secrets in logs all unticked.

**Boomi TEST_LOG evidence of ERP write.** None. All passing rows are reads (`boomi/TEST_LOG.md:26-29` four `SG_Get_*` happy paths on 30 Nov, rows 39-64 read cases; row 59 notes chaos only affects PATCH). Rows 5-25 are Agentstudio agent runs. No PATCH row.

**Verdict: ERP execution is STUBBED.** Django plumbing, state machine, idempotent mock ERP and callback are real and tested; the Boomi leg, the retry route, verification and reconciliation are missing.

## 3. Contradictions inside V1
1. FR-10 is Must but needs N-17 alerts and N-16 lifecycle documents; the task depends on N-17, which is a Should (FR-05).
2. FR-09 is Should, and FR-10 "expiring documents" depends on it. (Resolved by RD-03, but the V1 table conflicts.)
3. FR-08 and FR-12 are Could yet in the 28-day plan; FR-08 also lacks an owner or task.
4. FR-03 promises customer orders; no entity exists (V1 also lists "No ... tier-2 mapping" but never defines the order data source).
5. FR-04 says the risk score is "from our own seed" while the seed has no supplier quality, lead-time, or geography fields: `docs/CONTRACTS.md` / `tasks/UDAY.md` U-03 notes say supplier `quality_pass_pct/avg_lead_time_days/risk_score` have no source.
6. FR-07 is Must with no metric definition, but NFR/goals promise "accuracy %".
7. Goal "100% of demo screens on real APIs" conflicts with FR-14 hosting on Vercel in mock demo mode, and with "Nothing is hosted".
8. Goal "Governed AI: every AI run is metered; budget stop tested" is Must-level but FR-01 (N-15) is the only backing item, with no budget-stop FR.
9. Executive summary says "Execute it in the ERP", but FR-02/FR-14 never list the execution process (U-10) as a requirement; only the plan does.
10. Risk table "Move U-13 to Roop" conflicts with Roop owning `apps/portal` only (CLAUDE.md ownership); U-13 touches Uday's accounts app.
11. Delivery plan U-12 hosting 16-22 Dec while the "Demo URL live 24 Dec" and FR-14 reset script have no owner task.
12. Dates: U-10 "4-10 Dec" vs task file S3 9-14 Dec.
13. FR-05 audit row and "alert in inbox" conflict with FR-10 being Must when FR-05 is Should.

## 4. Missing requirements and acceptance gaps (with existing support)
| Gap | Existing partial support |
|---|---|
| Idempotency | Mock ERP enforces it (`mock-erp/app/main.py:194-240`); `ExecutionRequest.execution_id` is the key (`hooks.py:20-22`); retry reuses the Execution id (`services.py:411-413`). Boomi leg and tests TC-08 missing |
| Verification | Boolean `verified` handled (`executions.py:90`); no stored state or compare |
| Reconciliation | none |
| Outcome metrics | none (no predicted-vs-actual field; `Execution.response_payload` only) |
| WCAG 2.2 | V1 says 2.1 AA. Baseline: skip link `AppShell.tsx:62`, dark mode, contrast claim `index.css:7`. axe and contrast tests only on R-20 branch |
| Demo protection | Auth throttles `settings.py:135-141` (auth 10/min, per-username, refresh, events 300/min, simulate 10/min); `load_seed --demo-users` reads `DEMO_USER_PASSWORD` env (`load_seed.py:200-204`); no public registration endpoint found; mock ERP `/erp/_reset`. Django admin is exposed at `backend/config/urls.py:8` (`admin/`). No agent-call throttle, no kiosk/read-only judge user (VIEWER role exists in ROLE_MATRIX, `accounts/permissions.py:40`), no full demo reset command (only `load_seed`, idempotent, and mock-ERP reset) |
| Supplier 360 | Supplier detail page `frontend/src/pages/SupplierDetail.tsx` and `features/suppliers/detail`; API `apps/portal/views.py:120-141` (profile, kpis, 50 events). Lacks risk factors, lifecycle (mock), scorecard, per-supplier audit |
| Visual regression | none: no Playwright, no `e2e/`, no snapshot tests (`frontend/package.json` has vitest only); axe not installed at baseline |
| Risk-score determinism, weights, evidence coverage | Case score is deterministic: `impact.py:14-15` weights assert sum 100, `_raw_score` `:350`, Decimal quantisation `:354`, severity bands from tenant thresholds `:359` (`settings_schema.py:14-22`). Weights are code constants, not tenant-configurable; no formula version stored; no evidence-coverage concept (U-03 notes: supplier score inputs lack sources) |
| Role/approver rules for lifecycle | Approval model exists for cases only (`core/models/cases.py`, insert-only) |
| Alert for failed/mismatched execution | Audit exists (`execution.dispatch_stubbed`, case status change), no alert entity |
| Performance/latency measurement | N-14 e2e `todo`; no evidence |

## 5. Code relevant to new requirements
- **FR-04 / N-04:** `backend/apps/intelligence/impact.py` (`WEIGHTS` line 14, `score_components` 323, `risk_score` 354, `severity_band` 359). It scores a disruption case from 5 impact components, not a supplier. Tenant settings only hold `risk_thresholds` (medium<high<critical, 0..100) plus `exposure_full_scale` default 500000 (`settings_schema.py:14-22`, `max_cost_increase_pct`, `require_qualified_alternates`). Reuse the structure and the weight-sum assert for a supplier score.
- **FR-09:** no lifecycle backend. Frontend `frontend/src/features/lifecycle/{PipelineTab,DocumentsTab,ScorecardTab,OffboardingTab}.tsx`, with `logic.ts`, on MSW data. Contract draft CONTRACTS section 13 on `origin/roop/R-22-contracts-draft`.
- **FR-22:** see section 4 Supplier 360 row.
- **NFR-09:** nothing; add Playwright as a dev dependency.
- **NFR-10:** `accounts/permissions.py` role matrix; `apps/integrations/throttles.py`; seed demo users; `config/urls.py:8` admin; mock-ERP test endpoints guarded by `MOCK_ERP_ENABLE_TEST_ENDPOINTS` (`mock-erp/app/main.py` header comment).
- **Approvals:** `workflow/services.py` approve flow is tenant-locked and idempotent; approvals insert-only.

## Items I could not find
Customer-order and plant entities; any Boomi execution process; retry route; reconciliation; verification state; Playwright; kiosk user; agent throttle; supplier-level risk score; weights as tenant settings.
