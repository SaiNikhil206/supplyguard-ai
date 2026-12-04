# Shared scope sheet for the review package (all writers must use these IDs)

Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f (2026-12-01 07:08 UTC). Review date: 2026-12-03. Deadline: 2026-12-31, fixed.
Status: PROPOSED, review-only. Nothing is approved. Cross-team items need Nikhil and/or Uday to confirm.
Output folder: `D:/hackathon/Hackathon-2027/docs/proposals/2026-12-enhancement/` (untracked; never committed).
Research inputs (this folder, `_research/`): `01_repo_inventory.md`, `02_capacity.md`, `03_competitors.md`, `04_market.md`, `05_uiux.md`.
Read-only code baseline checkout: `D:/hackathon/sg-review`.

## Pending branches (not in baseline)
- `roop/R-20-calm-a11y`: calm palette and keyboard a11y. Not merged.
- `roop/R-22-contracts-draft`: CONTRACTS sections 11-16, model deltas, and `tasks/proposals/S-06-split.md`. Three strict reviews done and the last fixes applied. Sign-off pending.
- `roop/R-22-contracts-draft--contracts`: the same, plus UNAPPROVED edits to `tasks/NIKHIL.md` and `tasks/UDAY.md`. Must not be merged without Nikhil's and Uday's approval.
- R-16 and R-18: code already in `collaboration`. Status is `review`, waiting on the S-06 h contract.

## Earlier draft and docs to revise
- Earlier draft BRD (Claude Doc): https://claude.ai/artifact/KkscrZEJJAdNBYxMJ7XsyN. The FR list below supersedes it where they differ.
- Revise these existing repo docs; do not duplicate them: `docs/BRD_HLD_LLD.md`, `docs/CONTRACTS.md` (R-22 draft), `docs/PROJECT_PLAN.md`, `docs/PRODUCT_STRATEGY.md`, `docs/DEMO_SCRIPT.md`, `docs/DESIGN_DIRECTION.md`, `docs/TEST_REPORT.md`, `boomi/marketplace/*`.
- A proposal doc says "Proposed revision to <file> section X" and lists the delta.

## Functional requirements (canonical IDs)

| ID | Requirement | Priority | Release | Owner (proposed) | Task |
|---|---|---|---|---|---|
| FR-01 | Backend for the mock-only screens per CONTRACTS 11-16: lifecycle, AI usage/limits/capability state, billing, ERP status, profile | Must | Dec 2026 | Nikhil (N-15, N-16), Uday (U-13), Roop (R-21) | N-15, N-16, U-13, R-21, R-22 |
| FR-02 | Execute the approved ERP change; retry failed executions (manager, retryable errors only) | Must | Dec 2026 | Uday | U-10, U-11 |
| FR-03 | Impact chain on case detail: event -> supplier -> POs -> items -> plants/locations -> customer orders, with exposure per node | Must | Dec 2026 | Roop (UI + portal read API) | R-23 (new) |
| FR-04 | Supplier risk score 0-100 from 5 factors (delivery performance, disruption history, single-source concentration, geography, quality), with a breakdown | Must | Dec 2026 | Nikhil | N-17 (new) |
| FR-05 | "Risk rising" early warning: +15 points in 30 days, or crossing into High | Should | Dec 2026 | Nikhil | N-17 |
| FR-06 | Single-source flag per item and per supplier | Should | Dec 2026 | Nikhil | N-17 |
| FR-07 | Recommendation outcome tracking: predicted vs actual delay and cost; accuracy KPI | Must | Dec 2026 | Nikhil | N-18 (new) |
| FR-08 | Automation level per tenant (suggest / auto-approve low-risk under an amount / full approval) | Could | 2027 | Nikhil + Uday | - |
| FR-09 | Lifecycle stage moves need approval; expiring documents raise tasks 30 days before expiry | Should | Dec 2026 (light) / 2027 (full) | Nikhil + Roop | N-16 + R-24 |
| FR-10 | "My work" inbox: cases, approvals, expiring documents and alerts waiting for me | Must | Dec 2026 | Roop | R-24 (new) |
| FR-11 | Saved views on the Suppliers, Risk and Lifecycle tables | Should | Dec 2026 | Roop | R-24 |
| FR-12 | Action command bar (Ctrl+K) | Could | 2027 | Roop | - |
| FR-13 | Guided empty states with a next action | Should | Dec 2026 | Roop | R-24 |
| FR-14 | Hosted frontend (Vercel, done in R-19) and backend (Render or similar) with seed and demo users; reset script | Must | Dec 2026 | Uday (backend), Roop (frontend) | U-12, R-19 |
| FR-15 | End-to-end rehearsal and demo video, 4 scenarios | Must | Dec 2026 | Roop (driver), all | S-03, R-11, S-05 |
| FR-16 | Calm UI palette and keyboard accessibility | Must | Dec 2026 | Roop | R-20 (pending merge) |
| FR-17 | Boomi Marketplace submission candidate package | Must | Dec 2026 | Roop | R-12, S-05 |
| FR-18 | Canonical ERP layer and adapter port via Boomi (mock adapter; SAP stub) | Should | Dec 2026 (mock) / 2027 (SAP) | Uday | U-14 |
| FR-19 | Boomi correlation process (Boomi-native path) | Should | Dec 2026 | Nikhil | N-08 |
| FR-20 | Supplier self-service portal, tier-2 mapping, external risk feeds, real SAP connector, production billing | Won't (Dec) | 2027 | - | roadmap |

## Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-01 | Tenancy: tenant comes only from JWT/API key. Every query is tenant-filtered. A foreign id behaves the same as a missing one. |
| NFR-02 | Security: role checks on every route. No secrets in git or logs. Rate limits on auth and agent calls (S-04). |
| NFR-03 | Governance: no ERP write without a recorded approval. State changes only via `workflow.services.transition()`. Audit row with correlation id on every decision, limit change and resume. |
| NFR-04 | AI: output is schema-validated and fact-checked before it is actionable. Missing data is stated. Usage is metered. Budget stop runs before each agent call. |
| NFR-05 | Accessibility: WCAG 2.1 AA contrast, full keyboard use, visible focus, chart text alternatives. |
| NFR-06 | Performance: dashboard < 2 s on seed data. Event to case < 10 s. Analysis < 60 s. Lists paginated. |
| NFR-07 | Reliability: a Boomi or agent failure leaves the case recoverable with a retry path. Demo reset script < 2 min. |
| NFR-08 | Quality: tests with every feature. Lint, typecheck and build green. Reviewer sign-off before merge. |

## Task IDs
- **Existing open tasks:**
  - Roop: R-16 review, R-18 review, R-20 in-progress, R-21 todo, R-22 in-progress.
  - Nikhil: N-08 todo, N-12 optional, N-14 todo.
  - Uday: U-10, U-11, U-12 todo; U-01..U-09 review.
  - Shared: S-01 in-progress, S-02..S-06 todo.
- **Proposed in the S-06 split** (pending Nikhil/Uday OK): N-15, N-16, U-13, U-14.
- **New proposals in this package:** R-23 (impact chain), R-24 (inbox, saved views, empty states), N-17 (risk score, early warning, single-source), N-18 (outcome tracking).
- **Capacity model:** 6 productive hours per member per day. Estimates come from `02_capacity.md`.

## Rules for writers
- Do not invent competitor features. Cite URLs and mark "search-summary only" where the source did.
- Keep published market figures separate from modelled assumptions.
- Every file starts with: title; "Status: PROPOSED - review only, not approved"; baseline SHA; date; "Supersedes / revises:" naming the existing doc.
- Markdown only, concise, tables over prose, no emoji.
- Do not modify any existing repo file. Write only your assigned files, in the output folder.
