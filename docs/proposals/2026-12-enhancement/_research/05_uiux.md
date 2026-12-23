# SupplyGuard AI - UI/UX review (baseline + pending R-20)

Scope: 15 screenshots (mock mode), source at `D:/hackathon/sg-review/frontend/src`, R-20 diff. Principles = Phenomenon Studio checklist (task clarity, progressive disclosure, consistency, role-based design, high-density data, power user, "decoration over problem-solving", "database-centric design"). No Dribbble patterns used. Owner of every item: Roop. S# = screenshot number.

Notes: screenshots were delivered downscaled (~720px wide), so pixel-level contrast and type-size judgments are from code, not images. The icon-only sidebar in the screenshots is a leftover collapsed state in the test browser (localStorage `sg.sidebar.collapsed`); by default the sidebar expands with labels. It is not reported as a defect.

## 1. Global findings

| Area | Finding | Evidence | Fix | Principle | Pri |
|---|---|---|---|---|---|
| Navigation | Sidebar collapse is stored in localStorage and is not tied to the user. Verify it persists per user and that rail mode keeps tooltip + `aria-label` on all 11 items (labels and group headings are hidden in the rail). | `layout/AppShell.tsx` `readCollapsed()`, `COLLAPSE_KEY`; S1-S14 show rail state | Key the storage by user id; test rail mode a11y. | Task clarity | P3 |
| Navigation | Ten different tile colours carry no meaning (rose=Risk, emerald=Approvals are the only semantic ones). R-20 fixes this (`navIconTile` neutral, active = primary). | `layout/nav.ts` `toneTile`; R-20 `nav.ts` | Merge R-20. | Decoration over problem-solving | P1 (done by R-20) |
| Nav | No pending-count badges (approvals waiting, critical cases) although Approval Center knows "1 waiting". | S7 vs rail | Count badge on Approvals and Risk, neutral/danger only when > 0. | Role-based, task clarity | P2 |
| Header | Top bar spends space on a permanent "Mock ERP Connected" pill and user name + tenant + role in two lines; no global search or command palette. | S1-S14 header | Show pill prominently only when not healthy; add Ctrl+K search (cases, suppliers, RC-ids) built on existing Radix Dialog. | Power user | P2 |
| Hierarchy | Every page has eyebrow + H1 + subtitle + (often) KPI row before any actionable content. On Approval Center and Recommendations the action sits in a mostly empty page. | S6, S7 | Put the actionable list first; KPI row compact. | Task clarity, database-centric | P2 |
| Hierarchy | Solid red "Critical" chip is used for a case that is already Recovered (RC-000043); attention is drawn to resolved work. | S4 row 3 | Dim severity once status is terminal (Recovered/Closed/Rejected). | Role-based, density | P2 |
| Consistency | Page header block (eyebrow/H1/subtitle) hand-rolled per page; Profile is a centred narrow column, others full width; Settings/AI Usage use different tab styles/positions. | S13, S14, S10 | One `PageHeader` component (title, eyebrow, subtitle, actions slot, live-updated chip). | Consistency | P2 |
| Consistency | Three KPI components: `components/ui/KpiTile.tsx`, `features/overview/KpiCard.tsx`, `patterns/StatCard.tsx`. Icon placement differs (S4 left, S1/S3 right). | S1, S3, S4, S9 | Consolidate to one `KpiTile`. | Consistency | P2 |
| Density | Tables are comfortable (~48-56px rows) with 12 suppliers and 6 cases; at volume the page scrolls a lot. Event column hidden below xl (`CaseTable.tsx:21`). | S2, S4 | Add a density toggle (compact 36px rows) stored per user. | High-density data | P3 |
| Tables | No sortable headers, no column chooser, no bulk select; row click navigates by `onClick` on `<tr>` (`SupplierTable.tsx:110`), not keyboard reachable unless a link exists inside. Pagination exists only on Risk (`Pagination.tsx`). `Table.tsx:6` scroll wrapper has no scroll hint or `tabIndex`. Only Suppliers has a sticky header. | S2, S4, S12 | Sortable `TH` with `aria-sort`, sticky header option, `tabIndex=0` on scroll region. | High-density, power user | P1 (a11y) / P2 (sort) |
| Tables | Dates raw ISO ("2026-11-18 10:13:05 UTC") in Audit; relative ("1 d ago") in Risk; absolute in Supplier detail. Correlation ID truncated to 8 chars + copy. | S12, S4, S3 | One `formatTime` helper: relative with absolute in `title`/tooltip. Keep UTC in Audit. | Consistency | P3 |
| Charts | Overview exposure sparkline, risk-case trend (alternating 1,4,1,4 bars) and a +300% delta look like seed artefacts; red 79% / 300% chips on 3 cases are alarming noise. Axis shows only 15/30/45/60L; colour is decorative (orange bars, purple area). | S1 | Hide delta when base < threshold; neutral series colour, semantic colour only for severity; check mock series for the demo; add `aria-label` summary per chart. | Decoration over problem-solving | P1 (demo) |
| Dialogs | `Dialog` used for decision form, simulate disruption, users, offboarding, capability state; `Sheet` used for mobile nav only. No confirmation summary of the ERP effect seen. | `DecisionForm.tsx`, `SimulateDisruption.tsx` | Confirm step for Approve states the ERP change and exposure; use `Sheet` for case quick view from lists. | Progressive disclosure | P2 |
| Empty | `EmptyState` is good (S8). But "select a case" empty panel (S7) and a 1-row case picker (S6) are dead space. | S6, S7, S8 | Auto-select first waiting case; Recommendations lands on top case with a case switcher. | Task clarity | P1 |
| Loading | Skeletons only in KPI tiles (`KpiTile.tsx:50`, `KpiCard`); other panels use Spinner/text. | grep Skeleton | Skeleton rows for tables and chart cards; page-enter animation kept short (reduced-motion already handled at `index.css:141`). | Perceived performance | P3 |
| Error | `ErrorState` has role=alert, but no page-level retry pattern seen; real-backend failures unverified. | `ui/ErrorState.tsx:15` | Standard "Could not load X - Retry" in every query consumer; test with MSW 500. | Consistency | P2 |
| Responsive | Mobile (S15): KPI tiles reflow well; table shows Case, Supplier, Severity only, remaining columns cut, no scroll cue. Hamburger + sheet exists. | S15, `CaseTable.tsx:21,51` | Mobile case list as stacked cards (case, supplier, status chip, exposure). | Task clarity | P1 |
| Responsive | Kanban (S9) cuts the 5th column at 1440; horizontal scroll only. | S9, `PipelineTab.tsx:46` | Snap scrolling + per-stage counts; acceptable for Dec. | High-density | P3 |
| A11y | Baseline already has skip link (`AppShell.tsx`), focus rings, reduced-motion, 4.5:1 claim (`index.css:7`). R-20 adds `RouteAnnouncer`, axe tests, contrast test, neutral palette. Gaps left: 13 hard-coded `text-[Npx]` sizes, `<tr onClick>`, small uppercase muted labels, colour-only series in sparklines. | `index.css`, R-20 `a11y.test.tsx` | Merge R-20, raise min text to 12px, add axe cases for Lifecycle tabs. | Accessibility | P1 |
| Productivity | No bulk actions, saved views or keyboard shortcuts. Filters are URL-driven (Risk, Lifecycle, AI Usage use `useSearchParams`), a good base: shareable but not named/saved. Suppliers filters do not appear to persist. | `RiskInbox.tsx:25`; S2 | Saved views = named query strings in localStorage. Shortcuts: `g r`, `g a`, `/` focus search, `?` help. | Power user | P2 (bulk in 2027) |

## 2. Per screen

### Login (not captured; code-reviewed: `pages/Login.tsx`)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Demo-user hint shows the password in plain text | `Login.tsx:138-139` | Show only when a demo env flag is on; "click to fill" buttons | Role-based | P2 | 1 |
| Error is "Invalid username or password"; `aria-live` not verified | `Login.tsx:24` | Ensure `role=alert` and focus moves to it | A11y | P3 | 0.5 |

### Executive Overview (S1)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| 6 KPI tiles plus 2 charts, not ordered by urgency; the most actionable (open cases, approvals waiting) are not first | S1 | Order: open cases, approvals waiting, exposure, recovered; tiles link to filtered lists | Task clarity | P1 | 2 |
| Deltas "+79%" and "+300%" in red; sinusoidal sparkline | S1 | Suppress low-base deltas; neutral line colour; smooth demo seed | Decoration | P1 | 1.5 |
| Colourful tile icons | `KpiCard.tsx:9-16` | R-20 palette covers it | Consistency | P1 | 0 |
| CTA "Open Risk Command Center" duplicates nav | S1 | Replace with "3 cases need attention" link | Task clarity | P3 | 0.5 |

### Suppliers (S2)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Count chips (Critical 1 / High 2...) look like filters but are not; filter is in the dropdown | S2 | Make chips clickable severity filters, drop dropdown | Consistency | P2 | 2 |
| No sort on Risk, Open POs, On-time | S2 | Sortable headers, default risk desc | High-density | P2 | 2 |
| Row click only via `onClick` on row | `SupplierTable.tsx:110` | Name cell is a real link | A11y | P1 | 1 |
| On-time bar orange for 78-85%, green >=90 with no legend | S2 | Legend or single colour + number | Decoration | P3 | 0.5 |

### Supplier detail (S3)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Large empty lower half; only disruption history | S3 | Add "Open POs at risk" mini-table and linked cases | Task clarity | P2 | 4 |
| "Quality pass: Not available" has same weight as numbers | S3 | Muted style + tooltip why | Consistency | P3 | 0.5 |
| Duplicate breadcrumb (header + in-page) | S3 | Remove in-page one | Density | P3 | 0.5 |

### Risk Command Center (S4, S15)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Four equal neutral severity tiles; the one critical case is not emphasised | S4 | Critical tile gets danger outline only if > 0 | Hierarchy | P2 | 1 |
| Default order is recency, not urgency; resolved Critical shown solid red | S4 | Needs-action first; dim terminal statuses | Role-based | P1 | 2 |
| Only a status filter; severity tiles are not clickable | S4 | Tiles as filters; search by supplier/case | Power user | P2 | 2 |
| "Simulate Supplier Disruption" is the loudest button on an operations page (and looks faded in S4/S15) | S4, S15 | Make secondary; label "Simulate" | Hierarchy | P3 | 0.5 |
| Mobile table clipped | S15 | Card list <640px | Responsive | P1 | 3 |

### Case detail (S5)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| 8-step stepper above the fold pushes AI analysis and evidence down | S5 | Compact stepper; sticky action bar | Task clarity | P1 | 3 |
| Fact/Estimate tagging is the product's strength but small | S5 | Larger tags with legend; evidence expandable | Progressive disclosure | P3 | 1 |
| Risk gauge and "Confidence: MEDIUM" compete | S5 | Confidence beside score with tooltip | Hierarchy | P3 | 0.5 |
| Status timeline mixes uppercase "SYSTEM" actor lines | S5 | Sentence case, icons per actor | Consistency | P3 | 1 |

### Recommendations (S6)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Page is a single-case picker; options not visible until another click | S6 | Auto-open the top pending case; picker as side list | Task clarity | P1 | 2 |
| Case row does not show which option AI prefers | S6 | Show "Recommended: ..., lead time, cost" | Progressive disclosure | P2 | 1 |

### Approval Center (S7)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Right panel says "Select a case" while 1 case waits | S7 | Auto-select first; selection in URL | Task clarity | P1 | 1 |
| History: "Approved ... Execution: Failed" is plain text | S7 | Danger chip and "View error / Retry" link | Hierarchy | P1 | 1.5 |
| No bulk approve | S7 | Do not add; say "one decision per case" in the subtitle (governance) | Role-based | P3 | 0.25 |
| Ageing shown only as a pill | S7 | Keep pill; sort oldest first | Density | P3 | 0.5 |

### What-if (S8)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Long form: search, supplier select, 5 event tiles, slider; Run button below fold at 900px; search and select duplicate | S8 | Combobox merging both; sticky Run | Progressive disclosure | P2 | 3 |
| Empty state and sandbox badge are good | S8 | Keep; ensure results are announced (`aria-live`) | A11y | P3 | 0.5 |

### Supplier Lifecycle (S9 Pipeline; other tabs not visually verified, code-reviewed only)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Pipeline: 5th column cut at 1440; cards read-only | S9, `PipelineTab.tsx:46` | Snap scroll, visible counts | High-density | P3 | 1 |
| Documents / Scorecard / Offboarding: not visually verified, code-reviewed only. Offboarding has a raw `type="checkbox"` (`OffboardingTab.tsx:132`); Documents uses its own `overflow-x-auto` wrapper (`DocumentsTab.tsx:33`) | code | Shared `Checkbox`, shared Table | Consistency | P2 | 1.5 |
| KPI row has no click-through (e.g. "Docs expiring 4") | S9 | Link to Documents tab filtered | Task clarity | P2 | 1 |

### AI Usage & Billing (S10)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Alert banner + 4 capability cards + sub-tabs + range tabs + 5 KPIs stack four levels before the chart | S10 | Keep alert; move capability cards into Limits; chart first on Usage | Progressive disclosure | P2 | 3 |
| Two tab styles back to back | S10 | Second as segmented control | Consistency | P3 | 1 |
| "Approve and resume" has no confirmation of cost effect | S10 | Confirm dialog stating cap raise | Role-based | P2 | 1 |

### Integration Center (S11)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Large "1 of 1 healthy" donut for a single system wastes the top half | S11 | Single status line when <=3 systems | Density | P2 | 1.5 |
| Event tiles (Received 3 / Published 12 / Failed 1 / Needs correction 2) not clickable | S11 | Link to filtered Audit/event list | Task clarity | P2 | 2 |
| Auto-refresh every 30s is visual only | S11 | Keep manual Refresh, no live announce | A11y | P3 | 0.5 |

### Audit Center (S12)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Filter form ~190px tall; correlation field on its own row with its own Search | S12 | Single-row filters + Apply; chip when arriving via link | Density | P2 | 2 |
| No CSV export | S12 | Export current filter (backend permitting) | Power user | P2 | 2 |
| Native dd/mm/yyyy date inputs, ISO dates in rows | S12 | Presets (24h, 7d, 30d) | Consistency | P3 | 1 |
| Actor shown as "USR-2" | S12 | Resolve to display name | Task clarity | P2 | 1 |

### Settings (S13)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Slider + number input per threshold; Save/Reset not visible in view | S13 | Sticky save bar with dirty state and unsaved-changes guard | Consistency | P2 | 2 |
| Exposure full scale "500000" with no separators or currency | S13 | Format with tenant currency | Consistency | P3 | 0.5 |
| Live preview has band labels (not colour-only) | S13 | Keep | A11y | P3 | 0 |

### Profile (S14)
| Issue | Evidence | Rec | Principle | Pri | h |
|---|---|---|---|---|---|
| Narrow centred layout unlike other pages; Appearance below the fold while theme toggle is also in header | S14 | Align to common page width | Consistency | P3 | 1 |

### Mobile (S15)
Covered under Risk Command Center. Also: hamburger + `Sheet` nav exists (`AppShell.tsx`); verify touch targets >=44px on chips and pagination (not measurable from the screenshot).

## 3. Component-level fixes (`frontend/src/components/ui/`)

| File | Change |
|---|---|
| `Table.tsx` | Sortable `TH` (`aria-sort`, button), `sticky` option, scroll wrapper `tabIndex=0` + `role="region"` + label; clickable `TR` variant that renders a real link in the first cell; density prop |
| `KpiTile.tsx` | Single KPI component (absorb `features/overview/KpiCard.tsx`, `patterns/StatCard.tsx`); optional `href`; neutral tile, semantic tone only; hide delta under min base |
| `EmptyState.tsx` / `ErrorState.tsx` | Standard retry slot on `ErrorState`; compact inline variant for table bodies |
| `Spinner.tsx` | Add `SkeletonRows` for tables |
| `Badge.tsx` / `StatusBadge.tsx` / `SeverityBadge.tsx` | `muted` variant for terminal statuses; one status-to-tone mapping; keep icon+text |
| `Tabs.tsx` | `segmented` variant for range switchers |
| `Dialog.tsx` / `Sheet.tsx` | Standard sticky footer; Sheet as case quick view |
| New in `ui` (no new library) | `PageHeader`, `FilterBar`, `Pagination` (move from `features/risk/inbox/Pagination.tsx`) |
| `Field.tsx` | Add `Checkbox`; replace raw checkboxes (`ProfilePage.tsx:117`, `OffboardingTab.tsx:132`) |

## 4. Not verified

- Dark mode (tool could not switch; `.dark` block at `index.css:59`; R-20 edits ~80 lines of `index.css`, so re-check dark contrast after merge).
- Login (no capture), Lifecycle Documents / Scorecard / Offboarding tabs, Settings Recovery policy and Users & roles tabs, AI Usage Credits & Billing and Limits tabs, case detail below the fold, Recommendations options view, decision dialog.
- Real-backend mode, API error and loading states, 403 role-hidden nav items, session expiry.
- Pixel-level contrast and touch-target size (images downscaled); keyboard flow and screen reader output (R-20 adds `a11y.test.tsx` and `contrast.test.ts`).
- Sidebar expanded state: screenshots show the leftover collapsed state, so the expanded layout was not captured.
- Behaviour with hundreds of cases/suppliers; Suppliers pagination.

## 5. Prioritised backlog (about 30 h, December release)

Assumes R-20 merges first (palette, nav tones, focus, RouteAnnouncer, axe); its hours are not counted.

| # | Item | h | When |
|---|---|---|---|
| 1 | Auto-select first case in Approval Center and Recommendations; selection in URL | 3 | Dec 2026 |
| 2 | Execution-failed chip and "view error" in Approval history; dim terminal severities in Risk list | 3 | Dec 2026 |
| 3 | Mobile case list as cards (<640px) | 3 | Dec 2026 |
| 4 | Real links in table rows (Suppliers/Risk) + `Table.tsx` scroll region a11y | 2 | Dec 2026 |
| 5 | Overview: reorder KPIs, links, suppress low-base deltas, smooth demo seed | 4 | Dec 2026 |
| 6 | Approvals/critical count badges on nav; sidebar collapse stored per user + rail-mode a11y check | 2.5 | Dec 2026 |
| 7 | Case detail: compact stepper + sticky action bar | 3 | Dec 2026 |
| 8 | Risk default sort by needs-action; clickable severity tiles as filters | 3 | Dec 2026 |
| 9 | Login demo hint behind env flag | 1 | Dec 2026 |
| 10 | Error/retry standard + MSW 500 tests on 3 main pages | 3 | Dec 2026 |
| 11 | Integration Center compact single-system view | 1.5 | Dec 2026 (if time) |
| **Sum** | | **~29** | |
| 12 | Sortable headers + column chooser + density toggle | 6 | 2027 |
| 13 | `PageHeader`/`KpiTile` consolidation, `Checkbox`, `Tabs` segmented | 8 | 2027 |
| 14 | Saved views, keyboard shortcuts, Ctrl+K palette | 10 | 2027 |
| 15 | Audit CSV export, date presets, actor names, sticky Settings save bar | 7 | 2027 |
| 16 | What-if combobox + sticky run | 3 | 2027 |
| 17 | Supplier detail: open POs at risk panel | 4 | 2027 |
| 18 | Bulk actions on lists (excluding approvals, which stay one-by-one) | 8 | 2027 |
