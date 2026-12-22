# R-34 page pieces: build brief

Temporary, like the rest of this folder (it is deleted before R-34 is done). Read `docs/DESIGN_DIRECTION.md` v4 (v4.1 to v4.7) first; it wins over anything here. Look at the pictures in this folder: `overview-*.png` and `kit-*.png` for the style, `case-light.png` and `recommendations-light.png` as targets for those two pages. The finished Overview (`src/pages/ExecutiveOverview.tsx`, `src/features/overview/`) shows how the parts are used in real code.

This is polish of working screens, not a redesign. Every button, link, filter, field, column, message and role rule that exists today still exists afterwards.

## 1. Rules for both pieces

**Stay in your folders** (listed per piece). Do not edit `src/components/ui`, `src/components/patterns`, `src/layout`, `src/lib`, `src/mocks`, `src/index.css`, `tailwind.config.js` or `package.json`: both pieces and the Overview share them. If a page cannot be built without a change there, finish the rest and report the change you need in one line.

**Keep:** routes, roles, API calls, query keys, URL parameters, polling, `data-testid`, `data-tour`, `data-status`, accessible names, reasons shown on disabled buttons. Tests may change only where they check looks (class names, old wording of a purely visual label); say which ones in the report.

**Use the shared parts, never a local copy:**

| Need | Component |
|---|---|
| Title, one line of description, live status, actions | `ui/PageHeader` (`title`, `description`, `meta`, `actions`) |
| Row of numbers, also as a filter | `patterns/StatStrip` (`items`: `label`, `value`, `hint`, `icon`, `tone`, `to` or `onClick` + `pressed`; `loading={n}` while loading) |
| How far a case is | `patterns/StageRail` (`variant="mini"` in tables and lists, `"full"` on the case page, `times`) |
| Horizontal bars with names | `patterns/BarList` (`tone` only when the colour means something) |
| Chart in a card | `patterns/ChartCard`, colours from `lib/chartTheme` |
| View or range switch in a card | `ui/Segmented` |
| Page tabs, with counts | `ui/Tabs`, `TabsTrigger count={n}` |
| Pages of a table | `ui/Pagination`, in the footer of the table card |
| Label, control, hint, error | `ui/Field` |
| Notes, empty, error | `ui/Alert`, `ui/EmptyState`, `ui/ErrorState` |

**Every page has five states:** loading (skeleton with the same shape as the content, `aria-busy`), empty (says what to do next), filtered to nothing (offers "Clear filters"), error (with retry), and success feedback (toast that repeats the verb of the button).

**Test with real shapes of data,** not only the sample data: one row, no rows, many rows, a 60-character supplier name, an amount in crores, a missing value, and (live demo) every case created on the same day.

**Layout:** cards in one row end at the same height and are filled; no empty column, no orphan card, no box inside a box inside a box. Titles wrap to two lines before they are cut. Status and amount columns are only as wide as their content. Dates are "2 Dec 2026", never `2026-12-02`. No middle dots between facts, no "1 / 1", no "1 days", no raw enum names.

**Tables:** filter row on top of the card, header row 40 px, rows 52 to 58 px with at most two lines (name, muted detail), numbers right-aligned, pagination in the card footer. On phones the secondary columns become the second line; the table never makes the page scroll sideways.

**Motion** only as an answer to an action (v4.4), and none with reduced motion.

**Check with your eyes and with the script.** Build once with `VITE_API_MOCK=true VITE_DEMO_HINT=true npx vite build --outDir <temp dir>`, then run the screenshot script named in your brief at 1440x900, 1280x720, 768x1024 and 375x812, light, plus 1440x900 dark. `over` must be 0, and `OUT=` (content past its card) and `FLATCHART=` must be empty. Look at every picture and fix what looks unbalanced before you report.

**Tests:** run the test files of the page you just finished, not the whole suite. At the end: typecheck, lint, build and the full Vitest run once, with `--maxWorkers=2` (another session works on this computer at the same time).

**Git:** one commit per page with the trailers `Task: R-34`, `Status: in-progress`, `Member: roop`; push after each page, so nothing is lost. Never force-push, no PR.

## 2. Piece `--risk`

Folders: `src/features/risk`, `src/features/approvals`, `src/features/recommendations`, `src/features/whatif`, and `src/pages/` `RiskCommandCenter`, `RiskCaseDetail`, `AiRecommendations`, `ApprovalCenter`, `WhatIfSimulator`.

### Risk Command Center (`/risk`)
Today: count written as "1 / 1 case", severity tiles separate from the filter, 64 px rows, status as a chip.
- Severity counts become a `StatStrip` that filters (`onClick`, `pressed`), with "All open" first. It replaces the separate severity summary, and stays in step with the severity filter and the URL.
- One card: search and filters, table, pagination. Row: title over case number and supplier, severity chip, mini stage rail, purchase orders, exposure, age. The newest changes are easy to spot without colour noise.
- "Simulate disruption" stays where the tour expects it (`data-tour="simulate-disruption"`). Its dialog uses `Field`, explains in one sentence what will happen, and shows progress until the new case opens.

### Case detail (`/risk/:id`), target `case-light.png`
Today: 3,200 px long, right column half empty, 8-step stepper with raw state names, tinted boxes inside boxes, a muddy "flags" box, a sticky bar that covers content; on phones the exposure is cut off and the impact tree is squeezed.
- Header: title, severity, supplier, one line of facts (case number, created, updated), then `StageRail variant="full"` with times.
- Two columns from 1024 px: left the story (what happened, AI analysis with evidence, impact chain, affected purchase orders), right the decision (exposure, risk score, recommendation, approvals and executions, history). Both columns end at about the same height; move a card if they do not.
- Impact chain (`data-tour="impact-chain"`) is readable at 375 px: levels below each other with an indent line instead of columns.
- Action bar: the page keeps enough bottom padding that the last card is never covered, also on phones.
- AI analysis (`data-tour="ai-analysis"`): fact, inference and missing data keep their labels. Missing information is a plain list with "why it matters", not a warning box.
- Money assertions in `ImpactChain.test.tsx` and `RiskCaseDetail.test.tsx` match parts of a text now. Make them exact again.

### Recommendations (`/recommendations`), target `recommendations-light.png`
Today: 3,070 px long, half of the width empty, options that cannot be used are faded (fails contrast), "#2 #2", two bar charts that repeat the table, "1 days".
- Options side by side from 1280 px; the recommended one is marked by a blue border and the word "Recommended", not by a gradient.
- An option that cannot be approved keeps full contrast and says why in one sentence with an icon.
- One comparison table (cost, delivery, risk, confidence) with the best value of each row in bold. The charts go only if every number they show is in the table; otherwise keep one of them as a `BarList`.
- The case switcher is a normal select in the page header.

### Approval Center (`/approvals`)
Today: gap in the number row, muddy warning, large disabled buttons that shout.
- `StatStrip` without an empty cell. "Longest wait" keeps counting from `updated_at`.
- Pending list left, decision right from 1280 px; on phones the list first, then the panel below it, scrolled into view when a case is picked. `/approvals?case=<id>` opens that case.
- Decision form: approve is the one solid button, request changes is secondary, reject is `danger-outline`. A disabled button has its reason next to it as text.
- **Styling only.** Who may approve, which options can be approved, the confirm dialog, the comment rules and the calls stay exactly as they are; this diff gets an extra security review.

### What-if (`/what-if`)
Today: tiles spill over the results at 1440 px, form and results compete.
- Form left (fixed 360 px), results right; below 1280 px stacked. Results start with one sentence that answers the question ("Line 2 stops on 14 Dec unless ..."), then a `StatStrip`, then the coverage chart, then the table.
- Before the first run the results side explains what will appear, with one example.

## 3. Piece `--suppliers-admin`

Folders: `src/features/suppliers`, `src/features/lifecycle`, `src/features/admin`, `src/features/reconciliation`, `src/features/profile`, `src/features/erp`, and `src/pages/` `SupplierIntelligence`, `SupplierDetail`, `IntegrationCenter`, `AuditCenter`, `TenantSettings`, `Login`, `NotFound`, `PagePlaceholder`.

### Suppliers (`/suppliers`)
Today: three-line risk cell (97 px rows), globe emoji plus country code, table cut off on phones.
- Risk level counts as a filtering `StatStrip`. One card with filters, table, pagination.
- Row: name over category, country as a word, risk score with a thin bar and its level as text, open cases, trend. Two lines at most.

### Supplier detail (`/suppliers/:id`)
Today: risk score shown twice, "Not available" in number size, columns of different height.
- One risk panel: score, level, the factors as a `BarList`, when it was calculated. A missing value is a normal sentence that says why.
- Profile facts as a definition list, disruption history with mini stage rails, linked cases.

### Supplier Lifecycle (`/lifecycle`)
Today: number tiles in rows of 3 + 2, board cut off without a hint that it scrolls.
- `StatStrip` with all numbers in one row. The board fits at 1440 px; below that it scrolls inside its card with an edge shadow and keyboard focus.
- Lifecycle and Scorecard pass skeletons as values today: use `loading={n}`.

### Integration Center (`/integrations`)
Today: two very large health bars, cards of different height.
- One overall state in words ("All 6 connections are healthy"), then the connections as a compact list: name, state, last sync, events today, one action. Health bars become a 6 px line.

### Audit Center (`/audit`)
Today: heavy pills with raw action names.
- Action as a readable sentence ("Risk case moved to Pending approval"), actor, time, link to the object. The raw name stays available in the opened row, in mono. Trace view as a clean vertical timeline.

### Reconciliation (`/reconciliation`)
Today: table without a card, IDs and dates wrap.
- Result of the last run as a `StatStrip`, table in a card with filters, both values side by side with the difference in bold.

### AI Usage and Billing (`/admin/ai-usage`)
Today: two stacked tab rows, coloured oversized legends, axes without units, a stale `gridFill` comment in `UsageTab.tsx`.
- One tab row; the time range is a `Segmented` on the right. Legends are 13 px in text colour with a small square. Axes name their unit (tokens, ₹).
- Usage and Billing pass skeletons as values today: use `loading={n}`.

### Settings (`/settings`)
Today: tabs run out of the page on phones.
- Forms at most 720 px wide, label above control, save bar only when something changed. Tabs scroll sideways inside their row.

### Profile (`/profile`), 404
- Profile: identity on top, then the facts, then preferences; no empty right half. 404: what happened, link to the Overview and "Go back".

### Login (`/login`)
Roop called the old login "very basic". Left panel is the `hero-surface` with the full logo on its white chip, the headline, the three points and a quiet drawing of the stage rail; right side a calm form (`Field`, 44 px controls, show password, "Remember me", "Forgot password?"). Demo users show their role in words ("Admin", "Procurement manager", "Viewer"). On phones the panel shrinks to logo and headline. Errors stay where they are announced today.

## 4. Report (under 25 lines)
Branch and last commit; per page one line with what changed; test, typecheck, lint and build results; the script's `over`, `OUT`, `FLATCHART` values; tests you changed and why; changes you need in shared files; anything you are unsure about.
