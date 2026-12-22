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
| Severity as an icon in a list | `SeverityTile` from `@/features/overview/SeverityTile` |
| Card with title, one line, link on the right, own loading, empty and error state | `Widget`, `WidgetLink` from `@/features/overview/Widget` |

The last two live in the Overview folder. Import them, do not copy them. If one does not fit your case, build the card from `ui/Card` and mention it in the report.

**Every page has five states:** loading (skeleton with the same shape as the content, `aria-busy`), empty (says what to do next), filtered to nothing (offers "Clear filters"), error (with retry), and success feedback (toast that repeats the verb of the button).

**Test with real shapes of data,** not only the sample data: one row, no rows, many rows, a 60-character supplier name, an amount in crores, a missing value, and (live demo) every case created on the same day.

**What the real backend showed** (trial on 23 Dec with the seed data; the sample data hides all of it, so cover these with a test that uses the same shape of data):
- 48 of 60 suppliers have no risk score (`insufficient_evidence: true`, `score: null`). That state is the normal one, not an exception.
- The second company counts in USD. Never write ₹ yourself: use `Money`, or `compactMoney` from `@/lib/format` for short amounts in charts.
- Names are longer ("Meridian Electronics Pvt Ltd"). A new system has a handful of audit rows, no AI usage and no recommendations.
- `proposed_action` of a recommendation can be an empty object.
- Procurement manager and viewer see other things than the admin. Look at your pages with all three roles.

**Few rows, few values:** a list with one to three rows starts at the top of its card and one quiet line below says what will appear there; it never floats in the middle. Charts per day use `trendWindow` from `@/features/overview/format` (shortest of 7, 14 or 30 days that holds every value) and a faint track behind each day instead of grid lines, as in `src/features/overview/TrendCharts.tsx`. On a fresh system say "nothing yet" once per page, not in every card.

**Layout:** cards in one row end at the same height and are filled; no empty column, no orphan card, no box inside a box inside a box. Titles wrap to two lines before they are cut. Status and amount columns are only as wide as their content. Dates are "2 Dec 2026", never `2026-12-02`. No middle dots between facts, no "1 / 1", no "1 days", no raw enum names.

**Tables:** filter row on top of the card, header row 40 px, rows 52 to 58 px with at most two lines (name, muted detail), numbers right-aligned, pagination in the card footer. On phones the secondary columns become the second line; the table never makes the page scroll sideways.

**Motion** only as an answer to an action (v4.4), and none with reduced motion.

**Check with your eyes and with the script.** Build once with `VITE_API_MOCK=true VITE_DEMO_HINT=true npx vite build --outDir <temp dir>`, then run the screenshot script named in your brief at 1920x1080, 1440x900, 1280x720, 768x1024 and 375x812, light, plus 1440x900 dark, and once at 2560x1440: Roop checks on large screens and dislikes gaps there. `over` must be 0, and `OUT=` (content past its card) and `FLATCHART=` must be empty. Look at every picture and fix what looks unbalanced before you report.

**Tests:** run the test files of the page you just finished, not the whole suite. At the end: typecheck, lint, build and the full Vitest run once, with `--maxWorkers=2` (another session works on this computer at the same time).

**Git:** one commit per page with the trailers `Task: R-34`, `Status: in-progress`, `Member: roop`; push after each page, so nothing is lost. Never force-push, no PR.

## 2. Piece `--risk`

Folders: `src/features/risk`, `src/features/approvals`, `src/features/recommendations`, `src/features/whatif`, and `src/pages/` `RiskCommandCenter`, `RiskCaseDetail`, `AiRecommendations`, `ApprovalCenter`, `WhatIfSimulator`.

### Risk Command Center (`/risk`)
Today: the severity counts already filter (`StatStrip`, `?severity=`), but each has a large coloured tile; the status filter and the pagination float outside the table card; 64 px rows with one line of text; status as a second chip in every row.
- Severity counts: small icon in the severity colour beside the label, no tile. The selected one is clear at a glance, and "Clear" appears when a filter is on.
- One card: status filter on top, table, pagination in the footer. Row in two lines: supplier over case number and event type, severity chip, mini stage rail, purchase orders, exposure, age. Case numbers in Outfit, not mono.
- "Simulate disruption" stays where the tour expects it (`data-tour="simulate-disruption"`). Its dialog uses `Field`, explains in one sentence what will happen, and shows progress until the new case opens.

### Case detail (`/risk/:id`), target `case-light.png`
Today: 3,200 px long, right column half empty, 8-step stepper with raw state names, tinted boxes inside boxes, a muddy "flags" box, a sticky bar that covers content; on phones the exposure is cut off and the impact tree is squeezed.
- Header: title, severity, supplier, one line of facts (case number, created, updated), then `StageRail variant="full"` with times.
- Two columns from 1024 px: left the story (what happened, AI analysis with evidence, impact chain, affected purchase orders), right the decision (exposure, risk score, recommendation, approvals and executions, history). Both columns end at about the same height; move a card if they do not.
- While a case is still being analysed, the right column is three cards with one line each ("No activity yet", "No approvals yet", "No executions yet"). Show one card until there is something to tell.
- The button in the action bar says "Review and decide" only for PROCUREMENT_MANAGER; other roles read "View approval", as on the Overview.
- Impact chain (`data-tour="impact-chain"`) is readable at 375 px: levels below each other with an indent line instead of columns.
- Action bar: the page keeps enough bottom padding that the last card is never covered, also on phones.
- AI analysis (`data-tour="ai-analysis"`): fact, inference and missing data keep their labels. Missing information is a plain list with "why it matters", not a warning box.
- Money assertions in `ImpactChain.test.tsx` and `RiskCaseDetail.test.tsx` match parts of a text now. Make them exact again.

### Recommendations (`/recommendations`), target `recommendations-light.png`
Today: 3,060 px long, half of the width empty, options that cannot be used are faded (`opacity-60` in `OptionCard.tsx`, fails contrast), "#2 #2", two bar charts that repeat the table, "1 days".
- Options side by side from 1280 px; the recommended one is marked by a blue border and the word "Recommended", not by a gradient.
- An option that cannot be approved keeps full contrast and says why in one sentence with an icon.
- One comparison table (cost, delivery, risk, confidence) with the best value of each row in bold. The charts go only if every number they show is in the table; otherwise keep one of them as a `BarList`.
- The case switcher is a normal select in the page header.
- The page crashes when `proposed_action` is `{}` (`src/features/recommendations/format.ts:12`). Say "No action details" instead. The Approval Center then prints "PO" without a number: same rule there.

### Approval Center (`/approvals`)
Today: a dark grey box for the disabled comment, three grey disabled buttons, "PO PO-1001" (`DecisionForm.tsx`), a faded option that cannot be approved (`opacity-70`, fails contrast), and a large empty area below a short waiting list.
- "Longest wait" keeps counting from `updated_at`. The numbers "1 waiting, 2 decided" beside the title repeat the strip: keep one.
- When the reader may not decide, show the reason once as a calm note at the top of the form ("Only procurement managers can approve. You can read the options.") instead of a warning colour.
- Waiting list left, decision right from 1280 px; the decision history moves below the waiting list if that fills the empty area; on phones the list first, then the panel below it, scrolled into view when a case is picked. `/approvals?case=<id>` opens that case.
- Decision form: approve is the one solid button, request changes is secondary, reject is `danger-outline`. A disabled button has its reason next to it as text.
- **Styling only.** Who may approve, which options can be approved, the confirm dialog, the comment rules and the calls stay exactly as they are; this diff gets an extra security review.

### What-if (`/what-if`)
Today: five event tiles as 2 + 2 + 1, the empty results side shows a drawing plus an icon tile, and "Run simulation" is grey until a supplier is chosen without saying so.
- Form left (fixed 360 px), results right; below 1280 px stacked. Results start with one sentence that answers the question ("Line 2 stops on 14 Dec unless ..."), then a `StatStrip`, then the coverage chart, then the table.
- Before the first run the results side explains what will appear, with one example.

## 3. Piece `--suppliers-admin`

Folders: `src/features/suppliers`, `src/features/lifecycle`, `src/features/admin`, `src/features/reconciliation`, `src/features/profile`, `src/features/erp`, and `src/pages/` `SupplierIntelligence`, `SupplierDetail`, `IntegrationCenter`, `AuditCenter`, `TenantSettings`, `Login`, `NotFound`, `PagePlaceholder`.

### Suppliers (`/suppliers`)
Today: risk cell in three lines (97 px rows), globe emoji plus country code, status chip "Active" in every row, and on phones only the first two columns are visible.
- The coloured count chips become the same filtering `StatStrip` as on the risk page. One card with filters, table, pagination.
- Row: name over supplier number and category, country as a word, risk score with a thin bar and its level, "Single source" as muted text, open purchase orders, on-time rate. Status only when it is not "Active". Two lines at most. On phones each supplier is two or three lines, like the case cards.

### Supplier detail (`/suppliers/:id`)
Today: the score 82 as a large ring and again as a number below it, "Not available" in number size, a history card inside a card, columns of different height.
- One risk panel: score, level, the factors as a `BarList`, when it was calculated. A missing value is a normal sentence that says why.
- Without a score the panel falls apart today: at 375 px the grey note is 30 px wide with one word per line and content sticks out 80 px past the card; at 1440 px two thirds of the panel are empty and "Score history" is a heading without content. Make it one full-width note, the missing inputs as readable words ("defect rate", not `defect ppm`), the coverage as a bar, and no heading without content.
- Profile facts as a definition list, disruption history with mini stage rails, linked cases.

### Supplier Lifecycle (`/lifecycle`)
Today: the fifth column of the board is cut off at 1440 px without a hint that it scrolls, and short columns leave tall empty boxes.
- The board fits at 1440 px; below that it scrolls inside its card with an edge shadow and keyboard focus.
- With the seed data 51 suppliers are "Active": the page is 5,577 px tall at 1440 px, and the other columns are empty boxes of the same height. Show the first 8 cards of a column and a "Show all 51" button, and let each column be only as tall as its cards.
- Lifecycle and Scorecard pass skeletons as values today: use `loading={n}`.

### Integration Center (`/integrations`)
Today: a large ring and two very large green bars for "2 of 2", two cards of different layout, four separate event cards.
- One overall state in words ("Both connections are healthy"), then the connections as equal cards or a compact list: name, state, latency, last sync, last error. Events of the last 24 hours as a `StatStrip`.
- The backend reports exactly two connections (ERP and Boomi), and both can be down or not configured at the same time. The sentence must be true then as well.

### Audit Center (`/audit`)
Today: raw action and state names in heavy pills, times in mono like `2026-12-02 10:16:41 UTC`, 8 lines of filters on phones.
- Action as a readable sentence ("Risk case moved to Pending approval"), actor, time, link to the object. The raw name stays available in the opened row, in mono. Trace view as a clean vertical timeline.

### Reconciliation (`/reconciliation`)
Today: four separate number cards, filters and table without a card, PO and case numbers wrap in the middle, values as raw text (`po_id: PO-1003-R, supplier_id: ...`).
- Result of the last run as a `StatStrip`, table in a card with filters, expected and actual value under each other with readable field names, the difference in bold.

### AI Usage and Billing (`/admin/ai-usage`)
Today: tab row and time range stacked, legends below the charts with large dots, axes without units, cost bars far thicker than any other bar, a stale `gridFill` comment in `UsageTab.tsx`.
- The time range moves to the right end of the tab row (below it on phones). Legends sit at the top right of the card, 13 px in text colour with a small square. Cost per capability becomes a `BarList`. Axes name their unit (tokens, ₹).
- Usage and Billing pass skeletons as values today: use `loading={n}`.

### Settings (`/settings`)
Today: fine in structure; fields are wider than their content and the page ends with an empty half.
- Forms at most 720 px wide, label above control, save bar only when something changed. Tabs scroll sideways inside their row.

### Profile (`/profile`), 404
- Profile: identity on top, then the facts, then preferences; no empty right half. 404: what happened, link to the Overview and "Go back". It looks like the error page `src/pages/RouteError.tsx`.

### Login (`/login`)
Roop called the old login "very basic". Left panel is the `hero-surface` with the full logo on its white chip, the headline, the three points and a quiet drawing of the stage rail; right side a calm form (`Field`, 44 px controls, show password, "Remember me", "Forgot password?"). The demo hint and the footer lose their mono and middle dots; demo users show their role in words ("Admin", "Procurement manager", "Viewer"). On phones the panel shrinks to logo and headline. Errors stay where they are announced today.

## 4. Report (under 25 lines)
Branch and last commit; per page one line with what changed; test, typecheck, lint and build results; the script's `over`, `OUT`, `FLATCHART` values; tests you changed and why; changes you need in shared files; anything you are unsure about.
