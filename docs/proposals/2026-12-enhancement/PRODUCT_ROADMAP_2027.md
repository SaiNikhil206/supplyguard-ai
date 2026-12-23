# SupplyGuard AI - Product roadmap 2027

Status: PROPOSED - review only, not approved
Baseline: origin/collaboration @ 325a7f3ca311e5073ba04010eba6defd7822b10f
Date: 2026-12-03
Updated 2026-12-04 for BRD V2 (FR-08 and FR-12 explicitly deferred to 2027; customer-order chain, offboarding approval and full lifecycle workflows added to 2027; FR-21, FR-22, NFR-09, NFR-10 and FR-09 minimal are December scope).
Supersedes / revises: `docs/PROJECT_PLAN.md` (adds a post-deadline horizon; Dec 2026 sprint plan unchanged) and `docs/BRD_HLD_LLD.md` section on out-of-scope items.

Market case links point to `TAM_SAM_SOM_ANALYSIS.md` ("TAM" below): case 1 existing, case 2 Dec 2026 enhanced, case 3 2027 enterprise platform. Effort is rough, in member-days at 6 productive hours (from `02_capacity.md`); 2027 estimates are unvalidated assumptions. Cross-team items need Nikhil and/or Uday to confirm.

## 1. Release plan

| Release | Window | Goal | Market case |
|---|---|---|---|
| R0 Hackathon | to 31 Dec 2026 | Demo-ready story on real backends; Marketplace submission candidate | case 1 to 2 |
| R1 | Q1 2027 | Production-grade core: SAP adapter, automation levels (FR-08), billing | case 2 sellable |
| R2 | Q2 2027 | External risk feeds, command bar (FR-12), saved views v2, full lifecycle workflows and offboarding approval | case 2 to 3 |
| R3 | Q3 2027 | Tier-2 mapping, customer-order impact chain (needs an order model), supplier portal, SOC 2-style controls | case 3 |
| R4 | Q4 2027 | Marketplace GA, multi-ERP, enterprise pricing | case 3 |

## 2. Dec 2026 scope (the 31 Dec deliverable)

| FR / task | Item | Status in plan |
|---|---|---|
| FR-01 N-15, N-16, U-13, R-21, R-22 | Backend for mock-only screens (CONTRACTS 11-16) | proposed split, pending sign-off |
| FR-02 U-10, U-11 | ERP execution and retry (**stubbed at baseline**; critical path head) | todo |
| FR-21 U-10, U-11, R-21 | Idempotent write, read-back verification (`VERIFIED`/`MISMATCH`), reconciliation report | proposed, Must |
| FR-03 R-23 | Impact chain view (customer orders "not available (no model)") | proposed; kept in reduced form (R-24 and N-18 are the first cut candidates; final call at the 10 Dec scope freeze) |
| FR-04 N-17 | Deterministic supplier score, weights, evidence coverage (Must, reduced) | proposed |
| FR-05, 06 N-17 | Rising alert, single-source flag | proposed, Should |
| FR-07 N-18 | Outcome tracking | proposed; Should, cut candidate (10 Dec freeze) |
| FR-09 minimal N-16, R-15 follow-up | Qualification and activation with recorded approval and valid documents | proposed, Must (minimal) |
| FR-10, 11, 13 R-24 | Inbox (FR-10 cut candidate), saved views, empty states, expiry tasks | proposed; Should |
| FR-22, NFR-09 R-25 | Supplier 360, visual regression | proposed, Should (new; first Should to drop) |
| FR-14, NFR-10 U-12, R-19 | Hosted backend and frontend, reset script, demo protection, kiosk judge user | R-19 done; U-12 not started |
| FR-15, 16, 17, 18 (mock), 19 | Rehearsal + video, calm UI, Marketplace candidate, mock ERP adapter, Boomi correlation | in progress / todo |

### Explicitly NOT in Dec 2026

| Not included | FR | Why |
|---|---|---|
| Real SAP connector (only mock adapter and an SAP stub) | FR-18, FR-20 | no SAP access; capacity |
| Supplier self-service portal | FR-20 | 2027 |
| Tier-2 / multi-tier supplier mapping | FR-20 | 2027 |
| External risk feeds (news, financial, ESG) | FR-20 | licensing and data cost unknown |
| Production billing and payments (billing screens are mock/backend-light) | FR-20 | 2027 |
| **FR-08** Automation levels beyond full-approval (RD-01) | FR-08 | deferred to 2027; autonomous ERP changes without approval are out in all releases |
| **FR-12** Action command bar (Ctrl+K) (RD-02) | FR-12 | deferred to 2027 |
| Customer orders in the impact chain | FR-03, FR-20 | needs an order model and feed (risk R27) |
| Offboarding approval | FR-09 | 2027 (RD-03) |
| Full lifecycle workflows (multi-step, notifications) | FR-09 | December has only the minimal approval; 30-day expiry tasks are Should |
| SOC 2 audit or certification | - | controls only, later |
| Marketplace GA / partner-approved listing | FR-17 | gated by partner program; candidate only |
| Data Hub golden record (optional N-12) | - | licence unconfirmed |

## 3. 2027 items

| ID | Item | Theme | Value | Depends on | Effort | Quarter | Market case unlocked (TAM) |
|---|---|---|---|---|---|---|---|
| R27-01 | SAP S/4HANA adapter behind canonical ERP layer (reads and PO change write) | Real ERP adapters | Sellable to production ERP users; makes assumption A2 real | FR-18 / U-14, SAP sandbox access (unknown) | 15-20 d | Q1 | Case 1 and 2 (B1 A2, B2) |
| R27-02 | External risk feeds (news, financial, ESG) as event sources into intake | External risk feeds | Early warning before the supplier reports an event | FR-19, licensing decision, U-06 intake | 10-15 d per feed | Q2 | Use case 1 (B4); case 2 to 3 |
| R27-03 | Tier-2 supplier mapping | Tier-2 | Hidden-dependency exposure; extends FR-03 impact chain by tier | R23, new data model, feed data | 15 d | Q3 | Case 3 (B2, large enterprise) |
| R27-04 | Supplier self-service portal (confirm dates, upload documents, respond to disruption) | Supplier portal | Fresh data without manual chasing; feeds FR-09 documents | tenancy for external users (NFR-01), FR-09 | 15-20 d | Q3 | Case 3 |
| R27-05 | **FR-08** Automation levels per tenant: suggest, auto-approve low-risk under amount, full approval | Automation | Higher throughput; enterprise differentiator | N-18 outcome accuracy as trust signal, audit (NFR-03), policy rules | 8-10 d | Q1 | Case 2 to 3 (Growth/Enterprise tiers, B5) |
| R27-06 | **FR-12** Action command bar Ctrl+K | Command bar | Speed for daily users; a11y (NFR-05) | R-24 saved views | 3-4 d | Q2 | Case 2 retention (churn assumption) |
| R27-07 | Production billing: plans, metering from AI usage, invoices via payment provider | Billing | Revenue collection for B5 tiers | FR-01 billing backend, provider choice (unknown) | 10-12 d | Q1 | All cases (B5, B6) |
| R27-08 | SOC 2-style controls: SSO/SAML, access reviews, log retention, secrets management, evidence collection | Security | Passes enterprise security review; CIO gatekeeper | S-04 review, audit (U-05) | 15-20 d, plus external audit cost (unknown) | Q3 | Case 3 (B4 use case 5) |
| R27-09 | Marketplace GA: partner approval, listing review, package v1.0, support process | Marketplace GA | Discovery channel into Boomi base | Partner program (unknown), R-12 candidate, dry run | 5-8 d plus partner wait | Q4 (earlier if approved) | All cases (B7) |
| R27-10 | Multi-ERP (second adapter, e.g. Oracle or Dynamics) | Real ERP adapters | Widens reachable accounts | R27-01 | 12-15 d | Q4 | Case 3 |
| R27-11 | Full lifecycle workflows beyond FR-09 minimal: offboarding approval (RD-03), notifications, expiring-document tasks if not delivered in Dec (FR-09 full) | Lifecycle | Compliance evidence | N-16, R-24, R27-04 | 6-8 d | Q2 | Case 2 pharma segment (B3) |
| R27-12 | Customer pilots and ACV validation (not code) | Validation | Replaces assumptions A1-A7 with data | Marketplace candidate, hosted demo | ongoing | Q1 | Whole TAM file Section B |
| R27-13 | Customer orders in the impact chain: order and plant model, feed from the ERP adapter, chain level made real (FR-03 full) | Impact chain | Shows what the exposed POs feed | R-23, order model decision (D12), R27-01 | 10-12 d | Q3 | Case 3 |

## 4. Sequencing logic

| Rule | Reason |
|---|---|
| R27-12 runs first and gates spend on R27-02..R27-04. | Every ACV and churn number is an assumption. |
| R27-01 before any paid sale. | Mock ERP only today; the product is not sellable to production ERP users. |
| R27-05 needs outcome data (N-18), so Q1 ships it opt-in, low-risk only. | Automation without a measured accuracy KPI weakens NFR-03. |
| R27-08 before large-enterprise targeting. | Case 3 SAM relies on enterprise accounts that require security review. |
| R27-09 waits on the Boomi partner team answer. | Listing process is unknown. |

## 5. Risks and open questions

| Item | Owner to confirm |
|---|---|
| SAP sandbox access | Uday / Boomi partner contacts |
| Team availability in 2027 (hackathon team is 3 people; no sales force assumed) | all |
| External feed licensing cost | Nikhil |
| Payment provider choice | Roop / Uday |
| Boomi account continuity after 31 Dec 2026 (OPEN in `docs/BOOMI_ENV.md`) | Uday |
