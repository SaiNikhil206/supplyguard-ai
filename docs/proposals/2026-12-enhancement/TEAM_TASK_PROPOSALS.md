# Team Task Proposals (R-23, R-24, N-17, N-18)

Status: PROPOSED - review only, not approved
Updated 2026-12-04 for BRD V2 (added R-25 block and proposed deltas for owners; FR-07 / N-18 is Should)
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f
Date: 2026-12-03 (deadline 2026-12-31)
Supersedes / revises: `tasks/ROOP.md`, `tasks/NIKHIL.md`, `tasks/UDAY.md`, `tasks/SHARED.md` (S-06 block) and `docs/PROJECT_PLAN.md` s2/s3. Nothing here edits those files.

Rules
- Roop does not edit `tasks/NIKHIL.md` or `tasks/UDAY.md`. Nikhil and Uday paste their own blocks (N-17, N-18 and the S-06 split blocks) after they agree.
- The S-06 split blocks N-15, N-16, U-13, U-14, R-21 and R-22 already exist in `tasks/proposals/S-06-split.md` on `origin/roop/R-22-contracts-draft`. They are referenced here, not repeated.
- Estimates: 6 productive hours per member per day (capacity analysis). Freeze new scope on 10 Dec unless U-10 is complete; hard stop on features 20 Dec.
- Cut order if time runs short (V2): R-25 (Should) first, then N-12 (optional), then R-24, then N-18 (FR-07 is Should), then N-17 down to single-source + early warning, then R-23 down to read API + one component.
- Shapes for the new endpoints are proposed in `API_CONTRACT_CHANGES.md`; they need all three to sign before build.

## 1. Roop blocks (paste into `tasks/ROOP.md` after approval of scope)

### R-23: Impact chain view on case detail
- **Status:** todo
- **Sprint:** S4 (8-14 Dec) | **Est:** 3d | **Depends:** R-22, N-04 (done)
- **Branch:** `roop/R-23-impact-chain`
- **Model hint:** sonnet / medium (UI, serializers, tests); opus / medium only if the chain needs a new model
- **Deliverables:**
  - `GET /risk-cases/{id}/impact-chain` in `backend/apps/portal/` (tenant-scoped, all 4 user roles), built from `RiskCase.impact` and `AffectedPO`; nodes event > supplier > POs > items > plants/locations > customer orders, each with exposure. Missing data is stated per node, never invented.
  - Chain component on `pages/RiskCaseDetail.tsx`: keyboard-navigable tree (arrow keys, Enter to expand), text alternative for the exposure figures, MSW handler matching the contract.
  - Seed check: if customer-order data is absent in the seed, show "not in ERP data" and record the gap in Notes.
- **Acceptance:**
  - [ ] Shape matches API_CONTRACT_CHANGES.md as signed in CONTRACTS
  - [ ] Foreign or unknown case id returns the same 404 (NFR-01); pytest names recorded
  - [ ] Exposure per node sums to the case exposure, or the gap is shown
  - [ ] Vitest for expand/collapse and keyboard use; axe clean on the page
  - [ ] Screenshot saved at `docs/evidence/impact-chain.png`
- **Done in:** -
- **Notes:** Implements FR-03. Plan table to be written at start. Cut-down version: read API plus one component reusing case-detail data.

### R-24: My work inbox, saved views, guided empty states
- **Status:** todo
- **Sprint:** S5 (15-20 Dec) | **Est:** 2.5d | **Depends:** R-22, R-23 (shell), N-16 (documents, for the expiry feed)
- **Branch:** `roop/R-24-my-work`
- **Model hint:** sonnet / medium
- **Deliverables:**
  - `GET /me/work` in `apps/portal`: cases awaiting the user, approvals (managers), documents expiring within 30 days, alerts. Role-aware; tenant-scoped.
  - "My work" page and nav entry.
  - Saved views (filter presets) on Suppliers, Risk and Lifecycle tables. Decision first: browser storage only (no contract) or a server `SavedView`; default is browser storage.
  - Shared `EmptyState` component with a next action, used on every list page.
- **Acceptance:**
  - [ ] Inbox shows only the signed-in user's role-relevant items; a VIEWER sees no approval items
  - [ ] Expiring-document item appears at 30 days and not at 31
  - [ ] Saved view can be saved, applied and deleted; survives reload
  - [ ] Empty states checked on each list page with an empty tenant
  - [ ] Vitest + axe; screenshots in `docs/evidence/`
- **Done in:** -
- **Notes:** Implements FR-10, FR-11, FR-13, light FR-09. First item to cut. FR-12 (command bar) is 2027.

## 2. Nikhil blocks (for Nikhil to paste into `tasks/NIKHIL.md`; Roop does not)

### N-17: Supplier risk score, early warning, single-source flag
- **Status:** todo
- **Sprint:** S4-S5 (10-18 Dec) | **Est:** 3d | **Depends:** N-04 (done); N-16 seed data (soft)
- **Branch:** `nikhil/N-17-supplier-risk-score`
- **Model hint:** opus / medium (scoring rules, history), sonnet / medium (endpoints, tests)
- **Deliverables:**
  - Deterministic supplier score 0-100 in `apps/intelligence` from 5 factors: delivery performance, disruption history, single-source concentration, geography, quality. Returns the breakdown per factor; a missing factor is stated and excluded, never guessed.
  - Early warning: "risk rising" when the score rises 15 points in 30 days or crosses High. Needs a score history; table location decided with Uday (his `apps/core`) or kept in `apps/intelligence`.
  - Single-source flag per item and per supplier, using inventory and the alternates data.
  - Read endpoints under `apps/portal` or `intelligence`, per API_CONTRACT_CHANGES.md; role keys added in coordination with Uday (`ROLE_MATRIX`).
  - Thresholds from `Tenant.settings`, as with `thresholds_from_tenant`.
- **Acceptance:**
  - [ ] Same inputs always give the same score; breakdown sums to the total
  - [ ] Missing factor is reported, not invented
  - [ ] +15 in 30 days and crossing High each raise one warning (pytest with seeded history)
  - [ ] Single-source: 1 supplier flagged, 2 suppliers not
  - [ ] Tenant-scoped; foreign id equals missing id
- **Done in:** -
- **Notes:** Implements FR-04, FR-05, FR-06. No dependency on R-22, so it can start now. If short, keep only single-source + early warning.

### N-18: Recommendation outcome tracking and accuracy KPI
- **Status:** todo
- **Sprint:** S5 (15-22 Dec) | **Est:** 2d | **Depends:** N-10 (done), U-10
- **Branch:** `nikhil/N-18-outcome-tracking`
- **Model hint:** sonnet / medium
- **Deliverables:**
  - Outcome record per executed recommendation: predicted vs actual delay and cost, entered by a manager or seeded for the demo.
  - Accuracy KPI (share within a stated tolerance) and a read endpoint for the dashboard.
  - Audit row on each outcome write (NFR-03).
- **Acceptance:**
  - [ ] Outcome can be recorded only for an EXECUTED recommendation of the same tenant
  - [ ] KPI maths covered by pytest, including zero outcomes (stated, not 0%)
  - [ ] Audit row written with correlation id
  - [ ] Demo seed has at least 3 outcomes
- **Done in:** -
- **Notes:** Implements FR-07. Second cut candidate after R-24 (needs execution history, low demo value).

## 3. Existing S-06 split blocks (see `tasks/proposals/S-06-split.md`, not duplicated)

| Block | Owner | Summary | Needs |
|---|---|---|---|
| N-15 | Nikhil | AI governance backend | Nikhil approval |
| N-16 | Nikhil | Lifecycle backend + BRD line 37 | Nikhil approval |
| U-13 | Uday | `PATCH /me` | Uday approval |
| U-14 | Uday | Canonical ERP layer + adapter | Uday approval |
| R-21 | Roop | Billing + ERP-status read APIs | Roop (own file) |
| R-22 | Roop | CONTRACTS 11-16 | all three sign |

## 4. Proposed status and ownership changes

| Change | Where | Reason | Approval |
|---|---|---|---|
| S-06 driver Uday -> Nikhil | `tasks/SHARED.md` | Uday owns the serial Boomi chain U-10, U-11, U-12 | needs Nikhil approval and needs Uday approval |
| U-13 optional fallback to Roop | `tasks/UDAY.md` Notes | 0.5d; Roop has the largest slack; folder rules need an explicit handoff | needs Uday approval (Roop agrees) |
| R-16 stays `review` | `tasks/ROOP.md` | open box is the S-06 contract match | Roop (own file) |
| R-18 stays `review` | `tasks/ROOP.md` | open box is the S-06 a/h contract match | Roop (own file) |
| Add N-17, N-18 | `tasks/NIKHIL.md` | FR-04..07 | needs Nikhil approval |
| Add R-23, R-24 | `tasks/ROOP.md` | FR-03, FR-09..13 | Roop (own file) |
| N-17/N-18 table location (`apps/core` vs `apps/intelligence`) | models | `apps/core` is Uday's | needs Uday approval if `apps/core` |
| Do not merge `roop/R-22-contracts-draft--contracts` | git | edits NIKHIL.md and UDAY.md without approval | needs Nikhil approval and needs Uday approval, otherwise drop that branch |
| Clear 6 overdue `review` items (U-01, U-03..U-07) and S-01 | task files | sign-off backlog | needs Uday approval; Roop or Nikhil may review |
| U-07/U-08 residual boxes | `tasks/UDAY.md` | real open boxes, gate N-08 | needs Uday approval |

## 5. Roop block added in V2 (paste into `tasks/ROOP.md` after approval of scope)

### R-25: Supplier 360 page and visual regression baseline
- **Status:** todo
- **Sprint:** S5 (15-20 Dec) | **Est:** 14h (FR-22 8 h, NFR-09 6 h) | **Depends:** R-20
- **Priority:** Should; first Should to drop at the 10 Dec freeze
- **Branch:** `roop/R-25-supplier-360`
- **Model hint:** sonnet / medium
- **Deliverables:**
  - Supplier 360 page (FR-22): profile, risk score and factors (when FR-04 exists, else a stated gap), open POs and exposure, cases and disruption history, lifecycle stage and documents, scorecard and audit trail. Reuses existing APIs (`portal/views.py:120-141`); sections lacking data say so; tenant-scoped.
  - Visual regression baseline (NFR-09): Playwright screenshot comparison (dev dependency only, no new UI library) for main screens, light and dark, 1440 px and 375 px.
- **Acceptance:**
  - [ ] Page opens from the supplier list; sections without data state it
  - [ ] Foreign or unknown supplier id returns the same 404 (NFR-01)
  - [ ] Vitest and axe clean on the page; keyboard reachable
  - [ ] Baseline screenshots committed; diff run passes locally or in CI
- **Done in:** -
- **Notes:** Implements FR-22 and NFR-09. Advisor estimate; Roop confirms by 6 Dec.

## 6. Proposed deltas for owners to apply (Roop does not edit `tasks/NIKHIL.md` or `tasks/UDAY.md`)

| Target | Delta | Hours (advisor est.) | Approval |
|---|---|---|---|
| U-10 / U-11 (Uday) | FR-21: Idempotency-Key = execution id, read-back verify through Boomi, `VERIFIED` / `MISMATCH`, alert and audit; retry reuses the key; reconciliation job + API (ADMIN and PROCUREMENT_MANAGER); injected-mismatch test. U-10 starts from a stub | 10 | needs Uday approval |
| U-12 (Uday) | NFR-10: sign-up off, `admin/` hidden or allow-listed, rate limits incl. agent calls, low AI caps, one-command reset under 2 min, health and warm-up, secrets in host env | 6 | needs Uday approval |
| N-16 (Nikhil) | FR-09 minimal: stage-request model and approval, document-validity check, audit row | 6 | needs Nikhil approval |
| N-17 (Nikhil) | FR-04 weights in tenant settings with audit, evidence coverage and "insufficient evidence", formula version | 5 | needs Nikhil approval |
| R-21 (Roop) | Reconciliation report UI (owner of D9 to confirm) | 4 | Roop (own file); D9 with Uday |
| R-20 follow-up (Roop) | WCAG 2.2: target size 24 px, focus not obscured, dragging alternative, consistent help, redundant entry, accessible authentication | 4 | Roop (own file) |

Optional mitigation (needs Nikhil and Uday approval): move the Django-side verification and reconciliation logic from U-10/U-11 into Nikhil's workflow app to shorten Uday's lane by about 6 h.
