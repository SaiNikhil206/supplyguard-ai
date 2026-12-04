# BRD V1 baseline: "SupplyGuard AI - Enhancement BRD and Plan (Dec 2026)", 2026-12-03, draft for review

Source: Claude Doc https://claude.ai/artifact/KkscrZEJJAdNBYxMJ7XsyN, revision 9, unchanged since it was written. This is a text export used as the V1 baseline for the V2 revision. The delivery-plan timeline drawing is summarised as a table.

## Executive summary
By 31 Dec 2026, SupplyGuard AI must move from "screens on mock data" to a working loop on real backends:
1. Detect a disruption.
2. Show its full impact chain.
3. Recommend a governed fix.
4. Execute it in the ERP.
5. Learn from the outcome.

Five areas still need work:
- **Backend for the mock-data screens:** Supplier Lifecycle, AI Usage & Billing, capability state, ERP status and Profile.
- **Three ideas from market leaders, scoped to 28 days:**
  - an impact-chain view (Palantir)
  - a multi-factor supplier risk score with early warnings (Interos)
  - recommendation outcome tracking (Aera)
- **Simple lifecycle workflows:** stage moves with approval (SAP Ariba). No supplier self-service portal.
- **Enterprise UX polish:** a "My work" inbox, saved views, a command bar for actions, and guided empty states (Phenomenon Studio).
- **Locked demo path:** hosted frontend and backend, an end-to-end rehearsal, and a submission package.

Everything new keeps the existing rules: tenant isolation, no ERP write without a recorded approval, AI output validated before it is actionable, and a full audit trail.

## Current state (3 Dec 2026)
The core risk loop runs on the real Django backend. The five newest screens run on mock data only. Nothing is hosted yet.

| Area | What exists | Backend | Gap |
|---|---|---|---|
| Executive dashboard | KPI tiles, trends, severity donut, status pipeline, recovery gauge, top suppliers | Real | No outcome or accuracy metrics |
| Suppliers | List, filters, detail, risk badge, disruption history | Real | Risk is one level, not a multi-factor score |
| Risk Command Center | Cases, AI analysis with evidence, timeline, demo simulate | Real | No impact-chain view (event to customer orders) |
| Recommendations and approvals | Ranked options; approve, reject or request changes; ERP execution | Real (retry pending U-11) | No record of whether the fix worked |
| What-if | Delay and supplier-switch estimates | Real | - |
| Supplier Lifecycle | Pipeline by stage, documents, scorecard, offboarding checklist | Mock only | N-16 backend |
| AI Usage & Billing | Usage charts, credits, invoices, limits; Active/Paused/Blocked with approve-and-resume | Mock only | N-15 backend, R-21 billing |
| Integration and ERP status | Boomi health, ERP pill and card, sync status | Partly real | R-21 erp-status, U-14 adapter |
| Audit, settings, profile | Audit search, tenant thresholds, users, profile edit | Real (profile save is mock) | U-13 `PATCH /me` |
| UX | Calm v3.1 palette, keyboard access, skip link, dark mode | - | Inbox, saved views, command bar |
| Hosting | Vercel config for the frontend (R-19) | Not deployed | U-12 backend hosting |

The API contract for the mock-only screens is drafted in R-22 (CONTRACTS sections 11-16), waiting for Nikhil and Uday to sign off.

## Market research
The leaders share one pattern:
1. Monitor continuously.
2. Rank work in an inbox.
3. Explain every number back to its source.
4. Act with graded autonomy.
5. Learn from the outcome.

SupplyGuard already detects, explains and approves. It does not yet rank work, learn from outcomes or score multi-factor risk.

Disruption context: 55% of firms had a supplier disruption in the past 6 months (RapidRatings 2025), and 63% report higher-than-expected losses (WTW 2025).

| Platform | What they do (how it works) | What we adopt | Requirement |
|---|---|---|---|
| Aera Decision Cloud | Recommendations land in an inbox ranked by urgency and impact. Every figure traces to source. Autonomy is set per decision (advise, assist, automate). A decision ledger records reasoning and outcome, and results feed future recommendations. | Inbox ranked by impact; predicted vs actual outcome per decision; automation levels kept optional | FR-07, FR-08, FR-10 |
| SAP Ariba SLP | Registration questionnaires; qualification with statuses (preferred, authorized, restricted); weighted performance scorecards; alerts on expiring certificates | Approved stage moves, document expiry tasks, weighted scorecard | FR-09, N-16 |
| Interos | Multi-factor risk score (financial, operational, geopolitical, cyber, ESG, restrictions); continuous monitoring with alerts; multi-tier mapping; geospatial views | 5-factor score from our own data, "risk rising" alerts, single-source flag. No external feeds, no tier-2 mapping. | FR-04, FR-05, FR-06 |
| Palantir Foundry ontology | Data merged into connected objects and links; actions write back to operational systems; scenarios estimate impact; agents propose actions staged for human review | Impact chain over supplier, PO, item, plant and order; every node opens its record; write-back only after approval | FR-03, U-14 |
| Phenomenon Studio | Product design agency; emphasises streamlined flows, modular design systems, accessible design and billing UX | Calm design system (done in R-20), guided empty states, saved views, a clear billing page | FR-11, FR-13, R-16 |

Verification: Aera, Palantir and Phenomenon pages were opened. SAP and Interos pages blocked direct access, so those rows come from search summaries.

## Goals, success measures and non-goals
The demo must show one disruption travel the whole loop on real backends in under 5 minutes, with every number traceable to its source.

| Goal | Success measure | Target |
|---|---|---|
| Real end-to-end loop | Event to ERP update, with no mock endpoints in the demo path | 100% of demo screens on real APIs |
| Fast detection | Event received to risk case with AI analysis | Under 10 s (event) + under 60 s (analysis) |
| Explainable impact | Every case shows supplier, POs, items, exposure and evidence links | All open cases |
| Governed AI | Every ERP write has an approval; every AI run is metered and can be stopped | 0 unapproved writes; budget stop tested |
| Learning loop | Executed recommendations show predicted vs actual outcome | Outcome recorded for 100% of closed cases |
| Usable at a glance | Keyboard reachable, AA contrast, one action from inbox to decision | axe: 0 serious issues on main pages |
| Hosted and reproducible | Frontend and backend reachable over HTTPS; seed reloadable | Demo URL live by 24 Dec |

Non-goals for 2026:
- No supplier self-service portal or external supplier logins.
- No sub-tier (tier-2/3) supplier mapping.
- No fully automatic ERP changes without approval.
- No real SAP connection; the SAP adapter stays a stub.
- No external risk data feeds (news, financial, ESG vendors). Risk factors come from our own seed, PO and event data.
- No production billing or payments. Invoices stay empty until a real billing source exists.

## Functional requirements
Priority: Must = needed for the demo and submission. Should = planned if time allows. Could = only if everything else is done.

| ID | Module | Requirement | Priority | Acceptance |
|---|---|---|---|---|
| FR-01 | Backend completion | Lifecycle, AI usage, limits, capability state, billing, ERP status and profile APIs per CONTRACTS 11-16 | Must | All mock-only screens work with `VITE_API_MOCK=false` |
| FR-02 | Backend completion | Retry a failed ERP execution (manager, retryable errors only) | Must | Retry from the Approval Center updates the PO and the timeline |
| FR-03 | Impact chain | Case detail shows event, then supplier, affected POs, items, plants, customer orders at risk, as one clickable graph with exposure per node | Must | Each node opens its record; totals match the case exposure |
| FR-04 | Risk intelligence | Supplier risk score 0-100 from 5 factors: delivery performance, disruption history, single-source concentration, geography, quality | Must | Score and factor breakdown on supplier detail; formula documented |
| FR-05 | Risk intelligence | "Risk rising" early warning when a supplier score rises by 15+ points in 30 days or crosses High | Should | Alert appears in the inbox and on the dashboard; audit row written |
| FR-06 | Risk intelligence | Single-source flag: items with only one qualified supplier | Should | Flag on item and supplier; count on dashboard |
| FR-07 | Decision learning | After execution, record actual delay and cost against the AI prediction | Must | Closed case shows predicted vs actual; dashboard shows accuracy % |
| FR-08 | Decision learning | Automation level per tenant: suggest only / auto-approve low-risk changes under a set amount / full approval | Could | Auto-approved actions still create an approval record by a named rule |
| FR-09 | Supplier lifecycle | Stage changes (onboarding to qualified to active) need an approver; expiring documents raise tasks 30 days ahead | Should | A stage move without approval is refused; the task appears in the inbox |
| FR-10 | UX | "My work" inbox: cases, approvals, expiring documents and alerts waiting for me | Must | One list, filter by type, opens the item in one click |
| FR-11 | UX | Saved views on the Suppliers, Risk and Lifecycle tables | Should | View saved per user and restored on return |
| FR-12 | UX | Command bar (Ctrl+K) for actions: open a case or supplier, approve, run a simulation | Could | Keyboard only; respects roles |
| FR-13 | UX | Guided empty states with the next action | Should | Every list has an empty state with a primary action |
| FR-14 | Demo and delivery | Hosted frontend (Vercel) and backend (Render or similar) with seed data and demo users | Must | Public HTTPS URL; reset script restores the demo in under 2 min |
| FR-15 | Demo and delivery | End-to-end rehearsal script and video with 4 scenarios | Must | Two timed rehearsals, under 5 min each |

## Non-functional requirements
The existing platform rules apply to every new feature without exception.

| Area | Requirement |
|---|---|
| Tenancy | Tenant comes only from the JWT or API key. Every query is tenant-filtered. Another tenant's id answers like a missing one. |
| Security | Role checks on every route (ADMIN, PROCUREMENT_MANAGER, OPS_MANAGER, VIEWER). No secrets in git or logs. Rate limits on auth and agent calls. |
| Governance | No ERP write without a recorded approval. RiskCase states change only through the workflow service. Every decision, limit change and resume writes an audit row with a correlation id. |
| AI | Output is schema-validated and fact-checked before it is actionable. Missing data is stated, never invented. Usage is metered per agent. The budget stop is enforced before each agent call. |
| Accessibility | WCAG 2.1 AA contrast. Full keyboard use. Visible focus. Screen-reader labels on charts. |
| Performance | Dashboard under 2 s on seed data. Event to case under 10 s. Lists paginated. |
| Reliability | A Boomi or agent failure leaves the case in a recoverable state with a retry path. Demo reset script. |
| Quality | Tests with every feature (pytest, Vitest). Lint, typecheck and build green before merge. Reviewer sign-off. |

## Delivery plan
All backend gaps close by 20 Dec and hosting by 22 Dec. The last week is rehearsal and submission.

| Task | Owner | Window |
|---|---|---|
| R-22 CONTRACTS sign-off | Roop | 3-6 Dec |
| U-10 ERP execution | Uday | 4-10 Dec |
| Scope freeze | - | 10 Dec |
| R-23 impact chain view | Roop | 8-12 Dec |
| U-13 profile API | Uday | 8-9 Dec |
| U-11 retry and errors | Uday | 8-13 Dec |
| N-15 AI governance | Nikhil | 8-16 Dec |
| N-17 risk score and alerts | Nikhil | 9-15 Dec |
| N-16 lifecycle backend | Nikhil | 10-18 Dec |
| R-21 billing and ERP status | Roop | 12-16 Dec |
| N-18 outcome tracking | Nikhil | 14-18 Dec |
| U-14 ERP adapter | Uday | 14-20 Dec |
| R-24 inbox and saved views | Roop | 15-19 Dec |
| U-12 hosting | Uday | 16-22 Dec |
| N-14 end-to-end tests | Nikhil | 19-23 Dec |
| Demo URL live | - | 24 Dec |
| S-03 timed rehearsals | Roop | 24-27 Dec |
| S-05 submission package | Roop | 28-31 Dec |

Uday's U-10, U-11 and U-12 stay first in his queue because the demo depends on them. New tasks: R-23 (FR-03, depends on R-22), N-17 (FR-04/05/06, depends on N-04), N-18 (FR-07, depends on U-10), R-24 (FR-10/11/13, depends on N-17).

## Risks, open decisions and review points
The biggest risk is Uday's load: the demo path (U-10, U-11, U-12) and the new backend work both sit with him.

| Risk | Effect | Fallback |
|---|---|---|
| Uday's queue slips (U-10 execution, U-11 retry, U-12 hosting) | Demo runs on local only; no ERP write in the demo | Move U-13 to Roop (portal pattern); cut U-14 to the mock adapter only |
| CONTRACTS sign-off delayed | N-15, N-16 and R-21 start late | Build against the R-22 draft; record changes in a changelog line |
| Free hosting sleeps or has limits | First demo request takes 30-60 s | Warm-up call before the demo; keep a local backup run |
| New risk score disagrees with current risk levels | Confusing numbers on screen | Show the score with its factor breakdown; keep the old level as a label for one release |
| Scope creep from the benchmark ideas | Must items slip | Freeze scope on 10 Dec; Could items only after all Must items pass |

Decisions for Roop to make in this review:
- [ ] Keep FR-03 impact chain as Must, or move it to Should?
- [ ] FR-04 risk score: are the 5 factors right?
- [ ] FR-08 automation levels: keep as Could, or drop?
- [ ] FR-12 command bar: keep as Could, or drop?
- [ ] Lifecycle approvals (FR-09): Should, or leave lifecycle read-only?
- [ ] Keep the two task-file edits the R-22 session made to NIKHIL.md and UDAY.md, or have Nikhil and Uday paste their own blocks?
- [ ] Scope freeze date: 10 Dec?
