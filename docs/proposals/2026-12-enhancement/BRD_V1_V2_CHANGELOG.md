# BRD V1 to V2 Changelog

Status: PROPOSED - review only, not approved (planning approval pending)
Updated 2026-12-04 for BRD V2 (row 53 added: FR-07 priority change)
Baseline: origin/collaboration @ 325a7f3ca311e5073ba04010eba6defd7822b10f (verified 2026-12-04)
Revises: BRD V1 draft (Claude Doc, 2026-12-03). Companion to `ENHANCEMENT_BRD_V2.md`.

Types: corrected, added, removed, reprioritised, clarified, deferred. "Ver" means finding in `_research/06_v1_verification.md`.

| # | V1 section / ID | V1 statement | V2 change | Type | Reason |
|---|---|---|---|---|---|
| 1 | Title | "Enhancement BRD and Plan (Dec 2026)" | Retitled V2; baseline SHA, status and revises lines | clarified | Review packaging |
| 2 | Exec summary | "Execute it in the ERP" as achievable | Execution is the critical path and is stubbed | corrected | Ver: `settings.py:209-211`, `hooks.py:73-90`; RD-05 |
| 3 | Current state | "Core risk loop runs on real Django backend" | "Real up to approval; execution stubbed" | corrected | Ver: `workflow/services.py`, 55 governance tests |
| 4 | Current state, Recommendations/approvals | ERP execution "Real (retry pending U-11)" | "Stubbed"; Django wired, Boomi side missing | corrected | RD-05; Ver: `services.py:315-322, 401`; no `SG_Execute_Approved_Action` |
| 5 | Current state | "retry pending U-11" | Service exists (`services.py:411`), route missing | corrected | Ver: `frontend/src/api/approvals.ts:46-53` |
| 6 | Current state, Integration status | "Partly real" | Boomi reachability real; ERP health and execution path absent | corrected | Ver: `boomi/TEST_LOG.md:26-29, 39-64` reads only |
| 7 | Current state, UX | "Calm v3.1 palette, keyboard access" | Pending R-20; skip link and dark mode kept | corrected | Ver: `index.css:7`; R-20 not merged |
| 8 | Current state, Risk Command Center | Gap "event to customer orders" | No customer-order or plant model | corrected | Ver: `apps/core/models` has none |
| 9 | Current state, Suppliers | Risk is one level | Add: no supplier score exists, case score only | clarified | Ver: `catalog.py:27`, `impact.py:14` |
| 10 | Current state | "Five newest screens on mock" | Five named explicitly | clarified | Ver: lifecycle, usage/billing, capability, ERP status, profile |
| 11 | Current state, Hosting | "Not deployed" | Kept; add demo mode is MSW | clarified | Ver: `vercel.json`, `VITE_API_MOCK=true` |
| 12 | Current state | N-15, N-16, U-13, R-21 shown as existing | Marked proposed, on R-22 branches only | clarified | Ver: not in baseline task files |
| 13 | Market research | 55% and 63% stats, platform rows | Labelled secondary; table left to benchmark doc | clarified | Ver: unverifiable; SAP and Interos search-summary only |
| 14 | Goals | Event to case under 10 s, analysis under 60 s | Marked target, unmeasured | clarified | Ver: N-14 `todo` |
| 15 | Goals | "0 unapproved writes; budget stop tested" | Split into two measures | clarified | Ver: approval gate tested; no usage model |
| 16 | Goals | "axe: 0 serious issues" | Pending R-20 | clarified | Ver: axe test only on R-20 branch |
| 17 | Goals vs FR-14 | "100% real APIs" vs Vercel mock demo | Demo path uses real APIs; mock deploy fallback only | corrected | Ver contradiction 7 |
| 18 | Delivery plan | U-10 4-10 Dec; U-11 8-13 Dec | U-10 9-14 Dec; U-11 12-17 Dec | corrected | Ver: `tasks/UDAY.md:139-163` |
| 19 | Risks | "Move U-13 to Roop" | Removed | removed | Ver contradiction 10: U-13 touches Uday's accounts app |
| 20 | Decisions | Keep task-file edits R-22 made | D6: edits exist only on `--contracts` sub-branch | clarified | Ver: branch diff |
| 21 | FR-01 | Lifecycle, usage, limits, capability, billing, ERP status, profile | Same, billing is estimate only, acceptance made testable | clarified | RD-11 |
| 22 | FR-02 | "Retry updates the PO" | Depends on U-10 (stubbed); criteria for retry route, no auto-retry, audit | clarified | RD-05; Ver FR-02 |
| 23 | FR-03 | Customer orders at risk in chain | Shown "not available (no model)"; order chain to 2027 (R27) | deferred | Ver: no entity; contradiction 4 |
| 24 | FR-04 | 0-100 score, 5 factors | Deterministic, ADMIN weights sum 100, evidence coverage, "insufficient evidence", formula version | added | RD-04 |
| 25 | FR-04 | Factors "from our own seed" | Coverage reports missing inputs; seed lacks quality, lead time, geography | corrected | Ver contradiction 5 |
| 26 | FR-05, FR-06 | Should, inbox dependency implicit | Remain Should; FR-10 no longer needs them | clarified | Ver contradiction 13 |
| 27 | FR-07 | Must, no metrics | RD-07 eight-metric table, n < 5 rule; cut candidate at 10 Dec | added | RD-07; Ver contradiction 6 |
| 28 | FR-08 | Could, no owner | Won't for Dec, 2027 | deferred | RD-01, RD-11 |
| 29 | FR-09 | Should | Must (minimal): approval by allowed role, valid documents, audit row | reprioritised | RD-03 |
| 30 | FR-09 | Expiry tasks and offboarding in one row | Expiry tasks Should; offboarding approval to 2027 | deferred | RD-03 |
| 31 | FR-10 | Must, depends on Should items | Should, cut candidate; core sources existing data | reprioritised | Ver contradictions 1, 2, 13; DELIVERY_FEASIBILITY s8 rank 2 |
| 32 | FR-12 | Could, in 28-day plan | Won't for Dec, 2027 | deferred | RD-02; Ver contradiction 3 |
| 33 | FR-14 | Hosting plus reset, no owner | Owner U-12 (Uday), R-19 (Roop); ties to NFR-10; mock fallback | clarified | Ver contradiction 11; RD-12 |
| 34 | FR-16 to FR-19 | Absent from V1 table | Added with owners and tasks | added | `00_scope.md`; Ver contradiction 9 |
| 35 | FR-20 | Non-goal list, billing "empty invoices" | FR-20 and production billing out of Dec; estimate only, `invoices: []` | clarified | RD-11 |
| 36 | FR-21 | None | Idempotency, verification (`VERIFIED`/`MISMATCH`), reconciliation, Must | added | RD-06; Ver s2, s4: stub, Boolean only, no reconcile; mock ERP `main.py:194-240` |
| 37 | FR-22 | None | Supplier 360, Should, owner Roop | added | RD-09; Ver s4: `SupplierDetail.tsx`, `portal/views.py:120-141` |
| 38 | NFR table | Unnumbered, no verification | NFR-01 to NFR-08 numbered, verification method each | clarified | `00_scope.md` |
| 39 | NFR Security | Rate limits on agent calls | Noted no agent throttle exists | corrected | Ver s4: `settings.py:135-141` auth and simulate only |
| 40 | NFR Reliability | Demo reset script | Noted only `load_seed` and mock reset exist | corrected | Ver s4 |
| 41 | NFR Accessibility | WCAG 2.1 AA | WCAG 2.2 AA with 2.4.11, 2.5.7, 2.5.8, 3.2.6, 3.3.7, 3.3.8, focus appearance guidance | added | RD-08 |
| 42 | NFR-09 | None | Visual regression, Should | added | RD-10; Ver: no Playwright |
| 43 | NFR-10 | None | Hosted demo protection, Must | added | RD-12 |
| 44 | NFR-10 | Not mentioned | Django `admin/` exposed must be closed or allow-listed | corrected | Ver: `config/urls.py:8` |
| 45 | Plan | Dates only | Gates 6, 10, 20, 24 Dec, package about 29 Dec, submit 31 Dec confirmed fixed | clarified | RD-13 |
| 46 | Goals | Metering and budget stop with no FR | Traced to NFR-04 and N-15 | clarified | Ver contradiction 8 |
| 47 | Whole BRD | No test counts | Added with staleness caveat; no e2e, no Playwright | added | Ver s1 last row |
| 48 | Delivery plan, market table | Task-window table, platform table | Replaced by critical-path section and blockers | removed | Ver contradictions 11, 12 |
| 49 | Personas | None | Six personas added | added | Earlier draft reuse |
| 50 | Decisions | Seven checkbox questions | D1-D8 with EXECUTIVE_SUMMARY IDs; D9-D12 new | added | RD-04, RD-06 |
| 51 | BRD_HLD_LLD | Not addressed | Section 13 change table including line 37 | added | Earlier draft reuse; RD-03 |
| 52 | Priority scale | Must, Should, Could | Adds Won't for December | clarified | RD-01, RD-02, RD-11 |
| 53 | FR-07 | Must, cut candidate (V2 first draft) | Should, cut candidate, decided at the 10 Dec freeze; aligned with FR-10; removed from the Dec Must list (Part A) and its acceptance header | reprioritised | Advisor alignment with FR-10 and ranked cuts (DELIVERY_FEASIBILITY s8 rank 3) |

## Summary by type

| Type | Count |
|---|---|
| corrected | 13 |
| clarified | 19 |
| added | 12 |
| deferred | 4 |
| removed | 2 |
| reprioritised | 3 |
| Total | 53 |

Coverage check (row 53 is an advisor alignment, not an RD item): RD-01 (28), RD-02 (32), RD-03 (29, 30), RD-04 (24), RD-05 (2, 4, 22), RD-06 (36), RD-07 (27), RD-08 (41), RD-09 (37), RD-10 (42), RD-11 (21, 35), RD-12 (43), RD-13 (45). All 13 verification contradictions are covered by rows 17, 19, 23, 25, 26, 27, 31, 32, 33, 34, 46, 18, plus row 4 for contradiction 9.

## December 2026 Must vs 2027, before and after

| Item | V1 | V2 |
|---|---|---|
| FR-01 backends | Must | Must |
| FR-02 execute and retry | Must | Must (U-10 stubbed, critical path) |
| FR-03 impact chain | Must, with customer orders | Must (reduced); customer orders 2027 |
| FR-04 supplier score | Must | Must, deterministic, weights, coverage |
| FR-05 risk rising | Should | Should |
| FR-06 single-source | Should | Should |
| FR-07 outcomes | Must | Should, cut candidate (row 53), metrics defined |
| FR-08 auto-approval | Could | 2027 |
| FR-09 lifecycle | Should | Must (minimal); expiry Should; offboarding 2027 |
| FR-10 inbox | Must | Should, cut candidate |
| FR-11 saved views, FR-13 empty states | Should | Should |
| FR-12 command bar | Could | 2027 |
| FR-14 hosting | Must | Must |
| FR-15 rehearsal | Must | Must |
| FR-16 calm UI | Not listed | Must |
| FR-17 Marketplace | Not listed | Must |
| FR-18, FR-19 | Not listed | Should |
| FR-20 | Non-goals | 2027 |
| FR-21 verified write-back | Not present | Must |
| FR-22 Supplier 360 | Not present | Should |
| NFR-05 accessibility | 2.1 AA | 2.2 AA |
| NFR-09 visual regression | Not present | Should |
| NFR-10 demo protection | Not present | Must |
