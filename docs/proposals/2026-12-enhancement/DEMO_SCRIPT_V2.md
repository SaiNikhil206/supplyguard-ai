# SupplyGuard AI - Demo script v2 (proposed deltas)

Status: PROPOSED - review only, not approved
Baseline: origin/collaboration @ 325a7f3ca311e5073ba04010eba6defd7822b10f
Date: 2026-12-03
Updated 2026-12-04 for BRD V2 (ERP step depends on U-10, stubbed today, with fallback; verification badge and reconciliation glimpse if FR-21 lands; kiosk judge user per NFR-10).
Supersedes / revises: `docs/DEMO_SCRIPT.md` (draft v0.1, 7:50). Unchanged parts (roles on stage, tab order, demo users, reset steps, Boomi service coverage table) stay as they are; only deltas are listed.

## 1. Deltas against v0.1

| # | v0.1 | v2 | Reason |
|---|---|---|---|
| D1 | 7:50 target, 8:00 limit | 5:00 core flow on the real backend; the 7:50 version becomes the extended cut | Judges and video need a shorter path; FR-15 |
| D2 | Simulate = one scenario ("Factory outage SUP-1008") | Four named scenarios: `demo`, `tc01_valid_event`, `tc03_multiple_open_pos`, `tc05_no_alternates` | Covers happy path, multi-PO exposure, no-viable-option |
| D3 | No impact chain | Scene "Impact chain" on case detail (FR-03, R-23) | Show event to supplier to POs to items to locations; the customer-order level says "not available (no model)" (2027), so do not narrate customer orders |
| D4 | Scene 6 ends at ERP verified | Add the `VERIFIED` badge (FR-21), ERP sync status (R-18) and, if kept, outcome (FR-07, N-18; Should, cut candidate) | Closes loop: written, read back, verified |
| D5 | No governance scene | Add AI usage, budget stop, approve-and-resume (R-16, CONTRACTS 11-16) | NFR-03, NFR-04 differentiator |
| D6 | No lifecycle scene | Add supplier lifecycle stage move (R-15, FR-09) as 15 s aside | Product breadth |
| D7 | Login not shown | Login as `admin` then `manager` shown briefly (demo users unchanged, password `demo123`) | Real auth on real backend |
| D8 | Setup assumes localhost stack | Setup adds hosted check (Vercel frontend R-19, hosted backend U-12) and a `demo_reset` under 2 min (NFR-07) | Hosting not yet confirmed; U-12 not started |
| D9 | Fallbacks per scene | Fallback table per step below, plus a "hosting down" row | Boomi or hosting may fail |
| D10 | Rehearsal log empty | Two timed rehearsals under 5:00 core, one under 8:00 extended | R-11 acceptance, S-03 |
| D11 | Demo numbers synthetic | Keep the "Synthetic demo data" label; any figure quoted stays `[measured: ...]` until measured | PRODUCT_STRATEGY rule |
| D12 | ERP step assumed real | **ERP execution is stubbed today** (`workflow/hooks.py:73`, `settings.py:209`); the step is real only after U-10 lands; fallback below | Never show a fake success |
| D13 | No reconciliation | If FR-21 lands, a 15 s glimpse of the reconciliation report (one injected mismatch) | Shows the loop is checked, not trusted |
| D14 | Judges use the presenter login | A read-only kiosk judge user (VIEWER role, NFR-10) is handed out; write attempts are refused; admin URL is not exposed | Safe public demo; credentials rotated before the event, from host env |

Dependencies: scenes marked * need items not in baseline (R-22 sign-off, N-15/N-16/U-13, R-23, N-18). Step 8 needs **U-10** (ERP execution is stubbed today; U-10 and U-11 are `todo`). If missing, use the fallback column.

## 2. Timed 5-minute flow (real backend)

| Time | Step | Screen / action | Say (one line) | Fallback if Boomi or hosting fails |
|---|---|---|---|---|
| 0:00-0:15 | 1 Login | Log in as `admin`; `manager` already open in a second browser profile | "Real login, role-based." | Hosted backend down: use local stack at `VITE_API_MOCK=false`; frontend down: play shot 2 of `docs/demo/VIDEO_SHOT_LIST.md` |
| 0:15-0:35 | 2 Dashboard | `/` KPI tiles, "Synthetic demo data" label | "100 suppliers, 500 POs, 20 shipments, zero open cases." | Mock mode `VITE_API_MOCK=true` (Vercel demo mode), say so |
| 0:35-1:05 | 3 Simulate | Simulate Supplier Disruption, pick scenario (table in section 3), Send; read first 4 characters of correlation id; one glance at Event Streams payload | "Event on `supplier.disruption`; one correlation id from here to the ERP." | Event Streams down: API Management endpoint triggers process directly; Simulate fails: Operator posts saved canonical event JSON |
| 1:05-1:30 | 4 Case | `/risk` new case, `RECEIVED` to `ANALYZING` to `RECOMMENDATION_READY` | "Case opened under a minute." | Slow: open seeded hero case `RC-000045` ("prepared earlier") |
| 1:30-2:05 | 5 Impact chain* | Case detail: supplier, POs, items, locations, exposure per node; customer-order level shows "not available (no model)" | "Not only which POs, but which items and locations." | R-23 not merged: show affected-POs table from v0.1 scene 3 |
| 2:05-2:50 | 6 AI analysis | Analysis panel; FACT/ESTIMATE/ASSUMPTION/MISSING_DATA tags; hover a FACT; ranked recovery options; Submit for approval | "Every claim tagged; invented IDs are rejected before storage." | Agentstudio down: Django backup agent path, same schemas, narrate honestly; skip the Agentstudio tab |
| 2:50-3:20 | 7 Approve | As `manager` `/approvals`: Approve with comment (Flow if live) | "No ERP change without a recorded human decision." | Flow down: approve in Approval Center; Django triggers execution |
| 3:20-3:50 | 8 ERP execution, verification and sync (**depends on U-10; stubbed today**) | Process Reporting run (idempotency key = execution id); mock ERP PO shows new supplier; read-back gives the `VERIFIED` badge on the case (FR-21); ERP sync indicator (R-18); case `RECOVERED`. If FR-21 landed, 10 s on the reconciliation report with its injected mismatch | "Written once, read back, verified; a retry cannot double-order." | **U-10 not merged: execution is stubbed, case stays EXECUTING; say "the Boomi write is the next milestone", show the approval, the audit row `execution.dispatch_stubbed` and the mock ERP PATCH replayed from the saved TEST_LOG / video clip, labelled as recorded.** API Management down: Web Services Server listener, skip dashboard. Write fails: `EXECUTION_FAILED`, `manager` clicks Retry (retryable only), narrate as governance. No `VERIFIED` yet (FR-21 not built): show the Boolean-verified result and say verification is added next |
| 3:50-4:05 | 9 Outcome* (FR-07, Should, cut candidate; decided at 10 Dec freeze) | Case outcome: predicted vs actual delay and cost | "We measure whether the advice was right." | Not built (N-18 cut): skip; say "tracked in 2027 roadmap" |
| 4:05-4:35 | 10 Governance* | `/admin` AI usage page: tokens and cost; lower the budget limit; run analysis again, it stops before the agent call; raise limit, Approve-and-resume | "Budget stop before each agent call; resume is audited." | R-22 contracts not merged: MSW mock mode for this scene only, label as mock |
| 4:35-4:45 | 11 Lifecycle* | Supplier lifecycle (FR-09 minimal): a move to Qualified without approval or with an invalid document is refused; with approval it moves and is audited | "Lifecycle moves are governed too." | Cut first |
| 4:45-5:00 | 12 Audit | `/audit` filter by correlation id: one timeline from event to ERP write | "Detected, explained, approved, updated, audited." | Slow filter: scroll unfiltered list, newest first |

If over 5:00, cut in this order: lifecycle, outcome, impact chain narration, API Management view.

## 3. The four scenarios

Backend scenario names from `data/scenarios/` (files `demo.json`, `tc01_valid_event.json`, `tc03_multiple_open_pos.json`, `tc05_no_alternates.json`).

| Scenario | Use it for | What to show | Expected result | Fallback |
|---|---|---|---|---|
| `demo` | Main 5-minute run | Factory outage at SUP-1008, 48 h; full flow | Case with analysis, option 1 alternate supplier, approval, ERP write | Seeded `RC-000045` |
| `tc01_valid_event` | Clean happy path for the video | Minimal valid event accepted, correlation id, case created | Case created, deduped on repeat | Repeat via `demo` |
| `tc03_multiple_open_pos` | Impact chain and exposure | SUP-1020, CRITICAL, 72 h, several open POs (per `backend/apps/intelligence/IMPACT_DESIGN.md` 4.2) | Many affected POs, higher exposure per node | Use `demo` |
| `tc05_no_alternates` | Governance and honesty | No qualified alternate for ITM-540; agent states missing data and returns no viable option | "No viable option" reason shown as a feature (v0.1 scene 4) | Open `RC-000045` |

Other scenario files exist (`tc02`, `tc04`, `tc06` to `tc09`: unknown supplier, inventory sufficient, reject, approve, ERP timeout, duplicate event). Keep them for Q&A and the E2E tests (N-14); `tc08_erp_timeout` is the live test of the retry path.

## 4. Presenter notes

| Topic | Note |
|---|---|
| Honesty | Say "synthetic data" at least twice. Say "backup model path" if Agentstudio falls back. Never claim savings, accuracy or customers. |
| Roles | Presenter drives the SaaS window; Operator 1 Boomi consoles; Operator 2 watches mock-ERP logs and calls fallbacks (unchanged from v0.1). Single-presenter: use the tab order in v0.1. |
| Sessions | Tokens live 15 min: log in no earlier than 10 min before start. |
| Reset | `demo_reset` (command name to confirm, owner Uday) must finish under 2 min; run chaos mode off before start. |
| Q&A | `/settings`, viewer role RBAC, `docs/demo/QA_PREP.md`. Pricing and market claims come only from `TAM_SAM_SOM_ANALYSIS.md` Section A; Section B is assumption. |
| Risk | Hosted backend cannot reach the Boomi atom without a tunnel or cloud runtime (open blocker in `02_capacity.md`); decide the demo host before rehearsal. |
| Not shown | SAP, tier-2, customer-order chain, supplier portal, external feeds, billing payments, automation levels (FR-08), command bar (FR-12), offboarding approval: say they are 2027 (see `PRODUCT_ROADMAP_2027.md`). |
| Kiosk judge user | NFR-10: a read-only kiosk user (VIEWER role) for judges; the presenter uses `admin` and `manager`. Credentials come from host variables, rotated before the event, never printed in the video or committed; reset with one command under 2 min after the judging window. Admin URL is not shown or reachable. |
