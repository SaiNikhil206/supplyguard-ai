# SupplyGuard AI - market research (as of 3 Dec 2026)

Legend: PUBLISHED = number from a publisher. ASSUMPTION = mine. "opened" = I fetched the page; "search-summary" = search result only. Many publisher pages carry only a "last updated" date, not a first-publication date; I give that date and say so.

## 1. Published market figures

| # | Market (publisher definition) | Value / year | CAGR | Region | Publisher, date | URL | Status |
|---|---|---|---|---|---|---|---|
| 1 | Supply chain risk management (SCRM), software + services. No formal definition on page; software = 68.24% of 2025 revenue. | $5.12B (2026) -> $9.48B (2031) | 13.11% 2026-31 | Global. N. America 38.63%; APAC fastest at 14.16% CAGR. Large enterprise 64.47%, SME fastest at 16.19% CAGR. Retail/consumer goods 23.12%. | Mordor Intelligence, 2026 edition (date not shown) | https://mordorintelligence.com/industry-reports/supply-chain-risk-management-market | opened |
| 2 | SCRM, "identify, assess and mitigate risks across global supply networks". Software ~65%, services ~35%. | $5.02B (2025); $5.85B (2026); $16.93B (2034) | 14.21% 2026-34 | Global. APAC ~28% share. India named only as a contributor, no India figure. Industry shares: manufacturing ~28%, retail ~20%, automotive ~19%, CPG ~18%, chemical ~15% (overlapping tags; do not sum to 100%). | Fortune Business Insights, last updated 16 Nov 2026 | https://www.fortunebusinessinsights.com/supply-chain-risk-management-Industry-103757 | opened |
| 3 | SCRM software only | $2.1B (2024) | 12.3% 2026-33 | Global | GII Research listing | https://www.giiresearch.com/report/sky1920889-supply-chain-risk-management-software-market-size.html | search-summary, date unknown |
| 4 | AI for supply chain risk intelligence platforms (narrow) | $1.21B "market opportunity" | 20.5% 2025-30 | Global | Technavio, date unknown | https://www.technavio.com/report/ai-for-supply-chain-risk-intelligence-platforms-market-industry-analysis | search-summary |
| 5 | SCRM tools (outlier) | $5B by 2032 | 35% | Global | ABI Research via SupplyChain247, date unknown | https://www.supplychain247.com/article/abi-research-supply-chain-risk-management-market-5-billion-by-2032/robotics | search-summary |
| 6 | SRM software (scope varies widely) | $10.7B (2025, OG Analysis); $13.69B (2025, GII); $15.55B (2024, DataHorizzon) | 10.7-12.1% (low outlier 6.3%) | Global | DataHorizzon, 10 May 2024 (GlobeNewswire); OG Analysis; GII | https://www.globenewswire.com/news-release/2024/05/10/2879475/0/en/Supplier-Relationship-Management-Software-Market-To-Reach-USD-35.1-Billion-By-2032-DataHorizzon-Research.html | search-summary |
| 7 | Supply chain management (SCM) overall - outer bound only | $38.51B (2025) -> $58.42B (2030) | 8.7% | Global | MarketsandMarkets, date unknown | https://www.marketsandmarkets.com/PressReleases/supply-chain-management.asp | search-summary |
| 8 | SCM software, India. Includes supplier management, order processing, forecasting, logistics. | $752.3M (2025) -> $1,663.1M (2034) | 8.94% 2026-34 | India | IMARC, last-updated date shown on page (not recorded) | https://www.imarcgroup.com/india-supply-chain-management-software-market | opened |
| 9 | SCRM, India. Software + services, operational/financial/geopolitical/cyber risk. | $148.0M (2025) -> $386.6M (2034) | 10.92% 2026-34 | India | IMARC, last updated 29 Jul 2026 | https://www.imarcgroup.com/india-supply-chain-risk-management-market | opened |
| 10 | Decision intelligence (AI/ML/analytics for business decisions) | $17.8B (2025) -> $53.2B (2033); alt: $13.3B (2024) -> $50.1B (2030, MarketsandMarkets, 24.7% CAGR) | 14.4% 2026-33 (Grand View) | Global | Grand View Research; MarketsandMarkets | https://www.grandviewresearch.com/industry-analysis/decision-intelligence-market-report | opened (Grand View) |

Gaps: no India SRM figure, no APAC SCRM dollar figure (only the ~28% share, #2), no supply-chain-only decision-intelligence figure.

**Overlap rules (to avoid double counting).**
- Use only rows 1/2 (SCRM) as the primary top-down base. Rows 3 and 4 are subsets of it, and 5 is a duplicate of it.
- SRM (6) overlaps SCRM wherever supplier-risk modules sit inside SRM suites (Ariba SLP, Coupa). Treat it as adjacent and never add it.
- SCM (7, 8) and decision intelligence (10) fully contain SCRM-type spend. Outer bounds only.
- India (9) is already inside global (1/2). Do not add India to global.
- Cases (a), (b), (c) below are alternatives for the same product. Never add them together.
- Inconsistency: rows 1 and 2 give a similar 2025/26 size (about $5B), but row 3 (software only) is $2.1B for 2024 against Mordor's implied software ~$3.5B for 2026 (computed: 5.12 x 68.24%). Publisher scopes differ by about 40%.

## 2. Segments and personas

**Segments** (sizing evidence only from rows 1/2; the rest is qualitative).
- Manufacturing ~28%, automotive ~19%, CPG ~18%, retail ~20%, chemical ~15% (Fortune, overlapping tags). Retail/consumer goods 23.12% and healthcare/pharma fastest at 14.19% CAGR (Mordor).
- Discrete manufacturing and electronics: no separate sizing found. Best fit for PO-level exposure (deep BOMs, long lead times).
- Pharma: regulated, so approval and audit trail are a selling point. No sizing found.
- 3PL: no sizing found. Better as a data source than a buyer.
- Not found: any published India segment split.

**Personas** (my analysis, no source).
- CPO: economic buyer. Cares about spend at risk, resilience reporting, vendor consolidation.
- VP Supply Chain / COO: sponsor. Cares about service level and expedite cost avoided.
- Category manager: daily user. Needs recovery options (alternate supplier, expedite, split PO) and evidence.
- Procurement ops / buyer: executes the approved ERP change. Needs fewer manual spreadsheets.
- CIO / integration lead: gatekeeper. Cares about ERP connectivity, tenancy, security, audit trail. For a Boomi-based product this person already owns the Boomi licence, which is the channel advantage.

**Commercial use cases.**
1. Early warning on supplier disruption (weather, strikes, insolvency, port delays), mapped to open POs.
2. Quantified exposure per PO and line, with cited evidence.
3. Recovery recommendation (expedite, alternate source, reschedule).
4. Approval workflow, then ERP write-back with audit trail. Main differentiator against monitoring-only tools such as Resilinc and Interos (my view, not verified against their current roadmaps).
5. Compliance evidence (due-diligence regimes such as the EU CSDDD, cited by Mordor as a growth driver).

## 3. Pricing benchmarks

| Tool | Finding | Label | Source |
|---|---|---|---|
| Resilinc | Vendor page reportedly lists tiers around $150k-$300k per year; lower tier text garbled. SelectHub shows from $1,400 monthly, which I distrust. G2: no vendor pricing. | unverified | https://resilinc.com/?p=8529 ; https://www.selecthub.com/p/supply-chain-risk-management-software/resilinc/ (search-summary) |
| Interos | Sold via AWS Marketplace; price on request, figures did not load. | unverified | https://aws.amazon.com/marketplace/pp/prodview-h3m3irdg7bika (search-summary) |
| Everstream | No figures found. | unverified | - |
| Category generalisation | Annual cost "low six figures for focused deployments to several hundred thousand for large multi-tier programs", from a comparison site. | estimate | https://procurement-ai-agents.pages.dev/compare/interos-vs-resilinc-vs-everstream-risk (search-summary) |
| riskmethods | No pricing found. | unverified | - |
| SAP Ariba SLP | Pricing "upon request". Sibling Ariba products are priced per user per year, 1-5 year terms. Inference for SLP. | estimate | https://www.sap.com/products/spend-management/supplier-lifecycle.html (search-summary) |
| Boomi platform | Four tiers (Professional, Pro Plus, Enterprise, Enterprise Plus), "talk to sales", no list price. | public (tiers), price unverified | https://boomi.com/pricing/ |
| Boomi on AWS Marketplace | Enterprise Platform: one-year term, pay per unit; SMB listing by private offer. | public (structure) | https://boomi.com/resources/resources-library/purchasing-in-aws-marketplace-faq/ |
| Boomi app in HubSpot marketplace | Base plan $9,948 per year, "display only". Weak low-end connector price anchor. | public, weak | https://ecosystem.hubspot.com/marketplace/apps/boomi-1158954 |

Read-across: enterprise risk platforms sit at roughly $100k-$300k+ (unverified/estimate). A mid-market ACV of $12k-$60k undercuts them. That is a positioning assumption, not evidence that mid-market buyers will pay it.

## 4. Boomi Marketplace and partner economics

- Customers: 30,000+ worldwide, up about 50% in just over three years; more than a quarter of the Fortune 500. Boomi press release 4 Feb 2026 (BusinessWire, 403 on fetch, seen in search); ITBrief 9 Feb 2026 (opened): https://itbrief.com.au/story/boomi-hits-30-000-customers-as-ai-integration-surges
- Partners: ~800 in 2022 (https://www.businesswire.com/news/home/20220901005222/en, search-summary). Partners touch nearly two-thirds of Boomi ACV (Boomi partner blog, search-summary, undated).
- Marketplace: "hundreds" of partner-published reusable agentic workflow assets (ITBrief, 9 Feb 2026, opened). No count of paid listings or transactions.
- Listing mechanics: submission process, eligibility and revenue share not found. The tech partner program overview page (https://boomi.com/resources/resources-library/tech-partner-program-overview/) returned only navigation text; details sit behind the partner portal. **Action: ask the Boomi partner team about technology partner enrolment, listing review, paid vs free listings, and any revenue share.** Treat any revenue-share % as unknown.
- Boomi ARR/revenue: not disclosed in anything found.
- Implication: the marketplace is mainly a discovery and trust channel into 30,000 accounts, not a proven revenue channel.

## 5. Modelling

### 5.1 Inputs
PUBLISHED: Global SCRM $5.12B in 2026, 13.11% CAGR (Mordor). Software 68.24%. Large enterprise 64.47%, so non-large 35.53%. India SCRM $148M in 2025, 10.92% CAGR (IMARC). Boomi 30,000+ customers.

ASSUMPTIONS (all mine):
- A1: Boomi base 30,000; 20% are manufacturing/distribution/retail/3PL with an ERP = 6,000.
- A2: 50% of those run an ERP the product can write to (mock ERP today; real ERP adapters needed) = 3,000.
- A3: India = 6% of the Boomi base (no source). Mid-market-manufacturer subset in India about 270 accounts (1,800 x 15%).
- A4: Share of the software market that is mid-market and Boomi-reachable: 5%.
- A5: ACV: (a) $12k, (b) $18k, (c) $35k rising to $55k (blended, mixes in enterprise).
- A6: Growth driven by Boomi partner and marketplace referral with a small team; no paid sales force before 2028.
- A7: Churn is annual logo churn.

Derived (computed from the published inputs): 2029 global SCRM = 5.12 x 1.1311^3 = $7.41B. Software 68.24% = $5.06B. Non-large 35.53% = $1.80B. India SCRM 2027 = 148 x 1.1092^2 = ~$182M; 2029 = ~$224M.

### 5.2 TAM / SAM / SOM

| Case | TAM (top-down, 2029) | SAM | SOM (base, 2029 ARR) | Method |
|---|---|---|---|---|
| (a) Existing: mid-market manufacturers on Boomi | Global SCRM software $5.06B, of which non-large $1.80B. India SCRM ~$224M. | Top-down: $1.80B x 50% industry fit (assumption) x 5% Boomi-reachable (A4) = ~$45M. Bottom-up: 2,250 accounts (3,000 x 75% mid-market, assumption) x $12k = $27M. India: 270 x $12k = ~$3.2M. | $1.1M | Reconcile at roughly $27-45M global, $3M India. |
| (b) Dec 2026 enhanced (AI explanation, recovery, ERP execution, higher ACV) | Same $5.06B. Execution/recovery has no separate published market. Decision intelligence ($53B in 2033) is an outer bound only. | Bottom-up: 3,000 accounts x $18k = $54M. Top-down: $1.80B x 50% x ~6% = ~$54M. | $2.0M | Same account pool as (a), higher ACV. |
| (c) Full 2027 enterprise platform | Same $5.06B; large-enterprise share 64.47% = $3.26B. | Top-down: $3.26B x 5% = ~$163M. Bottom-up: 2,400 enterprise-grade Boomi accounts (8% of base, assumption) x $55k = ~$132M. | $3.6M | Adds large enterprises; competes head-on with the Resilinc/Interos tier. |

Notes: SAM for (c) includes (b)'s accounts upsold; do not add (b) and (c). SOM = base-scenario 2029 ARR below. Base SOM is 4% of (a) bottom-up SAM, 3.7% of (b), 2.7% of (c): plausible for 3 years but untested.

### 5.3 Three-year scenarios (year-end customers, ACV, ARR)
ARR = customers x ACV. Customer counts are net of churn.

**Case (a) existing, ACV $12k**

| Scenario | Churn/yr | 2027 cust / ARR | 2028 cust / ARR | 2029 cust / ARR |
|---|---|---|---|---|
| Conservative | 20% | 8 / $0.10M | 20 / $0.24M | 36 / $0.43M |
| Base | 15% | 15 / $0.18M | 45 / $0.54M | 95 / $1.14M |
| Aggressive | 10% | 30 / $0.36M | 100 / $1.20M | 220 / $2.64M |

**Case (b) enhanced, ACV $18k**

| Scenario | Churn/yr | 2027 | 2028 | 2029 |
|---|---|---|---|---|
| Conservative | 18% | 6 / $0.11M | 18 / $0.32M | 35 / $0.63M |
| Base | 12% | 15 / $0.27M | 50 / $0.90M | 110 / $1.98M |
| Aggressive | 8% | 30 / $0.54M | 110 / $1.98M | 260 / $4.68M |

**Case (c) enterprise platform, ACV by year shown**

| Scenario | Churn/yr | 2027 | 2028 | 2029 |
|---|---|---|---|---|
| Conservative | 12% | 4 @ $30k / $0.12M | 12 @ $35k / $0.42M | 25 @ $40k / $1.00M |
| Base | 8% | 8 @ $35k / $0.28M | 28 @ $45k / $1.26M | 65 @ $55k / $3.58M |
| Aggressive | 6% | 15 @ $40k / $0.60M | 60 @ $55k / $3.30M | 140 @ $70k / $9.80M |

Sanity checks: aggressive (a) 2029 is 220 of 2,250 accounts (9.8% penetration); aggressive (c) 2029 $9.8M is about 6-7% of its SAM. Both are stretch cases.

### 5.4 Caveats
- Publisher definitions differ (software vs software+services); one figure (#3) is about 40% below Mordor's implied software value. Use ranges, not point estimates.
- Every customer count, ACV, churn and Boomi-reachability number is an assumption; none is validated by a pilot or customer interview.
- Marketplace revenue share and any Boomi co-sell terms are unknown and could cut net ARR.
- Competitor pricing is largely unverified.
- The mock ERP means (a) is not yet sellable to production ERP users; A2 depends on real ERP adapters.
