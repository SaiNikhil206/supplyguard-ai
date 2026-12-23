# SupplyGuard AI - UI/UX Improvement Plan

Status: PROPOSED - review only, not approved
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f (2026-12-01 07:08 UTC)
Date: 2026-12-03
Updated 2026-12-04 for BRD V2 (accessibility target raised to WCAG 2.2 AA; adds Supplier 360 page notes FR-22, visual regression baseline NFR-09, reconciliation report UI FR-21; FR-10 and FR-07 related items are cut candidates; R-25 is new).
Supersedes / revises: Proposed revision to `docs/DESIGN_DIRECTION.md` (deltas only). Builds on pending `roop/R-20-calm-a11y` (not merged).

Stack stays: React, Vite, TS, Tailwind, Radix, Recharts. No new UI library. Owner of every item: Roop. S# = screenshot number in `screenshots/` (e.g. `screenshots/04-risk-command-center.jpg`). Screenshots were downscaled (~720px wide), so contrast and type-size judgments come from code, not images.

## 1. Principles adopted

Source: Phenomenon Studio, "UI/UX design for enterprise software" (https://phenomenonstudio.com/article/ui-ux-design-for-enterprise-software-key-principles-and-pitfalls/, opened and read). Dribbble supply-chain page returned empty content; no Dribbble patterns are used.

| # | Principle (delta to DESIGN_DIRECTION) | Source | Applied as |
|---|---|---|---|
| P-1 | Task clarity: the first screenful is the thing to act on | Phenomenon "task clarity" | Actionable list before KPI row; auto-select first waiting case |
| P-2 | Progressive disclosure: only what the current step needs | Phenomenon | Compact stepper, evidence expandable, capability cards moved to Limits |
| P-3 | Consistency: one component per job | Phenomenon | One `PageHeader`, `KpiTile`, `formatTime`, status-to-tone map |
| P-4 | Role-based design: attention follows role and status | Phenomenon | Dim terminal statuses, count badges, "one decision per case" copy |
| P-5 | High-density data stays scannable | Phenomenon | Sortable, sticky tables, density toggle (2027) |
| P-6 | Keep a path for the power user | Phenomenon "neglecting the power user" | Saved views (R-24), shortcuts and Ctrl+K (2027) |
| P-7 | Colour only for meaning (not decoration) | Phenomenon "decoration over problem-solving" plus existing UI-style preference and R-20 | Neutral series colour, semantic colour for severity only |
| P-8 | Organise by user task, not by table | Phenomenon "database-centric design" | Impact chain (R-23), "My work" inbox (R-24) |
| P-9 | Accessibility is a requirement, at WCAG 2.2 AA | NFR-05 (V2), FR-16 (project) | Section 5 |

## 2. Global findings

| Area | Finding | Evidence | Rec | P | Pri | h | Rel | FR/NFR |
|---|---|---|---|---|---|---|---|---|
| Nav | Sidebar default is expanded with labels. Collapse state is in localStorage, not per user. | `layout/AppShell.tsx` `readCollapsed()`, `COLLAPSE_KEY`; S1-S14 show a leftover collapsed state from the test browser (not a defect) | Key storage by user id; test rail mode keeps tooltip and `aria-label` on all 11 items | P-3 | P3 | 1 | Dec | NFR-05 |
| Nav | Ten tile colours with no meaning | `layout/nav.ts` `toneTile`; R-20 `navIconTile` | Merge R-20 | P-7 | P1 | 0 | Dec | FR-16 |
| Nav | No pending-count badges though Approval Center knows "1 waiting" | S7 | Count badge on Approvals and Risk, danger only when > 0 | P-4 | P2 | 1.5 | Dec | FR-10 |
| Header | Permanent "Mock ERP Connected" pill, no global search | S1-S14 | Prominent only when unhealthy; Ctrl+K on Radix Dialog | P-6 | P2 | 6 | 2027 | FR-12 |
| Hierarchy | Eyebrow + H1 + subtitle + KPI row before content | S6, S7 | Actionable list first, compact KPIs | P-1 | P2 | in per-screen | Dec | - |
| Hierarchy | Solid red Critical on a Recovered case | S4 row 3 | Dim severity for terminal statuses | P-4 | P2 | 3 | Dec | - |
| Consistency | Hand-rolled page headers; Profile narrow, Settings/AI Usage differ | S10, S13, S14 | One `PageHeader` | P-3 | P2 | 8 (with KpiTile) | 2027 | - |
| Consistency | Three KPI components | `ui/KpiTile.tsx`, `features/overview/KpiCard.tsx`, `patterns/StatCard.tsx` | Consolidate to `KpiTile` | P-3 | P2 | incl. above | 2027 | - |
| Density | Rows ~48-56px; Event column hidden below xl | S2, S4, `CaseTable.tsx:21` | Compact density toggle per user | P-5 | P3 | 2 | 2027 | NFR-06 |
| Tables | No sort/column chooser; `<tr onClick>`; scroll wrapper not focusable; only Suppliers has sticky header; pagination only on Risk | `SupplierTable.tsx:110`, `Table.tsx:6`, `Pagination.tsx` | Real links, `aria-sort`, `tabIndex=0` region | P-5, P-9 | P1 (a11y) / P2 (sort) | 2 / 6 | Dec / 2027 | NFR-05, NFR-06 |
| Tables | Dates: ISO in Audit, relative in Risk, absolute in Supplier detail | S12, S4, S3 | One `formatTime`, absolute in `title`; UTC in Audit | P-3 | P3 | 1 | 2027 | - |
| Charts | Sinusoidal sparkline and +79% / +300% deltas look like seed artefacts; decorative colours | S1 | Hide low-base deltas, neutral series, `aria-label` summary, smooth demo seed | P-7 | P1 | 1.5 | Dec | NFR-05 |
| Dialogs | Approve has no summary of the ERP effect | `DecisionForm.tsx` | Confirm step stating change and exposure | P-2, P-4 | P2 | 1.5 | Dec | NFR-03 |
| Empty | "Select a case" panel and 1-row picker are dead space | S6, S7 | Auto-select first case, selection in URL | P-1 | P1 | 3 | Dec | FR-13 |
| Loading | Skeletons only in KPI tiles | `KpiTile.tsx:50` | `SkeletonRows` for tables | P-3 | P3 | 1.5 | 2027 | NFR-06 |
| Error | `ErrorState` has `role=alert` but no standard retry; real-backend failures unverified | `ui/ErrorState.tsx:15` | "Could not load X - Retry" slot; MSW 500 tests on 3 pages | P-3 | P2 | 3 | Dec | NFR-07 |
| Productivity | Filters are URL-driven (good base) but not named or saved; Suppliers filters do not appear to persist | `RiskInbox.tsx:25`, S2 | Saved views = named query strings (R-24); shortcuts 2027 | P-6 | P2 | in R-24 | Dec / 2027 | FR-11, FR-12 |

## 3. Per-screen findings

| Screen | Issue | Evidence | Recommendation | Principle | Pri | h | Release | FR/NFR |
|---|---|---|---|---|---|---|---|---|
| Login | Demo hint shows password in plain text | `Login.tsx:138-139` | Show only with demo env flag; click-to-fill | P-4 | P2 | 1 | Dec | NFR-02 |
| Login | Error `aria-live` not verified | `Login.tsx:24` | `role=alert`, move focus | P-9 | P3 | 0.5 | Dec | NFR-05 |
| Overview | KPIs not ordered by urgency | S1 | Open cases, approvals, exposure, recovered; tiles link to filtered lists | P-1 | P1 | 2 | Dec | FR-10 |
| Overview | Red low-base deltas, wavy sparkline | S1 | Suppress deltas, neutral line, smooth seed | P-7 | P1 | 1.5 | Dec | FR-16 |
| Overview | CTA duplicates nav | S1 | "N cases need attention" link | P-1 | P3 | 0.5 | Dec | - |
| Suppliers | Count chips look like filters | S2 | Clickable severity chips, drop dropdown | P-3 | P2 | 2 | 2027 | - |
| Suppliers | No sort | S2 | Sortable headers, default risk desc | P-5 | P2 | 2 | 2027 | - |
| Suppliers | Row click only via `onClick` | `SupplierTable.tsx:110` | Name cell as real link | P-9 | P1 | 1 | Dec | NFR-05 |
| Suppliers | On-time bar colours without legend | S2 | Legend or single colour + number | P-7 | P3 | 0.5 | 2027 | - |
| Supplier detail | Empty lower half | S3 | "Open POs at risk" panel and linked cases | P-1 | P2 | 4 | 2027 | FR-03 |
| Supplier detail | "Not available" same weight as values; duplicate breadcrumb | S3 | Muted style plus tooltip; remove in-page crumb | P-3 | P3 | 1 | 2027 | - |
| Risk | Critical tile not emphasised; four equal tiles | S4 | Danger outline only if > 0 | P-4 | P2 | 1 | Dec | - |
| Risk | Recency order, resolved Critical solid red | S4 | Needs-action first; dim terminal | P-4 | P1 | 2 | Dec | FR-10 |
| Risk | Only status filter; tiles not clickable | S4 | Tiles as filters; search supplier/case | P-6 | P2 | 2 | Dec | FR-11 |
| Risk | "Simulate" is the loudest button | S4, S15 | Secondary variant | P-4 | P3 | 0.5 | Dec | - |
| Risk (mobile) | Table clipped to 3 columns, no scroll cue | S15, `CaseTable.tsx:21,51` | Card list below 640px | P-1 | P1 | 3 | Dec | NFR-05 |
| Case detail | 8-step stepper pushes analysis down | S5 | Compact stepper, sticky action bar | P-2 | P1 | 3 | Dec | FR-03 |
| Case detail | Fact/Estimate tags small; gauge vs confidence compete; uppercase SYSTEM lines | S5 | Larger tags and legend; confidence beside score; sentence case | P-2, P-3 | P3 | 2.5 | 2027 | NFR-04 |
| Recommendations | Single-case picker hides options | S6 | Open top pending case; picker as side list | P-1 | P1 | 2 | Dec | - |
| Recommendations | Preferred option not shown in list | S6 | "Recommended: option, lead time, cost" | P-2 | P2 | 1 | Dec | FR-07 |
| Approvals | Right panel empty while 1 case waits | S7 | Auto-select, selection in URL | P-1 | P1 | 1 | Dec | FR-10 |
| Approvals | "Execution: Failed" is plain text | S7 | Danger chip, "View error / Retry" | P-4 | P1 | 1.5 | Dec | FR-02 |
| Approvals | No bulk approve (governance) | S7 | Subtitle "one decision per case"; no bulk | P-4 | P3 | 0.25 | Dec | NFR-03 |
| What-if | Long form, Run below fold, duplicate search/select | S8 | Merged combobox, sticky Run; `aria-live` results | P-2 | P2 | 3.5 | 2027 | - |
| Lifecycle | Pipeline 5th column cut at 1440 | S9, `PipelineTab.tsx:46` | Snap scroll, visible counts | P-5 | P3 | 1 | 2027 | FR-09 |
| Lifecycle | Raw checkbox and own table wrapper (code review only) | `OffboardingTab.tsx:132`, `DocumentsTab.tsx:33` | Shared `Checkbox`, shared Table | P-3 | P2 | 1.5 | 2027 | - |
| Lifecycle | KPI "Docs expiring" has no click-through | S9 | Link to filtered Documents | P-1 | P2 | 1 | Dec | FR-09 |
| AI Usage | Four levels stacked before the chart | S10 | Capability cards into Limits; chart first | P-2 | P2 | 3 | 2027 | FR-01 |
| AI Usage | Two adjacent tab styles; "Approve and resume" lacks cost confirm | S10 | Segmented range control; confirm stating cap raise | P-3, P-4 | P2 | 2 | 2027 | NFR-04 |
| Integration | "1 of 1 healthy" donut wastes top half; tiles not clickable | S11 | One status line when <= 3 systems; tiles link to filtered events | P-1 | P2 | 3.5 | Dec (1.5) / 2027 (2) | NFR-07 |
| Audit | Tall filter form; no CSV; ISO dates; "USR-2" actor | S12 | Single-row filters, export, presets, display names | P-5, P-6 | P2 | 6 | 2027 | NFR-03 |
| Settings | Save/Reset not in view; unformatted 500000 | S13 | Sticky save bar with dirty guard; tenant currency format | P-3 | P2 | 2.5 | 2027 | - |
| Profile | Narrow layout, Appearance below fold | S14 | Align to common width | P-3 | P3 | 1 | 2027 | FR-01 |

## 4. Component changes (`frontend/src/components/ui/`)

| File | Change |
|---|---|
| `Table.tsx` | Sortable `TH` (`aria-sort`, button); `sticky` option; scroll wrapper `tabIndex=0`, `role="region"`, label; clickable row renders a real link in the first cell; density prop (2027) |
| `KpiTile.tsx` | Absorb `KpiCard.tsx` and `StatCard.tsx`; optional `href`; neutral tile, semantic tone only; hide delta under minimum base |
| `ErrorState.tsx` / `EmptyState.tsx` | Standard retry slot; compact inline variant for table bodies; next-action slot (FR-13) |
| `Spinner.tsx` | Add `SkeletonRows` |
| `Badge.tsx`, `StatusBadge.tsx`, `SeverityBadge.tsx` | `muted` variant for terminal statuses; one status-to-tone map; keep icon plus text |
| `Tabs.tsx` | `segmented` variant for range switchers |
| `Dialog.tsx` / `Sheet.tsx` | Sticky footer; Sheet as case quick view |
| `Field.tsx` | Add `Checkbox`; replace raw inputs (`ProfilePage.tsx:117`, `OffboardingTab.tsx:132`) |
| New, no library | `PageHeader`, `FilterBar`, `Pagination` (moved from `features/risk/inbox/Pagination.tsx`) |

## 5. Accessibility plan (builds on R-20) - target WCAG 2.2 AA

BRD V2 raises NFR-05 from WCAG 2.1 AA to **2.2 AA** (Must). The 2.1 items below stay; section 5a adds the six 2.2 criteria with concrete UI fixes.

R-20 already adds `RouteAnnouncer`, `a11y.test.tsx` (axe), `contrast.test.ts` and the neutral palette. Baseline already has a skip link, focus rings, reduced-motion handling (`index.css:141`) and a 4.5:1 claim (`index.css:7`).

1. Merge R-20 first; all hours below assume it.
2. R-20 follow-up: real links instead of `<tr onClick>`, focusable table scroll regions, minimum text 12px (13 hard-coded `text-[Npx]` sizes remain), `aria-label` summary on each Recharts chart (NFR-05 text alternative).
3. Add axe cases for Lifecycle tabs and the new mobile card list; re-check dark-mode contrast after R-20's ~80-line `index.css` edit.
4. Colour never the only signal: sparklines and on-time bars get a number or legend; severity keeps icon plus text.
5. Announce results (What-if run, `aria-live`) and move focus to Login errors.
6. Manual pass (not automatable): keyboard-only walk of the demo scenario, one screen-reader spot check, touch targets >= 44px on chips and pagination.

## 5a. WCAG 2.2 delta (NFR-05, Must; Roop, R-20 follow-up, about 4 h)

| Criterion | What it means here | Concrete UI fix |
|---|---|---|
| 2.4.11 Focus not obscured (min) | A focused control is never fully hidden by sticky UI | The app shell has a sticky header and the case detail gets a sticky action bar (item 7): add `scroll-padding-top` / `scroll-margin` equal to the header height and bottom padding for the action bar; test Tab through Approvals and Case detail with both sticky |
| 2.4.13 Focus appearance (AAA, guidance only) | Visible, high-contrast focus | Keep the R-20 focus ring (2 px, 3:1); no extra work |
| 2.5.7 Dragging movements | Any drag has a single-pointer alternative | Lifecycle pipeline kanban (`PipelineTab.tsx`) and any reorder must offer a "Move to stage" menu or button; saved-view reordering uses up/down buttons |
| 2.5.8 Target size (min) 24 x 24 px | Pointer targets at least 24 px or spaced | Audit icon buttons, chips, pagination, table row actions, sidebar rail icons and the dismiss buttons; set a 24 px minimum in `Button`/`Badge` hit areas (the 44 px check in section 5 item 6 stays the preference for touch) |
| 3.2.6 Consistent help | Help appears in the same place on every page | One help link in the `AppShell` footer or header on all pages (demo guide / contact), same relative order; test on every route |
| 3.3.7 Redundant entry | Do not ask again for what was already entered | Forms (stage request, offboarding, AI limits, profile) prefill from previous steps; the approval reason field is not requested again at confirm; Settings does not ask for the currency twice |
| 3.3.8 Accessible authentication (min) | No cognitive function test to log in | Login stays username and password with paste and password-manager autofill allowed (`autocomplete` attributes, no paste blocking); no CAPTCHA puzzle, no memory test; the demo hint click-to-fill (Login row) helps and must be reachable by keyboard |

Verification: axe (R-20 test) plus a per-criterion checklist and a manual keyboard pass (see TESTING_AND_ACCEPTANCE_PLAN.md, TC-61, TC-62).

## 5b. Supplier 360 page (FR-22, Should, R-25, about 8 h)

Reuses the existing supplier detail route and `features/suppliers/detail`; no new library. Sections, each independent with its own loading, empty and error state ("not available" is muted, never invented):

| Section | Content | Source |
|---|---|---|
| Header | name, country, tier, lifecycle stage chip, risk band chip with score or "insufficient evidence" | supplier detail, N-17 optional |
| Risk score and factors | five factors with weight, value and evidence coverage; missing inputs listed; formula version in a tooltip | `GET /suppliers/{id}/risk-score` |
| Open POs and exposure | table with exposure total, links to cases | existing PO and case lists |
| Cases and disruption history | recent cases, events timeline | existing endpoints |
| Lifecycle and documents | stage, documents with validity chips, pending stage request | R-22 section 13 (mock until N-16) |
| Scorecard | KPI tiles | lifecycle scorecard |
| Audit trail | recent audit rows for this supplier | audit list filtered |

Layout: one column below 640 px (sections stack, collapsed by default except header and risk), two columns at 1440 px. Anchor links in a sticky section nav (respects focus not obscured). Every chart or bar has a text alternative. It is the first Should to drop if the capacity is tight (D7).

## 5c. Visual regression baseline (NFR-09, Should, R-25, about 6 h)

| Item | Detail |
|---|---|
| Tool | Playwright screenshot comparison as a dev dependency (none exists today: no `e2e/`, `frontend/package.json` has Vitest only); no new UI library |
| Screens | Overview, Suppliers, Supplier 360, Risk Command Center, Case detail with impact chain, Approvals, Lifecycle, AI Usage, Integration, reconciliation report |
| Matrix | light and dark x 1440 px and 375 px |
| Data | MSW seed with a fixed `--as-of` clock and animations disabled so diffs are stable |
| Baseline | images committed; update only by an explicit command; diff run passes locally or in CI |
| Rule | a palette or layout change that moves a baseline needs the images updated in the same PR |

Note: this also gives a record of the R-20 calm palette before and after the merge.

## 5d. Reconciliation report UI (FR-21, R-21 or a small new item, owner decision D9)

| Item | Detail |
|---|---|
| Access | nav item or Integration Center tab "Reconciliation", visible to ADMIN and PROCUREMENT_MANAGER only; others see nothing (not a disabled link) |
| Content | last run time and trigger, checked and drift counts, table of drift items (execution, case, PO, kind `MISSING`/`PARTIAL`/`CHANGED_AFTER_WRITE`, expected vs actual, detected at); empty state "No drift in the last run" with the run time |
| Action | "Run now" (on demand); the report never offers an automatic fix, only a link to start a new approval flow |
| Execution badge | on the case timeline and Approvals: `Verified` (success tone, check icon), `Mismatch` (danger tone, alert icon, opens `mismatch_details`), `Pending verification` (neutral, clock icon); icon plus text, never colour alone |
| Accessibility | table follows section 4 `Table.tsx` rules (scroll region, real links); run status announced with `aria-live` |

## 6. Responsive and mobile

| Change | Evidence | h | Release |
|---|---|---|---|
| Case list as stacked cards below 640px (case, supplier, status chip, exposure) | S15 | 3 | Dec |
| Verify >= 44px touch targets on chips and pagination | not measurable from S15 | 0.5 | Dec |
| Kanban snap scrolling and per-stage counts | S9 | 1 | 2027 |
| Hamburger plus `Sheet` nav exists (`AppShell.tsx`); keep, test with the new badges | `AppShell.tsx` | in R-24 | Dec |
| 24 px minimum target size (WCAG 2.5.8) on chips, pagination and icon buttons; Supplier 360 single column | section 5a, 5b | in R-20 follow-up / R-25 | Dec |

KPI tiles already reflow well at 375px (S15).

## 7. Not verified

- Dark mode (tool could not switch; `.dark` block at `index.css:59`).
- Login (no capture); Lifecycle Documents, Scorecard, Offboarding tabs; Settings Recovery policy and Users and roles tabs; AI Usage Credits, Billing and Limits tabs; case detail below the fold; Recommendations options view; decision dialog.
- Expanded sidebar layout (screenshots show a leftover collapsed state, not a default).
- Real-backend mode, API error and loading states, 403 role-hidden nav items, session expiry.
- Pixel-level contrast and touch-target size; keyboard flow and screen-reader output.
- Behaviour with hundreds of cases or suppliers; Suppliers pagination.
- Dribbble supply-chain patterns (page returned empty; none used).

## 8. December UI backlog (about 29 h, assumes R-20 merged; V2 additions listed after the table)

"Small fix" = no new task; attach to the named existing task or open item. Hours for R-23 and R-24 feature work itself (impact chain, inbox, saved views, empty states) are in `02_capacity.md`, not here; these are the UI-polish hours that ride along.

| # | Item | h | Maps to | FR/NFR |
|---|---|---|---|---|
| 1 | Auto-select first case in Approvals and Recommendations; selection in URL | 3 | R-24 | FR-10, FR-13 |
| 2 | Execution-failed chip and "view error / Retry"; dim terminal severities in Risk | 3 | Small fix, Roop (approvals UI, follows U-11 retry) | FR-02 |
| 3 | Mobile case cards below 640px | 3 | Small fix under R-20 (responsive) | NFR-05 |
| 4 | Real links in rows, `Table.tsx` scroll-region a11y | 2 | R-20 follow-up | NFR-05 |
| 5 | Overview: reorder KPIs, links, suppress low-base deltas, smooth demo seed | 4 | R-24 (landing links to "My work") | FR-10, FR-16 |
| 6 | Nav count badges; sidebar collapse per user plus rail a11y check | 2.5 | R-24 | FR-10, NFR-05 |
| 7 | Case detail: compact stepper, sticky action bar | 3 | R-23 | FR-03 |
| 8 | Risk default sort by needs-action; clickable severity tiles | 3 | R-24 (saved views base) | FR-11 |
| 9 | Login demo hint behind env flag | 1 | Small fix (S-04 hardening) | NFR-02 |
| 10 | Error/retry standard, MSW 500 tests on 3 main pages | 3 | Small fix under R-20 test work | NFR-07 |
| 11 | Integration Center single-system view (if time) | 1.5 | Small fix | NFR-07 |
| | **Sum** | **28** (+1 Login error focus 0.5, touch-target check 0.5 = 29) | | |

V2 additions (hours from the propagation sheet, owners confirm by 6 Dec; separate from the 29 h): WCAG 2.2 delta 4 h (R-20 follow-up, Must); reconciliation report UI and verification badge 4 h (R-21, FR-21, Must); Supplier 360 8 h and visual regression baseline 6 h (R-25, Should, first Should to drop). Items 1, 5, 6 and 8 above map to R-24 and are cut candidates with FR-10.

2027 (not scheduled): sortable headers, column chooser and density toggle (6); `PageHeader`/`KpiTile` consolidation, `Checkbox`, segmented tabs (8); shortcuts and Ctrl+K (10); Audit export, presets, actor names, sticky Settings save (7); What-if combobox (3); Supplier detail POs-at-risk (4); bulk actions excluding approvals (8).

Open: task mapping for "small fix" rows needs Roop to confirm which existing task absorbs each; no cross-team dependency except item 2 (U-11 retry endpoint, Uday).
