# Executive Summary - SupplyGuard AI December 2026 Enhancement Review

Status: PROPOSED - review only, not approved
Updated 2026-12-04 for BRD V2 (see the BRD V2 revision note below)
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f (2026-12-01 07:08 UTC)
Date: 2026-12-03 | Deadline: 2026-12-31 (fixed)
Supersedes / revises: nothing yet. This package proposes revisions to `docs/BRD_HLD_LLD.md`, `docs/CONTRACTS.md`, `docs/PROJECT_PLAN.md`, `docs/DEMO_SCRIPT.md`, `docs/DESIGN_DIRECTION.md` and `boomi/marketplace/*`. No existing document was changed.

## Verdict

**The plan is feasible only with cuts.** The team has enough hours: after the BRD V2 additions it needs about 246 of 486 person-hours with a 7-day week (204 h base plus about 42 h of added Must work), or 246 of 342 h on weekdays only.

The risk is the schedule, not hours, and BRD V2 raises it: ERP execution is **stubbed** at baseline (no Boomi execution process, retry has no route, no verification), and FR-21 adds about 16 h to Uday's serial lane. The real-backend demo depends on one serial chain owned by Uday on one local Boomi runtime: U-10 execution, then U-11 retry, then U-12 hosting.

The plan also depends on access that is still unconfirmed:
- hosting accounts
- a tunnel to the Boomi runtime PC
- the Anthropic key
- Boomi Flow
- Boomi account expiry

Critical path: R-22 sign-off (6 Dec) -> U-10 -> U-11 -> U-12 hosted -> N-14 e2e -> S-04 security -> S-03 rehearsals -> S-05 submission.

Expected dates:
- Real-backend demo: about 20 Dec (about 24 Dec weekdays-only).
- Submission: package ready about 29 Dec, submit by 31 Dec.

Details: `DELIVERY_FEASIBILITY.md` and `DEPENDENCY_AND_CRITICAL_PATH.md`.

## Where we stand
- **The core loop runs on the real Django backend:** detect, impact, AI explanation with evidence, approval and audit. There are about 1,244 automated tests (`docs/TEST_REPORT.md`).
- **Five screens run on mock data only:**
  - Supplier Lifecycle
  - AI Usage & Billing, including capability state
  - ERP status
  - Profile save
  - Execution retry

  Their contracts are drafted in R-22 (CONTRACTS sections 11-16), and sign-off is pending.
- **ERP execution defaults to a stub trigger.** The Boomi correlation process, the execution and retry processes, Flow, `deploy/` and `tests/e2e/` are not built yet.
- **The UI is solid.** It has a skip link, focus rings and reduced motion. R-20 (calm palette, full keyboard and axe tests) is built but not merged.

## Recommended changes (Dec 2026)

| # | Change | Requirement | Task | Owner |
|---|---|---|---|---|
| 1 | Sign off the R-22 contract, then build the backends for the mock-only screens on the demo path | FR-01 | R-22, N-15, U-13, R-21 (N-16 if time) | All |
| 2 | Finish the real ERP write, retry and hosting chain first | FR-02, FR-14 | U-10, U-11, U-12 | Uday |
| 3 | Impact chain on case detail, reduced form: read API plus one component. Customer orders show as "not available" because there is no customer-order model. | FR-03 | R-23 | Roop |
| 4 | Supplier risk signals, reduced form: single-source flag and "risk rising" alerts. Add the 5-factor breakdown if there is float. | FR-04-06 | N-17 | Nikhil |
| 5 | Merge R-20 (calm palette and keyboard access) | FR-16, NFR-05 | R-20 | Roop |
| 6 | Small UI fixes from the review (see `UI_UX_IMPROVEMENT_PLAN.md`, about 30 h max): auto-select the first case in Approvals and Recommendations, a mobile card list for wide tables, sane KPI deltas, keyboard-reachable table rows | NFR-05, FR-13 | R-20 follow-up | Roop |
| 7 | Demo script v2 on the real backend, using the backend scenario names, with a fallback for each step | FR-15 | S-03, R-11 | Roop |
| 8 | Marketplace submission candidate package | FR-17 | R-12, S-05 | Roop |
| 9 | Idempotent write, read-back verification, reconciliation (Must) | FR-21 | U-10, U-11, R-21 | Uday, Roop |
| 10 | Minimal lifecycle qualification and activation with approval (Must) | FR-09 minimal | N-16, R-15 follow-up | Nikhil, Roop |
| 11 | Hosted demo protection (Must) | NFR-10 | U-12, R-19 | Uday, Roop |
| 12 | WCAG 2.2 AA delta (Must) | NFR-05 | R-20 follow-up | Roop |
| 13 | Supplier 360 and visual regression (Should, first to drop) | FR-22, NFR-09 | R-25 | Roop |

## Changes not recommended for December
- **N-18 outcome tracking (FR-07):** Should, cut candidate, decided at the 10 Dec freeze, aligned with FR-10. It needs execution history and adds little to the demo.
- **R-24 inbox and saved views:** cut candidate. Keep only the guided empty states if there is time.
- **Deferred to 2027:** automation levels (FR-08) and command bar (FR-12).
- **Not in December at all:** supplier self-service portal, tier-2 mapping, external risk feeds, a real SAP connector and production billing (FR-20). See `PRODUCT_ROADMAP_2027.md`.
- **N-08 Boomi-native agent orchestration:** if Uday's chain slips, use the Django orchestrator instead. Boomi keeps ERP reads, Event Streams, API Management and execution.
- **N-12 Data Hub:** stays optional.
- **No new UI library.** Keep React, Vite, TS, Tailwind, Radix and Recharts.

## Existing functionality that must be preserved
- Tenancy comes only from the JWT or API key, and every query is tenant-filtered (NFR-01).
- No ERP write without a recorded approval. RiskCase state changes only through `apps.workflow.services.transition()` (NFR-03).
- AI output is schema-validated and fact-checked before it is actionable. Missing data is stated, never invented (NFR-04).
- The audit trail with correlation ids, and the existing role matrix.
- The existing contracts in CONTRACTS sections 1-10. R-22 is additive only.
- The R-14 to R-19 UI: flat light sidebar, profile, dashboard, lifecycle, AI usage, ERP pill and the Vercel config.

## Unresolved decisions

| ID | Decision | Who | By |
|---|---|---|---|
| D1 | Accept the S-06 split (N-15, N-16, U-13, U-14) and decide who writes the `apps/core` migrations | Nikhil, Uday | 6 Dec |
| D2 | N-08 cross-account Boomi decision | Uday, Nikhil | 8 Dec |
| D3 | Hosted backend provider, and how it reaches Boomi | Uday | 10 Dec |
| D4 | Audit read access for PROCUREMENT_MANAGER | All | 8 Dec |
| D5 | N-12 Data Hub: include or drop | Nikhil | 10 Dec |
| D6 | The unapproved edits to `tasks/NIKHIL.md` and `tasks/UDAY.md` on `roop/R-22-contracts-draft--contracts`: approve or discard (do not merge as is) | Nikhil, Uday | 6 Dec |
| D7 | Scope freeze (10 Dec): FR-03/04 Must in reduced form; FR-07 and FR-10 Should, cut candidates | Roop + team | 10 Dec |
| D8 | Moving the S-06 driver from Uday to Nikhil | Uday, Nikhil | 6 Dec |
| D9 | Owner of the reconciliation report UI (R-21 or a small new item) | Roop, Uday | 8 Dec |
| D10 | Evidence-coverage threshold for "insufficient evidence" | Nikhil, Roop | 10 Dec |
| D11 | Risk-weight defaults and data source per factor | Nikhil | 10 Dec |
| D12 | Source of location data for the impact chain | Nikhil, Uday | 10 Dec |

## Cross-team approvals required
- **Nikhil:** the N-15, N-16, N-17 and N-18 task blocks (pasted by Nikhil, not by Roop); the R-22 contract sections 11-13; the BRD line-37 onboarding scope change; S-06 driver role.
- **Uday:** U-13 and U-14 blocks; the R-22 sections 10, 14 and 15 model deltas (his apps); retry and rate limits folded into U-11; hosting choice; the migration ownership.
- **All three:** CONTRACTS changelog 0.5 sign-off (S-06 h), scope freeze on 10 Dec, the demo script v2.

## Proposed implementation sequence (after approval)
1. **3-6 Dec.** Team review of this package. Sign off R-22. Nikhil and Uday paste their own task blocks. Merge R-20.
2. **4-10 Dec.** Uday: U-10 execution. Roop: R-23 reduced impact chain, and closes R-16/R-18 against the contract. Nikhil: N-15 usage and limits.
3. **10 Dec.** Scope freeze.
4. **8-16 Dec.** Uday: U-11 retry and U-13 profile. Nikhil: N-17 reduced, then N-16 if there is float. Roop: R-21 billing and ERP status, plus the UI fixes.
5. **16-22 Dec.** Uday: U-12 hosting and the U-14 mock adapter. Nikhil: N-14 e2e. Roop: switch the demo to the real backend.
6. **20 Dec.** Hard feature stop.
7. **24 Dec.** Demo URL live.
8. **24-27 Dec.** S-03 timed rehearsals and S-04 security review.
9. **28-31 Dec.** S-05 submission package and video.

## Market opportunity (summary; details and sources in `TAM_SAM_SOM_ANALYSIS.md`)
- **Published figures:** global supply chain risk management software is about $5.0-5.1B (2025-26), growing 13-14% a year. India is about $148M (2025). These are published figures, cited with URLs.
- **Our model (assumptions only, not published figures):**
  - Base-case 2029 ARR: about $1.1M for the existing product, about $2.0M for the December release and about $3.6M for the 2027 enterprise platform.
  - Boomi's 30,000+ customer base is the go-to-market channel.
  - The Marketplace listing process and revenue share are unknown, behind the partner portal. Ask the Boomi partner team.

## Repository automation that conflicts with a review-only session (reported, not changed)
- **SessionStart hook** `python scripts/gitflow.py local-sync`: pulls and merges on start and resume. It did not change this checkout during the review.
- **`.github/workflows/auto-merge.yml`:** merges any pushed task branch that is `review` or `done`. Nothing was pushed in this review.
- **`branch-sync.yml` and `progress.yml`:** push sync merges and regenerate `PROGRESS.md` on GitHub.
- **`/done`, `/handoff`, `/merge-prs` and `/sync`:** these commit and push. None were run.
- **Leftover from before the review:** the R-22 `--contracts` branch, created by a nested session, already holds the unapproved teammate-file edits (see D6).

## BRD V2 revision (4 Dec)
The BRD was revised on 4 Dec after verifying the baseline (`_research/06_v1_verification.md`). Main changes: execution is stubbed, not partly built; FR-21, FR-09 minimal, NFR-10 and WCAG 2.2 are Must (about 42 h added: Uday 16, Nikhil 11, Roop 15); FR-22 and NFR-09 are Should (R-25, 14 h, first Should to drop); FR-07 and FR-10 are Should, cut candidates; FR-08 and FR-12 deferred to 2027; D9-D12 added. Every change is listed in `BRD_V1_V2_CHANGELOG.md`. Verdict stays FEASIBLE WITH CUTS, with less slack on Uday's lane. All numbers are advisor estimates until the owners confirm by 6 Dec.

## Package index
See `README.md` in this folder. New in this revision: `BRD_V1_V2_CHANGELOG.md` and `PRODUCT_BENCHMARK_3WAY.md`.
