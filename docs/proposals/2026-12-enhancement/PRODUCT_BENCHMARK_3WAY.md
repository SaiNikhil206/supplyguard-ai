# SupplyGuard AI - Three-version product benchmark

Status: PROPOSED - review only, not approved
Baseline: origin/collaboration @ 325a7f3ca311e5073ba04010eba6defd7822b10f
Date: 2026-12-04
Supersedes / revises: extends COMPETITOR_ANALYSIS.md

Rules. Cell values: Yes / Partial / No / Planned / Unknown. "Unknown" = the evidence did not show it; it is not a claim of absence. Competitor cells come only from `_research/03_competitors.md` (vendor marketing claims). SAP Ariba rows are **search-summary only** (sap.com returned 403) and Interos rows are verified on the home page only (interos.ai/platform returned 404); both are marked `(S)` / `(H)`. Aera and Palantir rows were opened. Dribbble is not used. Market numbers are from `TAM_SAM_SOM_ANALYSIS.md` (published vs ASSUMPTION labels kept). Phenomenon Studio is a UX checklist article, not a product, so it appears only in the UI/UX and accessibility tables.

## 1. The three versions

| | V1 Current | V2 Dec 2026 BRD | V3 2027 vision |
|---|---|---|---|
| What it is | `collaboration` @ 325a7f3: Django + React + mock ERP + Boomi read processes + Agentstudio agents | Revised BRD V2 per decisions RD-01..RD-13 (proposal, nothing approved) | R1-R4 roadmap (`PRODUCT_ROADMAP_2027.md`): production core to enterprise platform |
| Execution status | `StubExecutionTrigger`; retry is service-only with no route; no Boomi execution/retry process (U-10/U-11 `todo`); Flow is spec-only; lifecycle, AI usage, billing, ERP status, profile are mock-only screens | FR-02 execution + retry, FR-21 idempotency, write-back verification (`VERIFIED`/`MISMATCH`) and reconciliation report; FR-01 backends | Real SAP S/4HANA adapter (R27-01), multi-ERP, automation levels |
| Decision logic | Disruption to affected POs, AI recommendations (schema-validated), what-if, human approval | FR-03 impact chain; FR-04 deterministic 0-100 score, ADMIN weights (sum 100, audited), per-factor evidence coverage, "insufficient evidence" below threshold, formula version stored; FR-05/06 Should; FR-07 outcome metrics (cut candidate at 10 Dec freeze) | External risk feeds, tier-2 mapping, automation levels (FR-08, deferred by RD-01) |
| Lifecycle / supplier views | Lifecycle screen mock-only | FR-09 **Must (minimal)**: Prospect/Onboarding to Qualified to Active needs recorded approval and valid documents, with audit row; expiry task Should; FR-22 Supplier 360 **Should** | Full lifecycle, offboarding approval, supplier portal (R27-04) |
| UX | Calm palette R-20 pending merge | FR-10 inbox, FR-11 saved views, FR-13 empty states; NFR-05 **WCAG 2.2 AA** (2.4.11, 2.5.7, 2.5.8, 3.2.6, 3.3.7, 3.3.8; axe + keyboard pass + checklist); NFR-09 visual regression **Should** | FR-12 command bar (deferred by RD-02) |
| Security / ops | JWT, RBAC (5 roles), API keys, tenancy mixin, throttles, audit | NFR-10 **Must** demo protection (seeded users, no sign-up, rate limits, AI budget cap, reset < 2 min, kiosk user, uptime check) | SOC 2-style controls (R27-08), SSO/SAML; no certification claimed |
| Explicitly out | - | Billing (estimate only, `invoices: []`), automatic ERP writes (every write needs approval), FR-20 items | Production billing R27-07 |
| Market case (TAM doc) | Case 1 | Case 2 | Case 3 |

## 2. Dimension benchmarks

Column abbreviations: V2 = Dec 2026 BRD V2; 2027 = vision; Ariba (S) = search-summary only; Interos (H) = home page only. `n/a` = not applicable.

### 2.1 Functionality

| capability | Current | V2 | 2027 | Aera | SAP Ariba (S) | Interos (H) | Palantir | evidence / URL |
|---|---|---|---|---|---|---|---|---|
| Disruption to affected-PO mapping with evidence | Yes | Yes | Yes | Unknown | Unknown | Unknown | Unknown | repo inventory (portal, intelligence); 03 sec 7 "unclear" |
| Impact chain to plants and customer orders (FR-03) | Partial (case timeline) | Planned | Planned | Unknown | Unknown | Unknown | Partial (ontology links ERP/MES/WMS objects) | palantir.com/docs/foundry/ontology/why-ontology |
| Supplier risk score with breakdown | No | Planned (FR-04, deterministic) | Planned | Unknown | Yes (risk dimensions, alerts) | Yes (i_Score) | Unknown | sap.com supplier-risk pages; interos.ai |
| Multi-domain external risk monitoring | No | No | Planned (R27-02) | Unknown | Yes (200+ incident types, 600k+ sources claimed) | Yes (cyber, ESG, financial, geopolitical) | Unknown | sap.com supplier-risk; interos.ai |
| Tier-2 / hidden relationship mapping | No | No | Planned (R27-03) | Unknown | Unknown | Yes (claimed five layers deeper) | Unknown | interos.ai |
| What-if simulation | Yes | Yes | Yes | Yes (Scenario Modeling) | Unknown | Unknown | Yes (sandbox scenarios) | aeratechnology.com/decision-cloud; Palantir ontology doc |
| Human approval gate | Yes (enforced) | Yes | Yes | Yes (Inbox accept/modify/reject) | Partial (issue mgmt, action plans) | Unknown | Yes (agent-staged actions can need review) | Aera; Palantir; sap.com |
| Execute approved change in ERP | Partial (stub trigger, retry no route) | Planned (FR-02, FR-21) | Planned (real SAP) | Yes (writes back) | Unknown | Unknown | Yes (writeback) | Aera; Palantir ontology doc |
| Idempotent, verified write-back and reconciliation | No | Planned (FR-21) | Planned | Unknown | Unknown | Unknown | Partial (monitors responses, audit history) | Palantir ontology doc |
| Outcome tracking, predicted vs actual | No | Planned (FR-07, cut candidate) | Planned | Yes (outcome vs expected impact) | Unknown | Unknown | Unknown | Aera decision-cloud |
| Autonomy levels | No (full approval only) | No (RD-01) | Planned (FR-08) | Yes (graduated autonomy) | Unknown | Unknown | Partial (latitude adjustable) | Aera; Palantir |
| Supplier lifecycle with approvals | Partial (mock-only UI) | Planned (FR-09 minimal) | Planned | Unknown | Yes | Unknown | Unknown | sap.com supplier-management |
| Supplier 360 page | Partial (supplier detail) | Planned (FR-22) | Planned | Unknown | Unknown | Yes (scorecard module) | Unknown | interos.ai |

### 2.2 Architecture

| capability | Current | V2 | 2027 | Aera | SAP Ariba (S) | Interos (H) | Palantir | evidence / URL |
|---|---|---|---|---|---|---|---|---|
| Multi-tenant SaaS, tenant from token/key only | Yes | Yes | Yes | Unknown | Unknown | Unknown | Unknown | `core/tenancy.py`, test_tenancy_mixin.py; 03 sec 7 "unclear" |
| Canonical ERP layer / adapter port | No | Planned (FR-18 mock) | Planned (SAP) | Unknown | Unknown | Unknown | Yes (ontology over ERP/MES/WMS) | Palantir ontology doc |
| Event-driven intake | Partial (Event Streams built, subscriber placeholder) | Planned (FR-19) | Planned | Partial (background loop) | Unknown | Unknown | Unknown | boomi/processes/event_streams; Aera |
| Decision / state machine with single transition path | Yes | Yes | Yes | Unknown | Unknown | Unknown | Yes (Actions) | `workflow.services.transition()` |
| Boomi-native packaging | Partial (4 read processes tested locally; no export) | Planned (Marketplace candidate) | Planned (GA) | Unknown | Unknown | Unknown | Unknown | boomi/TEST_LOG.md; 03 sec 7 |
| Hosted, reproducible deployment | Partial (Vercel FE done; BE U-12 todo) | Planned (FR-14) | Planned | Unknown | Unknown | Unknown | Unknown | R-19; docker-compose.yml |

### 2.3 UI/UX (Phenomenon Studio principle column)

| capability | Current | V2 | 2027 | Aera | SAP Ariba (S) | Interos (H) | Palantir | Phenomenon Studio principle | evidence / URL |
|---|---|---|---|---|---|---|---|---|---|
| Role-shaped views | Partial (RBAC on routes) | Partial (FR-10 inbox) | Planned | Yes (dynamic UX per role) | Partial (alerts per user) | Unknown | Unknown | Role-based design | decision-cloud; phenomenonstudio.com article |
| Work queue / inbox | Partial (separate screens) | Planned (FR-10) | Planned | Yes (ranked Inbox) | Unknown | Unknown | Unknown | Task clarity | 05_uiux; Aera |
| Progressive disclosure / task-first hierarchy | Partial (KPI rows before actions) | Planned | Planned | Unknown | Unknown | Unknown | Unknown | Progressive disclosure | 05_uiux global findings |
| Consistency (one PageHeader, one KpiTile) | Partial (3 KPI components) | Planned | Planned | Unknown | Unknown | Unknown | Unknown | Consistency | 05_uiux |
| High-density tables (sort, sticky, density) | Partial | Planned (saved views) | Planned | Unknown | Unknown | Unknown | Unknown | High-density data | 05_uiux |
| Power-user path (Ctrl+K) | No | No (RD-02) | Planned (FR-12) | Partial (chat/voice) | Unknown | Unknown | Partial (AIP Chatbot Studio) | Neglecting the power user | Aera; Palantir aip/overview |
| Guided empty states | Partial (EmptyState exists) | Planned (FR-13) | Planned | Unknown | Unknown | Unknown | Unknown | Task clarity | 05_uiux |
| Visual regression protection | No | Planned (NFR-09 Should) | Planned | Unknown | Unknown | Unknown | Unknown | Brand consistency | RD-10 |

### 2.4 Accessibility

| capability | Current | V2 | 2027 | Aera | SAP Ariba (S) | Interos (H) | Palantir | evidence / URL |
|---|---|---|---|---|---|---|---|---|
| Keyboard-reachable tables, visible focus | Partial (row `onClick` on `<tr>`; R-20 unmerged) | Planned (NFR-05) | Planned | Unknown | Unknown | Unknown | Unknown | `SupplierTable.tsx:110`; R-20 branch |
| WCAG 2.2 AA criteria (2.4.11, 2.5.7, 2.5.8, 3.3.8) | No | Planned | Planned | Unknown | Unknown | Unknown | Unknown | RD-08 |
| Contrast / chart text alternatives | Partial (R-20 contrast test pending) | Planned | Planned | Unknown | Unknown | Unknown | Unknown | R-20; 05_uiux |
| Automated + manual a11y verification | Partial (a11y.test.tsx on R-20 only) | Planned (axe + keyboard + checklist) | Planned | Unknown | Unknown | Unknown | Unknown | RD-08 |
| Published VPAT / conformance report | No | No | Unknown (not planned) | Unknown | Unknown | Unknown | Unknown | not in any source |

No competitor accessibility evidence was gathered, so no comparison is claimed.

### 2.5 Security

| capability | Current | V2 | 2027 | Aera | SAP Ariba (S) | Interos (H) | Palantir | evidence / URL |
|---|---|---|---|---|---|---|---|---|
| RBAC, API keys, JWT tenancy | Yes | Yes | Yes | Yes (role/row access) | Unknown | Unknown | Yes (row/column, markings) | `ROLE_MATRIX`; Aera; Palantir |
| Rate limits (auth, simulate, agent) | Partial (throttles; S-04 todo) | Planned (NFR-10) | Yes | Unknown | Unknown | Unknown | Unknown | `accounts/throttles.py`; RD-12 |
| Demo environment hardening | No | Planned (NFR-10 Must) | n/a | n/a | n/a | n/a | n/a | RD-12 |
| SSO / SAML | No | No | Planned (R27-08) | Unknown | Unknown | Unknown | Yes (SSO group attributes) | Palantir ontology doc |
| Attestations (SOC 2, ISO 27001, ISO 42001, HITRUST) | No | No | Planned (controls only, no audit stated) | Yes (listed on page) | Unknown | Unknown | Unknown | aeratechnology.com/decision-cloud |
| Secrets out of git and logs | Yes (policy, gitignored env) | Planned (log leak check) | Yes | Unknown | Unknown | Unknown | Unknown | CLAUDE.md sec 6; RD-12 |

### 2.6 AI governance

| capability | Current | V2 | 2027 | Aera | SAP Ariba (S) | Interos (H) | Palantir | evidence / URL |
|---|---|---|---|---|---|---|---|---|
| Per-decision audit trail with correlation id | Yes | Yes | Yes | Yes (Decision Ledger) | Unknown | Unknown | Partial (action log, details not on page) | `audit/service.py`; Aera; Palantir action-types |
| AI output schema-validated and fact-checked | Yes | Yes | Yes | Unknown (Policy Studio is related, different) | Unknown | Unknown | Unknown (AIP Evals related) | 03 sec 7 "unclear" |
| Deterministic score, no LLM in score | No | Planned (FR-04) | Planned | Unknown | Unknown | Unknown | Unknown | RD-04 |
| Evidence coverage / "insufficient evidence" | No | Planned (FR-04) | Planned | Unknown | Unknown | Unknown | Unknown | RD-04 |
| Usage metering, budget stop | Partial (mock-only UI, no token fields in `AgentRun`) | Planned (FR-01) | Yes | Unknown | Unknown | Unknown | Unknown | 01 inventory |
| Policy authoring UI | No | No | Unknown (not planned) | Yes (Policy Studio) | Unknown | Unknown | Unknown | decision-cloud |
| Agents under user-level permissions | Partial (RBAC gate before ERP write) | Partial | Planned | Unknown | Unknown | Unknown | Yes | Palantir ontology doc |
| Agent evaluation | Partial (saved eval runs, 2 known fails) | Partial | Planned | Unknown | Unknown | Unknown | Yes (AIP Evals) | boomi/TEST_LOG.md; palantir aip/overview |
| ISO 42001 | No | No | Unknown | Yes (listed) | Unknown | Unknown | Unknown | decision-cloud |

### 2.7 Integration capabilities

| capability | Current | V2 | 2027 | Aera | SAP Ariba (S) | Interos (H) | Palantir | evidence / URL |
|---|---|---|---|---|---|---|---|---|
| Real ERP read adapter | No (mock ERP only) | No (mock adapter, SAP stub) | Planned (R27-01) | Yes (200+ connectors) | Unknown | Unknown | Yes (ERP, MES, WMS, IoT) | Aera; Palantir |
| Real ERP write-back | No | No | Planned | Yes | Unknown | Unknown | Yes | Aera; Palantir |
| Boomi connectivity | Partial (4 read processes, API mgmt) | Planned (execution, correlation) | Planned | Unknown | Unknown | Unknown | Unknown | boomi/TEST_LOG.md |
| Partner / data feeds | No | No | Planned (R27-02) | Unknown | Yes (e.g. Avetta) | Unknown | Unknown | sap.com Avetta page |
| Agent interoperability (A2A, MCP) | Unknown | Unknown | Unknown | Yes | Unknown | Unknown | Unknown | decision-cloud |
| Public API with tenant auth | Yes (OpenAPI, API keys) | Yes | Yes | Unknown | Unknown | Unknown | Yes (APIs) | `test_openapi_tenancy.py` |

### 2.8 TAM / SAM / SOM

Published figures are sourced; case rows are modelled ASSUMPTIONS (TAM doc section B). Competitor cells do not apply; none of the vendors publish comparable figures in our sources.

| capability | Current (case 1) | V2 (case 2) | 2027 (case 3) | Aera | SAP Ariba | Interos | Palantir | evidence / URL |
|---|---|---|---|---|---|---|---|---|
| TAM (global SCRM software, 2029) | $5.06B published basis; non-large $1.80B | $5.06B (same) | $5.06B; large-enterprise $3.26B | n/a | n/a | n/a | n/a | TAM doc rows 1-2 |
| SAM | $27-45M ASSUMPTION | $54M ASSUMPTION | $132-163M ASSUMPTION | n/a | n/a | n/a | n/a | TAM doc B2 |
| SOM (2029 ARR, base) | $1.1M ASSUMPTION | $2.0M ASSUMPTION | $3.6M ASSUMPTION | n/a | n/a | n/a | n/a | TAM doc B2 |
| India SAM | about $3.2M ASSUMPTION | about $4.9M ASSUMPTION | Unknown (not modelled) | n/a | n/a | n/a | n/a | TAM doc B2 |
| Basis validated by pilot or interview | No | No | No | n/a | n/a | n/a | n/a | TAM doc B1 |

### 2.9 Commercial feasibility

| capability | Current | V2 | 2027 | Aera | SAP Ariba (S) | Interos (H) | Palantir | evidence / URL |
|---|---|---|---|---|---|---|---|---|
| Sellable to a production ERP user | No | No (mock ERP only) | Planned (after R27-01) | Yes (writes to connected systems) | Unknown | Unknown | Yes (writeback) | Aera; Palantir |
| Marketplace distribution channel | No | Partial (candidate package, not GA) | Planned (GA, Q4) | Unknown | Unknown | Unknown | Unknown | R-12; roadmap R4 |
| Security attestation available | No | No | Planned (controls, not audit) | Yes | Unknown | Unknown | Unknown | decision-cloud |
| Support / SLA model | No | No | Unknown | Unknown | Unknown | Unknown | Unknown | not in any source |
| Published price | n/a | n/a | n/a | Unknown | Unknown | Unknown | Unknown | none found |
| Reference customers | No | No | Unknown | Unknown | Unknown | Unknown | Yes (Eaton shortage example; search-summary only) | Palantir PDF (search-summary) |

## 3. Scorecard

Qualitative 0-3 per dimension (0 = absent or unknown, 1 = early or partial, 2 = solid, 3 = strong). **The scale is subjective**, set by the author from the tables above; a 0 for a competitor often means "not evidenced", not "absent". Competitor scores use only what was opened or seen in search results. "Planned" items count as 0 for V2 and 2027 in the delivered score; the "if delivered" column in parentheses assumes the plan lands. Phenomenon Studio is excluded (not a product). TAM/SAM/SOM and commercial rows are about market fit, not vendor size, so competitors are scored 0 (not comparable).

| Dimension | V1 Current | V2 (if delivered) | 2027 (if delivered) | Aera | SAP Ariba (S) | Interos (H) | Palantir |
|---|---|---|---|---|---|---|---|
| Functionality | 1 | 2 (3 with FR-07) | 3 | 3 | 2 | 2 | 3 |
| Architecture | 2 | 2 | 3 | 2 | 1 | 1 | 3 |
| UI/UX | 1 | 2 | 2 | 2 | 1 | 1 | 1 |
| Accessibility | 1 | 2 | 2 | 0 | 0 | 0 | 0 |
| Security | 1 | 1 | 2 | 3 | 0 | 0 | 3 |
| AI governance | 2 | 3 | 3 | 3 | 0 | 0 | 2 |
| Integration | 1 | 1 | 2 | 3 | 1 | 0 | 3 |
| TAM/SAM/SOM (fit, assumption) | 1 | 2 | 3 | 0 | 0 | 0 | 0 |
| Commercial feasibility | 0 | 1 | 2 | 3 | 0 | 0 | 3 |
| Total (of 27) | 10 | 16 | 22 | 19 | 5 | 4 | 18 |

Read the totals as a rough ordering only. Competitors with 0 in accessibility or security are "not evidenced", and Ariba and Interos totals are depressed by thin evidence.

## 4. Key takeaways

**Where SupplyGuard can credibly lead (evidence-based)**

| Area | Why | Caveat |
|---|---|---|
| Enforced approval gate, no ERP write without a recorded approval, with audit | Implemented and tested (governance suite 55 tests) | Aera and Palantir also offer approval and audit; the edge is "enforced, not configurable" (03 sec 7) |
| Deterministic, versioned risk score with evidence coverage and "insufficient evidence" | Planned in FR-04; not found on any opened competitor page | Absence of evidence only; verify before claiming |
| Verified, idempotent write-back and reconciliation (FR-21) | Palantir shows response monitoring and audit; no opened page shows read-back field comparison | Not built yet; claim only after the injected-mismatch test passes |
| Boomi-native packaging for the 30,000+ Boomi customer base (published, ITBrief, 9 Feb 2026) | No opened competitor page mentions Boomi | Four read processes only; execution and correlation processes missing |
| Disruption to affected-PO mapping with cited evidence | Real today; not described on opened Aera or Interos pages | SAP not opened |

**Where it trails**

| Area | Gap |
|---|---|
| External risk data | Ariba (S) claims 600k+ sources and 200+ incident types; Interos claims multi-domain scoring and deep relationship mapping; SupplyGuard has none until R27-02 |
| Real ERP connectivity | Mock ERP only; Aera and Palantir show production connectors and writeback |
| Security attestations | Aera lists SOC 2 Type II, ISO 27001, ISO 42001, HITRUST; SupplyGuard has none and plans controls only |
| Autonomy and policy tooling | Aera has graduated autonomy and Policy Studio; both deferred (RD-01) or not planned |
| Outcome measurement | Aera measures outcome vs expected impact; FR-07 is a cut candidate |
| Execution reality | Execution is `StubExecutionTrigger`; Flow is spec-only; lifecycle, AI usage, billing and ERP status screens run on mocks |

**Dec 2026 items that close the most visible gaps**

| Item | Gap it closes | Effect on score |
|---|---|---|
| FR-02 + FR-21 (execute, verify, reconcile) | Stub execution; trust in write-back | Functionality +1, Integration partly |
| FR-01 backends for mock-only screens | "Mock" screens during judging | Credibility, AI governance (metering) |
| FR-04 deterministic score with coverage | No score vs Ariba and Interos | Functionality, AI governance |
| NFR-05 WCAG 2.2 AA + R-20 merge | Keyboard and contrast defects | Accessibility 1 to 2 |
| NFR-10 demo protection | Public hosted-demo risk | Security (demo only; no attestation) |
| FR-09 minimal + FR-22 Supplier 360 | Lifecycle is mock-only; no single supplier view | Functionality, UI/UX |
| FR-03 impact chain | Partial vs Palantir ontology | Functionality |

Not closed in December regardless: real ERP, external feeds, attestations, autonomy levels.

## 5. Commercial feasibility by version

All figures are ASSUMPTION unless sourced. Price and buyer come from `TAM_SAM_SOM_ANALYSIS.md` section B (no pilot, interview or quote validates them).

| | V1 Current | V2 Dec 2026 | V3 2027 |
|---|---|---|---|
| Who would buy (ASSUMPTION) | Nobody for production. Demo and design-partner interest from mid-market manufacturers already on Boomi | Mid-market manufacturers and distributors on Boomi with a CIO or integration lead as gatekeeper; pilot or design-partner stage | Large-enterprise procurement (CPO economic buyer, VP supply chain sponsor), Boomi-reachable accounts (about 8% of base, 2,400 accounts, ASSUMPTION) |
| Price point (ASSUMPTION) | ACV $12k | ACV $18k | ACV $35k rising to $55k |
| SOM 2029 (ASSUMPTION) | $1.1M | $2.0M | $3.6M |
| Blocker: real ERP adapters | Mock ERP only; A2 "writable ERP" share (50% of 6,000) not real | Mock adapter plus SAP stub; still not sellable to production | SAP S/4HANA adapter R27-01 needs SAP sandbox access (unknown); multi-ERP later |
| Blocker: security attestations | None; throttles and RBAC only | None; NFR-10 protects the demo, not customers | SOC 2-style controls (R27-08); an audit is not scheduled, so enterprise security review may fail |
| Blocker: support | No support model, no SLA | None; three-person team, no owner after hackathon | Needs support, on-call, onboarding; no plan or cost in sources |
| Blocker: billing | None | Estimate only, `invoices: []` | Production billing R27-07 (provider unknown) |
| Go-to-market (ASSUMPTION) | Hackathon demo | Boomi Marketplace candidate (not GA, partner program gated) | Marketplace GA plus partner referral; no paid sales force before 2028 |
| Verdict | Demo asset | Credible hackathon and design-partner story; not a product to sell | Sellable only if the three blockers close; unvalidated |

## 6. Open items for the team

| Item | Needed from |
|---|---|
| Confirm FR-07 keep or cut at the 10 Dec freeze (affects V2 Functionality and Aera comparison) | Roop, Nikhil |
| Open SAP and Interos pages in a browser to replace search-summary rows | Roop |
| Validate ACV and reachability assumptions with Boomi partners | All |
| Confirm Uday owns FR-21 execution and verification | Uday |
