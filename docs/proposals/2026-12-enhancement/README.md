# December 2026 Enhancement - Review Package (PROPOSED, not approved)

Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f, prepared 2026-12-03. Updated 2026-12-04 for BRD V2.

This is a planning and review package only. Nothing here is implemented, committed or approved.

Start with `EXECUTIVE_SUMMARY.md`.

| # | Document | What it holds |
|---|---|---|
| 1 | ENHANCEMENT_BRD_V2.md | Proposed revision to `docs/BRD_HLD_LLD.md` requirements: FR-01..22, NFR-01..10, scope and open decisions |
| 2 | COMPETITOR_ANALYSIS.md | Aera, SAP Ariba, Interos, Palantir and Phenomenon Studio mapped to SupplyGuard, with sources |
| 3 | EXISTING_VS_PROPOSED_GAP_ANALYSIS.md | Capability gaps by type and release |
| 4 | HLD_LLD_CHANGES.md | Architecture and flow changes per requirement |
| 5 | API_CONTRACT_CHANGES.md | R-22 summary plus new proposed endpoints (need sign-off) |
| 6 | DATA_MODEL_CHANGES.md | R-22 model deltas plus new proposed models |
| 7 | UI_UX_IMPROVEMENT_PLAN.md | Screen-by-screen review with screenshots and a December UI backlog |
| 8 | REQUIREMENTS_TRACEABILITY_MATRIX.md | Requirement -> code -> contract -> model -> owner -> task -> test -> evidence |
| 9 | TEAM_TASK_PROPOSALS.md | Ready-to-paste R-23, R-24, R-25, N-17, N-18 blocks, V2 deltas for owners and the ownership changes that need approval |
| 10 | DEPENDENCY_AND_CRITICAL_PATH.md | Dependency matrix, critical path, day-by-day lanes, gates |
| 11 | TESTING_AND_ACCEPTANCE_PLAN.md | Test levels, TC-20..49, demo checklist, entry/exit criteria |
| 12 | RISK_REGISTER.md | 24 risks with mitigations and fallbacks |
| 13 | DELIVERY_FEASIBILITY.md | Capacity, access, minimum viable scope, ranked cuts, verdict |
| 14 | DEMO_SCRIPT_V2.md | Proposed revision to `docs/DEMO_SCRIPT.md` |
| 15 | MARKETPLACE_SUBMISSION_CHECKLIST.md | Package items, owners, status, partner gate |
| 16 | TAM_SAM_SOM_ANALYSIS.md | Published market figures kept separate from the modelled TAM/SAM/SOM and revenue scenarios |
| 17 | PRODUCT_ROADMAP_2027.md | Q1-Q4 2027 releases, and what is not in December |
| 18 | EXECUTIVE_SUMMARY.md | Verdict, recommendations, decisions, approvals, sequence |
| 19 | BRD_V1_V2_CHANGELOG.md | Every change from BRD V1 to V2 (53 rows), with reasons and before/after priorities |
| 20 | PRODUCT_BENCHMARK_3WAY.md | Three-way product benchmark |

Supporting material:
- `screenshots/`: 15 captures of the baseline app in mock mode, 3 Dec 2026.
- `_research/`: raw research notes (repo inventory, capacity, competitors, market, UI review) and the shared scope sheet. Added for BRD V2: `06_v1_verification.md` (V1 claims checked against the baseline), `07_brd_v1_baseline.md` (V1 text), `08_review_decisions.md` (decisions RD-01 to RD-13), `09_propagation.md` (changes every doc must reflect).

Verification notes:
- The SAP Ariba pages and the Interos platform page blocked direct access. Those rows rely on search summaries and are marked as such.
- Dribbble could not be loaded, so no Dribbble patterns are claimed.
- Not visually verified:
  - dark mode
  - login
  - the secondary tabs of Lifecycle, Settings and AI Usage
  - real-backend mode in this pass (it was checked live on 1 Dec)
- All pricing, customer counts, ACV and churn figures in the market analysis are assumptions.
