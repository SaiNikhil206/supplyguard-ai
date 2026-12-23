# SupplyGuard AI - TAM / SAM / SOM analysis

Status: PROPOSED - review only, not approved
Baseline: origin/collaboration @ 325a7f3ca311e5073ba04010eba6defd7822b10f
Date: 2026-12-03
Supersedes / revises: nothing in the repo today; adds market sizing to `docs/PRODUCT_STRATEGY.md` (proposed new section "Market and pricing").

Source: market research of 3 Dec 2026 (`04_market.md`). "opened" = page fetched and read. "search-summary" = seen in search results only. Many publisher pages show only a "last updated" date, so that date is given where no first-publication date was found.

## Section A - Published figures only

| # | Publisher | Definition | Value (year) | CAGR | URL | Pub. date | Status |
|---|---|---|---|---|---|---|---|
| 1 | Mordor Intelligence | Supply chain risk management (SCRM), software + services; software = 68.24% of 2025 revenue. Large enterprise 64.47%, SME fastest (16.19% CAGR). N. America 38.63%, APAC fastest (14.16%). | $5.12B (2026) to $9.48B (2031) | 13.11% 2026-31 | https://mordorintelligence.com/industry-reports/supply-chain-risk-management-market | 2026 edition, date not shown | opened |
| 2 | Fortune Business Insights | SCRM: "identify, assess and mitigate risks across global supply networks"; software ~65%, services ~35%. APAC ~28%. India named only as a contributor. | $5.02B (2025); $5.85B (2026); $16.93B (2034) | 14.21% 2026-34 | https://www.fortunebusinessinsights.com/supply-chain-risk-management-Industry-103757 | last updated 16 Nov 2026 | opened |
| 3 | GII Research (listing) | SCRM software only | $2.1B (2024) | 12.3% 2026-33 | https://www.giiresearch.com/report/sky1920889-supply-chain-risk-management-software-market-size.html | unknown | search-summary |
| 4 | Technavio | AI for supply chain risk intelligence platforms (narrow) | $1.21B "market opportunity" | 20.5% 2025-30 | https://www.technavio.com/report/ai-for-supply-chain-risk-intelligence-platforms-market-industry-analysis | unknown | search-summary |
| 5 | ABI Research via SupplyChain247 | SCRM tools (outlier) | $5B by 2032 | 35% | https://www.supplychain247.com/article/abi-research-supply-chain-risk-management-market-5-billion-by-2032/robotics | unknown | search-summary |
| 6 | DataHorizzon / OG Analysis / GII | Supplier relationship management (SRM) software; scope varies widely | $10.7B (2025, OG); $13.69B (2025, GII); $15.55B (2024, DataHorizzon) | 10.7-12.1% (low outlier 6.3%) | https://www.globenewswire.com/news-release/2024/05/10/2879475/0/en/Supplier-Relationship-Management-Software-Market-To-Reach-USD-35.1-Billion-By-2032-DataHorizzon-Research.html | 10 May 2024 (DataHorizzon) | search-summary |
| 7 | MarketsandMarkets | Supply chain management (SCM) overall; outer bound only | $38.51B (2025) to $58.42B (2030) | 8.7% | https://www.marketsandmarkets.com/PressReleases/supply-chain-management.asp | unknown | search-summary |
| 8 | IMARC | SCM software, India (supplier mgmt, order processing, forecasting, logistics) | $752.3M (2025) to $1,663.1M (2034) | 8.94% 2026-34 | https://www.imarcgroup.com/india-supply-chain-management-software-market | last-updated shown on page | opened |
| 9 | IMARC | SCRM, India; software + services | $148.0M (2025) to $386.6M (2034) | 10.92% 2026-34 | https://www.imarcgroup.com/india-supply-chain-risk-management-market | last updated 29 Jul 2026 | opened |
| 10 | Grand View Research; MarketsandMarkets | Decision intelligence (AI/ML/analytics for business decisions) | $17.8B (2025) to $53.2B (2033); alt. $13.3B (2024) to $50.1B (2030) | 14.4% 2026-33 (GVR); 24.7% (M&M) | https://www.grandviewresearch.com/industry-analysis/decision-intelligence-market-report | unknown | opened (GVR) |

Gaps: no India SRM figure, no APAC SCRM dollar figure, no supply-chain-only decision-intelligence figure.

### Overlap and no-double-count rules

| Rule | Reason |
|---|---|
| Use rows 1 and 2 (SCRM) as the only primary top-down base. | They agree at about $5B for 2025/26. |
| Rows 3 and 4 are subsets of SCRM; row 5 duplicates it. Never add them. | Narrower scope of the same spend. |
| SRM (row 6) is adjacent; never add it to SCRM. | Supplier-risk modules sit inside SRM suites (Ariba SLP, Coupa). |
| SCM (7, 8) and decision intelligence (10) are outer bounds only. | They contain SCRM-type spend. |
| India (row 9) is inside global (rows 1 and 2). Never add India to global. | Same spend, regional cut. |
| Cases 1, 2 and 3 in Section B are alternatives for one product. Never add them. | Case 3 includes case 2's accounts, upsold. |
| Scope gap: row 3 ($2.1B, 2024) vs Mordor's implied software value (5.12 x 68.24% = $3.5B, 2026) differ by about 40%. | Publisher scopes differ. Use ranges, not point estimates. |

## Section B - Modelled figures (ASSUMPTIONS)

Everything in this section is an assumption unless it says "computed from Section A". No customer count, ACV, churn or reachability number is validated by a pilot or interview.

### B1. Inputs

| ID | Input | Value | Label |
|---|---|---|---|
| P1 | Global SCRM 2026 / CAGR | $5.12B / 13.11% | published (row 1) |
| P2 | Software share; large enterprise share | 68.24%; 64.47% (non-large 35.53%) | published (row 1) |
| P3 | India SCRM 2025 / CAGR | $148M / 10.92% | published (row 9) |
| P4 | Boomi customers | 30,000+ (4 Feb 2026 press release; ITBrief 9 Feb 2026, opened: https://itbrief.com.au/story/boomi-hits-30-000-customers-as-ai-integration-surges) | published |
| C1 | 2029 global SCRM = 5.12 x 1.1311^3 | $7.41B; software $5.06B; non-large $1.80B | computed from P1, P2 |
| C2 | India SCRM 2027 / 2029 | about $182M / about $224M | computed from P3 |
| A1 | Boomi base in manufacturing/distribution/retail/3PL with an ERP | 20% = 6,000 | assumption |
| A2 | Of those, running an ERP the product can write to | 50% = 3,000 | assumption (needs real ERP adapters) |
| A3 | India share of Boomi base | 6% (about 270 mid-market manufacturer accounts) | assumption, no source |
| A4 | Software market that is mid-market and Boomi-reachable | 5% | assumption |
| A5 | ACV | (1) $12k, (2) $18k, (3) $35k rising to $55k | assumption |
| A6 | Go-to-market: Boomi partner and marketplace referral, small team, no paid sales force before 2028 | - | assumption |
| A7 | Churn | annual logo churn | assumption |

### B2. TAM / SAM / SOM by case

Global figures use 2029. SOM is the base-scenario 2029 ARR from B6.

| Case | TAM (top-down) | SAM (top-down / bottom-up) | SOM (base, 2029 ARR) |
|---|---|---|---|
| 1. Existing SupplyGuard (mid-market manufacturers on Boomi; mock ERP only) | Global SCRM software $5.06B, of which non-large $1.80B | Top-down: $1.80B x 50% industry fit x 5% = about $45M. Bottom-up: 2,250 accounts (3,000 x 75% mid-market) x $12k = $27M. Reconcile at $27-45M. | $1.1M |
| 2. Dec 2026 enhanced release (impact chain, risk score, outcome tracking (if N-18 is kept), ERP execution; ACV up) | Same $5.06B; execution/recovery has no separate published market; decision intelligence ($53B, 2033) is an outer bound only | Bottom-up: 3,000 x $18k = $54M. Top-down: $1.80B x 50% x about 6% = about $54M. | $2.0M |
| 3. Full 2027 enterprise platform | Same $5.06B; large-enterprise share 64.47% = $3.26B | Top-down: $3.26B x 5% = about $163M. Bottom-up: 2,400 enterprise-grade accounts (8% of base) x $55k = about $132M. | $3.6M |

India (bottom-up, assumption): case 1 = 270 x $12k = about $3.2M SAM (top-down TAM about $224M, computed from row 9). Case 2: 270 x $18k = about $4.9M. Case 3 India: not modelled, because no India enterprise-share figure exists. India SOM is not modelled separately; validate with Boomi India partners.

Base SOM is 4.0% of case 1 bottom-up SAM, 3.7% of case 2 and 2.7% of case 3. Plausible for three years, untested.

### B3. Segments

| Segment | Sizing evidence | Fit (assumption) |
|---|---|---|
| Manufacturing ~28%, retail ~20%, automotive ~19%, CPG ~18%, chemical ~15% | Fortune (tags overlap; do not sum) | Primary. PO-level exposure with long lead times. |
| Retail / consumer goods 23.12%; healthcare and pharma fastest at 14.19% CAGR | Mordor | Pharma later: approval and audit trail are the selling point. |
| Discrete manufacturing and electronics | no separate sizing | Best fit, deep BOMs. |
| 3PL | no sizing | Data source more than buyer. |
| India segment split | not found | Unknown. |

### B4. Buyer personas and commercial use cases

| Persona (assumption, no source) | Cares about |
|---|---|
| CPO (economic buyer) | spend at risk, resilience reporting |
| VP Supply Chain / COO (sponsor) | service level, expedite cost avoided |
| Category manager (daily user) | recovery options, evidence |
| Procurement ops / buyer | executes the approved ERP change |
| CIO / integration lead (gatekeeper) | ERP connectivity, tenancy, security, audit; already owns the Boomi licence |

| # | Commercial use case | Roadmap link |
|---|---|---|
| 1 | Early warning on disruption mapped to open POs | R27-02 external risk feeds |
| 2 | Quantified exposure per PO and line, with cited evidence | FR-03 impact chain |
| 3 | Recovery recommendation (expedite, alternate source, reschedule) | existing |
| 4 | Approval, then ERP write-back with audit trail: proposed differentiator against monitoring-only tools (my view, not verified against competitors' roadmaps) | FR-02, FR-18 |
| 5 | Compliance evidence (due-diligence regimes such as EU CSDDD, cited by Mordor as a growth driver) | R27-08 controls |

### B5. Pricing tiers (proposed, ASSUMPTION) vs benchmarks

| Tier (proposed) | Price per year | Target | Case |
|---|---|---|---|
| Starter | $12k | mid-market, 1 ERP, manual approval | 1 |
| Growth | $18k-$30k | mid-market, AI governance, outcome tracking | 2 |
| Enterprise | $35k-$70k | multi-ERP, SSO, SOC 2-style controls, automation levels | 3 |

| Benchmark | Finding | Label |
|---|---|---|
| Resilinc | vendor page reportedly $150k-$300k per year (lower-tier text garbled); SelectHub shows from $1,400 monthly, distrusted | unverified (https://resilinc.com/?p=8529) |
| Interos | AWS Marketplace, price on request | unverified |
| Everstream, riskmethods | no figures found | unverified |
| Category | "low six figures ... to several hundred thousand" (comparison site) | estimate, search-summary |
| SAP Ariba SLP | upon request; sibling products priced per user per year | estimate |
| Boomi platform | four tiers (Professional to Enterprise Plus), talk to sales | public tiers, price unverified (https://boomi.com/pricing/) |
| Boomi app in HubSpot marketplace | $9,948 per year, display only | weak low-end anchor |

Read-across: enterprise risk platforms sit around $100k-$300k+ (unverified). A $12k-$70k ACV undercuts them; that is a positioning assumption, not evidence that mid-market buyers will pay it.

### B6. Three-year scenarios 2027-2029 (year-end customers / ARR = customers x ACV; net of churn)

| Case | Scenario | Churn | 2027 | 2028 | 2029 |
|---|---|---|---|---|---|
| 1 ($12k) | Conservative | 20% | 8 / $0.10M | 20 / $0.24M | 36 / $0.43M |
| 1 | Base | 15% | 15 / $0.18M | 45 / $0.54M | 95 / $1.14M |
| 1 | Aggressive | 10% | 30 / $0.36M | 100 / $1.20M | 220 / $2.64M |
| 2 ($18k) | Conservative | 18% | 6 / $0.11M | 18 / $0.32M | 35 / $0.63M |
| 2 | Base | 12% | 15 / $0.27M | 50 / $0.90M | 110 / $1.98M |
| 2 | Aggressive | 8% | 30 / $0.54M | 110 / $1.98M | 260 / $4.68M |
| 3 | Conservative | 12% | 4 @ $30k / $0.12M | 12 @ $35k / $0.42M | 25 @ $40k / $1.00M |
| 3 | Base | 8% | 8 @ $35k / $0.28M | 28 @ $45k / $1.26M | 65 @ $55k / $3.58M |
| 3 | Aggressive | 6% | 15 @ $40k / $0.60M | 60 @ $55k / $3.30M | 140 @ $70k / $9.80M |

Sanity checks: aggressive case 1 2029 is 220 of 2,250 accounts (9.8% penetration); aggressive case 3 2029 $9.8M is about 6-7% of its SAM. Both are stretch cases.

### B7. Boomi Marketplace commercialization strategy

| Fact or step | Status |
|---|---|
| Boomi has 30,000+ customers; partners touch nearly two-thirds of ACV (Boomi partner blog, search-summary, undated); "hundreds" of partner marketplace assets (ITBrief, opened) | published |
| Marketplace is a discovery and trust channel into the Boomi base, not a proven revenue channel; no paid-listing count or transaction data found | finding |
| Submission process, eligibility, paid vs free listings, revenue share | UNKNOWN. Behind the partner portal. Ask the Boomi partner team. Treat any revenue-share % as unknown. |
| Listing is gated on approved Technology Partner status (`docs/PRODUCT_STRATEGY.md`); Dec 2026 delivers a submission candidate only | known |
| Proposed motion (assumption): free or low-cost accelerator listing for lead generation, then paid SaaS (Starter/Growth) sold direct or via AWS Marketplace private offer (Boomi itself sells there) | assumption |
| Accelerator ships against the mock ERP; a real SAP adapter (2027) is needed before A2 holds | dependency |

### B8. Caveats

- Publisher definitions differ (software vs software + services).
- Marketplace revenue share or co-sell terms could cut net ARR; unknown.
- Competitor pricing is largely unverified.
- Case 1 is not sellable to production ERP users until real adapters exist.
