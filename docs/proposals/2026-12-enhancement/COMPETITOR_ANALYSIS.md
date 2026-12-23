# SupplyGuard AI - Competitor Analysis

Status: PROPOSED - review only, not approved
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f
Date: 2026-12-03
Updated 2026-12-04 for BRD V2 (minimal edits: FR-08 and FR-12 are 2027; FR-07 and FR-10 are Should and cut candidates; for the three-way product comparison see `PRODUCT_BENCHMARK_3WAY.md`).
Supersedes / revises: `docs/PRODUCT_STRATEGY.md` (positioning and do-not-build sections); feeds `docs/BRD_HLD_LLD.md` section 4.

Rules: "verified (opened)" = page fetched and claim seen; "search-summary only" = seen in search results only. All competitor claims are vendor marketing claims. Absence of a feature on a page is not proof it does not exist. Hours are from `02_capacity.md` (6 h/day) unless marked (m) = modelled. Paths are relative to repo root; `BE` = `backend/apps`, `FE` = `frontend/src`. Pending-branch items are not in baseline.

Column key: Cap = competitor capability, URL, verification. Existing = existing SupplyGuard functionality. Path = repo path:line. Status = current status. Missing, Improve, Value, Cx = complexity, Deps, Owner, Hrs, Pri, Accept, Rel, FR.

## 1. Aera Technology (https://www.aeratechnology.com/decision-cloud)

| Cap + URL + verification | Existing | Path:line | Status | Missing | Improve | Value | Cx | Deps | Owner | Hrs | Pri | Accept | Rel | FR |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Decision Ledger: per-decision record of context, policies, actions, outcome; decision-cloud; verified (opened) | Audit events with correlation id; immutable Approval | `BE/audit/service.py` (`record`); `BE/workflow/services.py:248` | real | Outcome (actual vs predicted) not stored; no single decision view | Outcome tracking linked to case + audit | Proves the recommendation worked | M | N-10, U-10 | Nikhil | 12 | Should, cut candidate (decided at 10 Dec freeze) | Executed case stores predicted and actual delay/cost; accuracy KPI shown; "no outcome yet" when absent | Dec | FR-07 |
| Inbox ranked by urgency/impact; accept, modify, reject; verified (opened) | Approval Center; Risk Command Center list | `FE/pages/ApprovalCenter.tsx`; `BE/portal/views.py:158` | real (separate screens) | One cross-type work queue; modify action | "My work" inbox | Fewer clicks per approver | M | R-22 | Roop | 15 (R-24, shared) | Should, cut candidate (decided at 10 Dec freeze) | Role-filtered list; counts match source screens | Dec | FR-10 |
| Graduated autonomy / autonomy level; verified (opened) | Fixed human approval gate | `BE/workflow/views.py:15` | real (gate only) | Per-tenant level, trust tracking | Tenant setting: suggest / auto-approve under limit / full | Adoption path for mature tenants | L | FR-07 data | Nikhil + Uday | 24 (m) | Won't (deferred to 2027) | Auto-approve writes Approval row with system actor; default full | 2027 | FR-08 |
| Scenario Modeling; verified (opened) | What-if run per supplier/case | `BE/intelligence/whatif.py:320`; `BE/intelligence/views.py:146` | real; calls ERP directly (S-06 b flags) | Side-by-side strategy compare | Keep; no parity claim; fix ERP access via canonical layer | Already differentiating enough for demo | M | U-14 | Uday | 12 (U-14) | Should | What-if reads ERP via canonical API only | Dec (mock) | FR-18 |
| Policy Studio (rules from policies); verified (opened) | Tenant thresholds in settings; guardrail tests | `BE/intelligence/impact.py` (`thresholds_from_tenant`); `backend/tests/governance/test_guardrails.py` | partial | Policy authoring UI | Out of scope; document gap | - | L | - | - | 0 | Won't | n/a | 2027 | - |
| 200+ connectors, lineage, row-level access; verified (opened) | Boomi processes (4 read) + API mgmt; tenant filter | `boomi/processes/SG_Get_*.md`; `backend/apps/core/tenancy.py` | built (4 processes) | Execution/retry, SAP, canonical layer | U-10, U-11, U-14 | Real write-back story | L | Boomi runtime | Uday | 9 + 15 + 12 | Must | See FR-02, FR-18 | Dec | FR-02, 18 |

## 2. SAP Ariba - Supplier Lifecycle and Performance, Supplier Risk (all search-summary only; sap.com returned 403)

| Cap + URL + verification | Existing | Path:line | Status | Missing | Improve | Value | Cx | Deps | Owner | Hrs | Pri | Accept | Rel | FR |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lifecycle, info and risk together (https://www.sap.com/products/spend-management/supplier-management.html); search-summary only | Lifecycle screen | `FE/features/lifecycle/`; `FE/mocks/handlers/lifecycle.ts` | mock-only | Backend model/route | N-16 lifecycle backend, approval on stage move | Screen becomes real | M | R-22 | Nikhil | 12 | Must (N-16 live backend is last-ranked cut - decided at 10 Dec freeze) | Route live; stage move records approver | Dec | FR-01, 09 |
| Personalized risk alerts, 200+ incident types (https://www.sap.com/canada/products/spend-management/supplier-risk.html); search-summary only | Disruption events via intake; no per-user alerts | `BE/integrations/views.py` (`EventIntakeView`) | partial | Per-user alerts, risk-rising warning | Risk-rising flag + inbox alerts | Early warning | M | N-17, R-24 | Nikhil, Roop | 18 + 15 | Should | +15 pt in 30 days or crossing High raises flag | Dec | FR-05, 10 |
| Risk dimensions (financial, operational, ESG, regulatory); search-summary only | One deterministic 0-100 case score | `BE/intelligence/impact.py:323,354` | real (case-level, not supplier-level) | Supplier-level 5-factor score | N-17 score with breakdown | Explains supplier risk | M | N-04 | Nikhil | 18 | Must (reduced / cut candidate - decided at 10 Dec freeze) | Score + 5 factors via API; missing factor stated | Dec | FR-04 |
| 600,000+ public/private sources (https://www.sap.com/latvia/products/spend-management/supplier-risk.html); search-summary only | None | - | missing | External feeds | Roadmap only; do not claim | - | L | feed licence | - | 0 | Won't | n/a | 2027 | FR-20 |
| Issue management / action plans (supplier-risk pages); search-summary only | Case workflow with recommendations, approvals | `BE/workflow/services.py:133` | real | Collaboration/comments | Not proposed | - | M | - | - | 0 | Won't | n/a | 2027 | - |
| Risk embedded in procurement (https://www.sap.com/australia/products/spend-management/supplier-lifecycle.html); search-summary only | Standalone app, no ERP embed | - | missing | ERP embed | SAP adapter stub only | - | L | U-14 | Uday | in U-14 | Could | Stub returns not-implemented | 2027 | FR-18 |

## 3. Interos (https://www.interos.ai/, verified (opened); page lacks alert/integration detail)

| Cap + URL + verification | Existing | Path:line | Status | Missing | Improve | Value | Cx | Deps | Owner | Hrs | Pri | Accept | Rel | FR |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| i_Score multi-domain risk; verified (opened) | Supplier list with on-time %, case score | `BE/core/models/catalog.py:28`; `BE/portal/views.py:86` | partial | Supplier score, 5 factors (no cyber/ESG data) | N-17 uses internal data only | Supplier ranking | M | N-04 | Nikhil | 18 | Must (reduced / cut candidate - decided at 10 Dec freeze) | Breakdown sums to score | Dec | FR-04 |
| Continuous monitoring; verified (opened) | Event-driven intake; no polling feeds | `BE/integrations/services.py` | partial | External monitoring | Roadmap | - | L | - | - | 0 | Won't | n/a | 2027 | FR-20 |
| Hidden relationship mapping (tier depth unspecified); verified (opened) | Supplier to PO to item only | `BE/intelligence/impact.py:376` | partial | Tier-2 mapping | Impact chain to customer orders now; tier-2 later | Visual exposure | M | R-22 | Roop | 18 (R-23) | Must (reduced / cut candidate - decided at 10 Dec freeze) | Chain renders per case with exposure per node | Dec (chain) / 2027 (tier-2) | FR-03, 20 |
| Benchmarking within industry; verified (opened) | None | - | missing | Benchmarks | Not proposed | - | L | data | - | 0 | Won't | n/a | 2027 | - |
| Named modules (Geographic Insights Map, scorecard); verified (opened) | Supplier detail page | `FE/pages/SupplierDetail.tsx` | real | Single-source flag, saved views | FR-06, FR-11 | Triage speed | S | N-17, R-24 | Nikhil, Roop | in N-17 / R-24 | Should | Flag in list and chain; views persist | Dec | FR-06, 11 |

## 4. Palantir Foundry / AIP (https://www.palantir.com/docs/foundry/ontology/why-ontology, verified (opened) unless noted)

| Cap + URL + verification | Existing | Path:line | Status | Missing | Improve | Value | Cx | Deps | Owner | Hrs | Pri | Accept | Rel | FR |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Actions with access control, staging, logging; verified (opened) | Approval-gated execution, role matrix, audit | `BE/accounts/permissions.py` (`ROLE_MATRIX`); `BE/workflow/services.py:377,248` | real up to stub | Boomi-run execution | U-10 | Closes demo loop | L | N-10 | Uday | 9 | Must | PO change written via mock ERP after approval | Dec | FR-02 |
| Writeback with monitoring and audit history; verified (opened) | Idempotency-Key = Execution id; callback | `BE/integrations/executions.py`; `BE/workflow/services.py:440` | mock-only | Retry route, dead-letter | U-11 retry endpoint | Recoverability | M | U-10 | Uday | 15 | Must | Retryable only; 409 otherwise; audit per retry | Dec | FR-02 |
| Scenarios (sandbox) before commit; verified (opened) | What-if | `BE/intelligence/whatif.py:320` | real | Persisted scenarios | Not proposed | - | M | - | - | 0 | Won't | n/a | 2027 | - |
| AI agents under user permissions, human review of staged actions; verified (opened) | Agents propose; manager approves; validator | `BE/intelligence/validation.py`; `BE/intelligence/agents/` | real | AI usage/limits backend | N-15 | Cost control | M | R-22 | Nikhil | 15 | Must | Budget stop before agent call; usage row per run | Dec | FR-01, NFR-04 |
| Ontology unifying ERP, MES, WMS (verified (opened)) | Mock ERP shape + Boomi reads | `mock-erp/app/main.py`; `boomi/processes/` | partial | Canonical ERP layer | U-14 | ERP-agnostic | M | U-10/11 | Uday | 12 | Should | App calls canonical API only | Dec / 2027 SAP | FR-18 |
| Supply chain digital twin, Eaton example (PDF unreadable; search-summary only) | None claimed | - | n/a | - | Do not compare | - | - | - | - | 0 | - | n/a | - | - |

## 5. Phenomenon Studio UX principles (https://phenomenonstudio.com/article/ui-ux-design-for-enterprise-software-key-principles-and-pitfalls/, verified (opened); a design article, not a product)

| Principle + verification | Existing | Path:line | Status | Missing | Improve | Value | Cx | Deps | Owner | Hrs | Pri | Accept | Rel | FR |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Task clarity, role-based design | Role-filtered nav and routes | `FE/auth/`; `BE/accounts/permissions.py` | real | Task-first landing | Inbox | Faster daily use | M | R-22 | Roop | in R-24 | Must (reduced / cut candidate - decided at 10 Dec freeze) | Inbox is default for approver | Dec | FR-10 |
| Progressive disclosure, avoid database-centric design | Case detail timeline | `FE/pages/RiskCaseDetail.tsx` | real | Chain view organised by task | Impact chain | Clearer evidence | M | R-22 | Roop | in R-23 | Must (reduced / cut candidate - decided at 10 Dec freeze) | See FR-03 | Dec | FR-03 |
| High-density data handling; power user path | Tables without saved views | `FE/pages/SupplierIntelligence.tsx` | real | Saved views, Ctrl+K | Saved views now, command bar later | Power users | S / M | R-24 | Roop | in R-24; 12 (m) | Should (FR-11); Won't for Dec (FR-12) | Views persist; Ctrl+K opens by keyboard (FR-12 is 2027) | Dec (FR-11) / 2027 (FR-12) | FR-11, 12 |
| Guided empty states (consistency, clarity) | PagePlaceholder only | `FE/pages/PagePlaceholder.tsx` | partial | Per-screen next action | Guided empty states | Onboarding | S | R-24 | Roop | in R-24 | Should | One primary action per empty list | Dec | FR-13 |
| Accessibility and calm palette (consistency, brand) | Tokens v3 | `docs/DESIGN_DIRECTION.md` | R-20 not merged | Contrast, keyboard | Merge R-20 | NFR-05 | S | R-14 | Roop | 1.5 | Must | contrast.test.ts and a11y.test.tsx green | Dec | FR-16 |
| UX research with users | None | - | missing | User tests | Two walkthroughs during S-03 rehearsal | Catches usability faults | S | S-03 | Roop | 4 (m) | Could | Findings logged | Dec | FR-15 |

Dribbble patterns: fetch returned empty; none reported.

## Where SupplyGuard is differentiated (evidence-based)
| Claim | Evidence in repo | Competitor evidence | Verdict |
|---|---|---|---|
| Approval gate cannot be bypassed: ERP write needs recorded approval, role-checked, immutable Approval | `BE/workflow/services.py:248`; `backend/tests/governance/test_unauthorized_approval.py`; TEST_REPORT 54/55 pass | Aera and Palantir offer configurable autonomy and review | Enforced vs configurable; not unique as a concept |
| Per-output fact check of AI recommendations | `BE/intelligence/validation.py` (`fact_check_recovery_plan`); `test_validation.py`; known fail SUP-2002 in `boomi/TEST_LOG.md` | No opened page describes it | Unclear; say "we fact-check", not "only we" |
| Boomi-native packaging (Agentstudio, Event Streams, API Mgmt, Flow) | `boomi/agents/`, `boomi/processes/`; Flow is spec-only; Boomi execution not built | No opened competitor page mentions Boomi | Plausible; verify before claiming |
| Disruption to affected-PO exposure with evidence | `BE/intelligence/impact.py:376` | Not described on opened pages; SAP not opened | Unclear |
| Multi-tenant isolation tested | `backend/tests/test_tenancy_mixin.py`, `test_openapi_tenancy.py` | Not described on opened pages | Unclear |

## Claims we must not make
- Parity or superiority on autonomy, scenarios or writeback with Aera or Palantir: our writeback is mock-only and the default trigger is a stub.
- "Real-time monitoring" or "external risk feeds": none exist; intake is event-driven only.
- "Tier-N visibility" (Interos, Ariba): we map supplier to PO to item only until R-23 ships, and tier-2 is 2027.
- "Production SAP integration": the SAP adapter is a stub at best.
- "Only product with approval gate / simulation / audit": the opened Aera and Palantir pages describe all three.
- Any SAP Ariba absence claim (no PO-level impact etc.): sap.com was not opened.
- Pricing or market-size comparisons as facts: `04_market.md` marks them unverified or modelled.
- "Flow approval app in production": `boomi/flow/` is spec-only.
