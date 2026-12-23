# Competitor and UX research (research date 2026-12-03)
Verification: "verified (opened)" = I fetched the page and saw the claim (via WebFetch summary). "search-summary only" = only seen in search results. Vendor claims are marketing claims.
Gaps: sap.com pages returned HTTP 403, help.sap.com returned only a title, Palantir scenarios URL 404, interos.ai/platform 404, Dribbble returned empty content, Palantir supply-chain PDF unreadable.

## 1. Aera Technology
| capability | how it works | URL | verification |
|---|---|---|---|
| Autonomous decision loop | Runs in background, recommends actions, executes within autonomy level set by customer, writes back to connected systems, measures outcome vs expected impact | https://www.aeratechnology.com/decision-cloud | verified (opened) |
| Seven decision engines | Agents, ML, forecasting, optimization, visual flows etc. | same | verified (opened) |
| Prebuilt skills by domain | Supply chain, procurement, sales/marketing, finance, HR, ESG; skills built from plain-language challenges | same; https://www.aeratechnology.com/ (supply chain/procurement blurbs, truncated) | verified (opened) |
| Policy Studio | Turns enterprise policies into rules applied at decision time; can test against live decisions first | decision-cloud | verified (opened) |
| Decision Ledger | Traceable record per decision: context, policies evaluated, actions, outcome | decision-cloud | verified (opened) |
| Graduated autonomy | Skill Performance tracks impact; autonomy raised as skills earn trust | decision-cloud | verified (opened) |
| Inbox (human-in-the-loop) | Ranks recommendations by urgency and impact; comment, accept, modify, reject | decision-cloud | verified (opened) |
| Scenario Modeling | Multi-dimensional plans on live data, formula builder, side-by-side strategy compare, can trigger actions | decision-cloud | verified (opened) |
| Role-shaped UX, chat/voice | Dynamic UX per role, explainable answers; A2A and MCP interoperability | decision-cloud | verified (opened) |
| 200+ prebuilt connectors, lineage, row-level access | Data validation, lineage, role/row access; certs listed: SOC 2 Type II, ISO 27001, ISO 42001, HITRUST | decision-cloud | verified (opened) |
Home page (https://www.aeratechnology.com/) does not mention simulation, audit, multi-tenant or a named ERP; decision-cloud covers simulation and audit.

## 2. SAP Ariba (Supplier Lifecycle and Performance, Supplier Risk)
All rows are from search results of SAP pages; direct fetch of sap.com was blocked (403), so none are "opened".
| capability | how it works | URL | verification |
|---|---|---|---|
| Lifecycle, info and risk together | Supplier management suite covers lifecycle, information and risk | https://www.sap.com/products/spend-management/supplier-management.html | search-summary only |
| Personalized risk alerts | Automatic tracking of 200+ risk incidents, alerts per user | https://www.sap.com/canada/products/spend-management/supplier-risk.html | search-summary only |
| Broad data filtering | Claims 600,000+ public and private sources to filter suppliers of concern | https://www.sap.com/latvia/products/spend-management/supplier-risk.html | search-summary only |
| Risk dimensions | Financial, operational, environmental/social, regulatory/legal | https://www.sap.com/africa/products/spend-management/supplier-risk.html | search-summary only |
| Third-party risk assessments | Per-engagement assessments; claims cycle shrinks from months to weeks | supplier-risk pages above | search-summary only |
| Issue management and action plans | Team collaboration on risk-disposition workflow actions | supplier-risk pages above | search-summary only |
| Risk embedded in procurement | Risk and compliance visible at purchasing and contract award | https://www.sap.com/australia/products/spend-management/supplier-lifecycle.html | search-summary only |
| Partner data feeds | e.g. Avetta compliance data in SLP Supplier Risk and Questionnaire segment | https://www.sap.com/greece/products/spend-management/partners/avetta-llc-supply-chain-risk-monitoring-for-sap-ariba.html | search-summary only |
Not found in what I saw: PO-level impact, ERP write-back recovery, simulation, fact-validated AI. This is absence of evidence only.

## 3. Interos
| capability | how it works | URL | verification |
|---|---|---|---|
| i_Score multi-domain risk | Scores supply chain across cyber, ESG, financial, restrictions, geopolitical, catastrophic | https://www.interos.ai/ | verified (opened) |
| Continuous monitoring | AI mapping and monitoring of physical and digital supply chains | https://www.interos.ai/ | verified (opened) |
| Hidden relationship mapping | Claims "five layers deeper" from large B2B relationship database; tier count not specified | https://www.interos.ai/ | verified (opened) |
| Cyber exposure screening | Screens suppliers against incidents (MOVEit, Log4j, SolarWinds named) | https://www.interos.ai/ | verified (opened) |
| Benchmarking and ranking | i_Score benchmarks resilience within industry | https://www.interos.ai/ | verified (opened) |
| Named modules | Resilience Watchtower, Tariff Explorer, Geographic Insights Map, supplier scorecard, Third-Party Risk, Procurement, Compliance, Catastrophic Risk | https://www.interos.ai/ | verified (opened) |
Page does not specify alert channels, integrations or workflows. AWS/SAP partner listings not checked.

## 4. Palantir Foundry / AIP
| capability | how it works | URL | verification |
|---|---|---|---|
| Ontology of decisions | Objects/properties/links from ERP, MES, WMS, IoT, geospatial; captures decision lineage | https://www.palantir.com/docs/foundry/ontology/why-ontology | verified (opened) |
| Actions with access control | "Verbs" that execute decisions; admins control who invokes, test before publish, batch staging, log events | same | verified (opened) |
| Writeback to operational systems | Via APIs, native connectors or async flat files; monitor responses, audit history | same | verified (opened) |
| Scenarios (sandbox) | Proposed changes in sandboxed Ontology subset to analyze consequences before commit | same | verified (opened) |
| Marking/role/purpose-based security | Row/column restrictions, SSO group attributes, markings flow through pipelines | same | verified (opened) |
| AI agents under same permissions | LLM agents query Ontology and invoke actions under user-level policies; agent-staged actions can require human review; latitude adjustable | same | verified (opened) |
| Action mechanics | Side effects (e.g. notifications) on submission; writeback dataset; action log listed as separate topic | https://www.palantir.com/docs/foundry/action-types/overview/ | verified (opened); audit details not on page |
| AIP tooling | AIP Chatbot Studio (agents), AIP Logic (workflows), AIP Evals; governance, auditing, lineage | https://www.palantir.com/docs/foundry/aip/overview/ | verified (opened) |
| Supply chain digital twin, Eaton shortage example | Actions write back to source systems; Eaton uses AIP for shortages | https://www.palantir.com/assets/xrfr7uokpv1b/5fyrfyRAFBtNSIBSWGc9xI/0741a1e422a8cacf1676dde769fb7102/One-Pager_-_Supply_Chain_Risk_Resilience.pdf | search-summary only |

## 5. Phenomenon Studio checklist
Source: https://phenomenonstudio.com/article/ui-ux-design-for-enterprise-software-key-principles-and-pitfalls/ (verified opened)
Principles
- [ ] Task clarity: every screen states its purpose at a glance.
- [ ] Progressive disclosure: show only what the current step needs.
- [ ] Consistency: predictable patterns inside the product and with platform norms.
- [ ] UX research: personas, scenarios, testing, iterate on feedback.
- [ ] Developer collaboration: designers know tech limits so builds match intent.
- [ ] Role-based design: different roles and permissions get fitting views.
- [ ] High-density data handling: tables, dashboards and nav stay scannable at volume.
- [ ] Brand consistency: uniform branding across touchpoints builds trust.
- [ ] UX as business investment: usability cuts training, support and errors.
Pitfalls
- [ ] Designing in a vacuum: skipping research yields unusable software.
- [ ] Decoration over problem-solving: restyling does not fix functional issues.
- [ ] Database-centric design: do not mirror table structure; organize by user task.
- [ ] Neglecting the power user: keep a path to advanced features.

## 6. Dribbble supply-chain patterns
https://dribbble.com/search/supply-chain: fetch returned empty content (blocked or JS-rendered). No patterns reported; none invented. Needs a manual or browser check.

## 7. Possible SupplyGuard differentiators (evidence-limited)
| SupplyGuard capability | Competitor evidence | Verdict |
|---|---|---|
| Approve-then-execute ERP write with audit | Aera: accept/modify/reject Inbox + Decision Ledger + writeback; Palantir: actions, writeback, logs, optional human review | NOT unique. Edge is an enforced (not configurable) gate. |
| What-if simulation | Aera Scenario Modeling; Palantir scenarios | NOT unique. |
| AI recommendations validated against facts | Aera Policy Studio and Palantir AIP Evals are related but different; no opened page describes per-output fact-checking | unclear |
| Boomi-native integration | No opened competitor page mentions Boomi | Plausibly unique; unclear whether Boomi connectors exist elsewhere |
| Multi-tenant SaaS | Tenancy model not described on any opened page | unclear |
| Disruption to affected-PO mapping with evidence | Not described on opened Interos/Aera pages; SAP not opened | unclear |
Takeaway: governance, simulation and writeback are table stakes at Aera and Palantir. A defensible edge is Boomi-native packaging plus a mandatory approval gate; verify before claiming.
