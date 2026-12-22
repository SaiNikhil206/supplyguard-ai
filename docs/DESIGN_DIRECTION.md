# SupplyGuard AI - Design direction (v4, R-34)

**v4 is current.** The sections from "v3 (R-14)" down are history, kept for context. Where they differ, v4 wins. What stays from before: EasyStepIn blue `#0F52BA`, lime `#ACDC04` on navy only, the logo rules (v3.2), Outfit, a light sidebar with no vertical active strip, and "colour only for meaning" (v3.1).

## v4.1 The idea
One calm canvas, one strong moment.

- **Canvas:** cool off-white page, white cards with a hairline border, one blue. Hierarchy comes from size, weight and position, not from boxes and lines.
- **Strong moment:** the navy `hero-surface`. At most one per page (Overview exposure panel, login panel).
- **Our own motif:** the **stage rail** (detect, analyze, decide, execute, recover). It appears wherever a risk case appears, so a reader always sees how far a case is from recovery.
- **Taking away is part of the design:** no eyebrow labels, no ALL-CAPS labels, no divider under every card title, no icon tile on every number, no chip where plain text is enough.

## v4.2 Tokens (`frontend/src/index.css`)
HSL triples, used as `hsl(var(--x) / <alpha>)`. All text pairs are at least 4.5:1 in both themes and input borders at least 3:1. `*-fill` colours are for marks (dots, bars, solid buttons) and always sit next to a text label.

```css
:root {
  --background: 216 36% 97.3%; --card: 0 0% 100%; --popover: 0 0% 100%; --surface-2: 216 30% 95%; --surface-3: 216 26% 91.5%;
  --foreground: 218 50% 12%; --muted-text: 216 16% 37%;
  --border: 216 24% 89%; --border-strong: 216 18% 78%; --input: 216 16% 57%; --ring: 217 85% 39%;
  --primary: 217 85% 39%; --primary-hover: 217 88% 33%; --primary-active: 217 90% 28%; --primary-foreground: 0 0% 100%;
  --accent: 217 88% 95.5%; --accent-foreground: 217 82% 28%;
  --hero-from: 219 72% 13%; --hero-to: 217 78% 25%; --hero-glow: 214 88% 44%; --hero-foreground: 0 0% 100%; --hero-muted: 214 55% 83%;
  --lime: 73 96% 44%; --shadow: 218 47% 20%;
  --success: 150 80% 22%; --success-soft: 150 52% 93.5%; --success-line: 150 36% 76%; --success-fill: 156 70% 36%;
  --warning: 32 95% 27%; --warning-soft: 42 100% 92%; --warning-line: 40 78% 70%; --warning-fill: 38 94% 47%;
  --danger: 356 72% 41%; --danger-soft: 356 86% 96.3%; --danger-line: 356 66% 85%; --danger-fill: 354 74% 50%; --on-danger: 0 0% 100%; --on-warning: 32 95% 10%;
  --info: 203 92% 27%; --info-soft: 203 82% 94.5%; --info-line: 203 58% 80%; --info-fill: 203 84% 42%;
  --high: 20 92% 33%; --high-soft: 24 100% 94%; --high-line: 24 84% 80%; --high-fill: 23 92% 51%;
  --sidebar: 216 34% 95.6%; --sidebar-fg: 217 24% 30%; --sidebar-muted: 216 15% 40%; --sidebar-border: 216 24% 88.5%;
  --chart-1: 217 85% 39%; --chart-2: 180 75% 36%; --chart-3: 73 86% 33%; --chart-4: 254 49% 59%;
  color-scheme: light;
}
.dark {
  --background: 218 36% 6.8%; --card: 218 30% 10.4%; --popover: 218 28% 13%; --surface-2: 218 26% 14%; --surface-3: 218 24% 18%;
  --foreground: 214 36% 94%; --muted-text: 215 18% 71%;
  --border: 217 20% 19.5%; --border-strong: 217 18% 29%; --input: 217 14% 46%; --ring: 217 92% 70%;
  --primary: 217 92% 70%; --primary-hover: 217 95% 77%; --primary-active: 217 95% 82%; --primary-foreground: 218 60% 9%;
  --accent: 217 52% 19%; --accent-foreground: 217 92% 88%;
  --hero-from: 218 62% 13%; --hero-to: 217 64% 21%; --hero-glow: 214 80% 40%; --hero-muted: 214 50% 82%;
  --lime: 73 96% 50%; --shadow: 220 60% 2%;
  --success: 150 60% 58%; --success-soft: 152 48% 13%; --success-line: 152 36% 26%; --success-fill: 156 62% 46%;
  --warning: 40 92% 62%; --warning-soft: 36 60% 13%; --warning-line: 38 48% 28%; --warning-fill: 38 90% 54%;
  --danger: 356 92% 76%; --danger-soft: 356 48% 15.5%; --danger-line: 356 40% 32%; --danger-fill: 354 82% 62%; --on-danger: 356 60% 8%;
  --info: 203 88% 68%; --info-soft: 205 58% 15%; --info-line: 205 44% 30%; --info-fill: 203 80% 54%;
  --high: 25 95% 68%; --high-soft: 22 58% 14.5%; --high-line: 22 46% 30%; --high-fill: 23 92% 58%;
  --sidebar: 218 34% 8.4%; --sidebar-fg: 214 22% 82%; --sidebar-muted: 215 16% 66%; --sidebar-border: 217 20% 17%;
  --chart-1: 218 84% 63%; --chart-2: 177 59% 41%; --chart-3: 72 72% 39%; --chart-4: 258 62% 68%;
  color-scheme: dark;
}
```

- Each status hue (`success`, `warning`, `danger`, `info`, `high`) has four steps: the name itself (text and icons), `-soft` (background), `-line` (border), `-fill` (solid mark). Never build a tint with `bg-warning/10`; it looks muddy. Never use raw palette classes (`bg-amber-50`, `text-slate-500`) or hex values in components.
- `--on-danger` and `--on-warning` are the ink colours on the solid `-fill` colours.
- Severity maps to: CRITICAL `danger`, HIGH `high`, MEDIUM `warning`, LOW `success`. The old `--sev-*`, `--destructive`, `--secondary` names stay as aliases of these tokens.
- **Charts:** one series uses `primary`. Series colours are only for charts where the reader must tell series apart: light `#0F52BA #17A2A2 #7E9C0C #7A63C9`, dark `#4F8AF0 #2BA7A0 #8CA91C #9A7BE0`, in this order (tokens `--chart-1` to `--chart-4`). Status colours are never series colours. Legend and axis text is `foreground` or `muted`, never the series colour.
- **Trends tell the truth:** `exposure_trend` and `cases_trend` hold what was created on each day, not running totals. Draw one bar per day, title it "New ... per day" and name the period ("6 in 14 days"). Never derive "up 79% since <date>" from them. Show the shortest of 7, 14 or 30 days that contains every day with a value, and print the amount on the tallest bar when the chart has no scale. Each day has a faint full-height track (`hero-foreground` at 6% on navy, `surface-2` on cards) instead of grid lines, so a chart with one value still reads as a chart.

## v4.3 Type
Outfit for everything, self-hosted. JetBrains Mono only for machine strings (correlation IDs, field names, payloads). Case numbers, PO numbers and money are Outfit; `.num`, `table` and `dd` use tabular figures.

| Class | Size / line | Use |
|---|---|---|
| `text-xs` | 12 / 16 | smallest text allowed: chart ticks, badge text, nav group labels |
| `text-13` | 13 / 18 | labels, captions, table headers, hints, second lines |
| `text-sm` | 14 / 21 | default body, tables, buttons, inputs |
| `text-base` | 15 / 22 | card titles (600), page description |
| `text-lg` | 17 / 24 | dialog titles, section titles (600) |
| `text-xl`, `text-2xl` | 20 / 28, 24 / 30 | metrics, case title (600) |
| `text-3xl` | 28 / 34 | page title (600, `tracking-[-0.022em]`) |
| `text-5xl` | 44 / 46 | hero number only |

Negative letter-spacing only from 20 px up. Sentence case everywhere. Weights: 400 body, 500 labels and buttons, 600 titles and numbers.

## v4.4 Shape, depth, motion
- **Radius:** `sm` 6 (menu items, small marks), `md` 8 (buttons, inputs, tiles), `lg` 12 (cards, menus, alerts), `xl` 14, `2xl` 18 (dialogs, hero), `full` (badges, avatars).
- **Depth:** `shadow-soft` cards at rest (always with the border), `shadow-raised` active nav item, hero, hovered clickable card, `shadow-lift` menus, popovers, toasts, `shadow-dialog` dialogs and sheets, `shadow-button` solid buttons.
- **Motion:** 120 ms press, 180 ms hover and colour (Tailwind default), 240 ms indicators, menus, dialogs, 320 ms sheets; easing `cubic-bezier(.2,.8,.2,1)`. Motion answers an action: sliding tab and nav indicator, dialog and menu scale-in, accordion height, toast slide, button press `active:scale-[0.98]`, chevron nudge on row hover. On navigation the page fades in once (opacity only). Loading uses a shimmer skeleton. No staggered entrances, no hover lift on cards that are not clickable. `prefers-reduced-motion` turns all of it off.

## v4.5 Components (one of each)
| Component | File | Recipe |
|---|---|---|
| Card | `ui/Card` | `rounded-lg border bg-card shadow-soft`. Header `px-5 pt-4`, title `text-base font-semibold`, description `text-13 text-muted`, one text link or control on the right. No line under the header. Footer only for form actions or a summary: `border-t bg-surface-2/50 px-5 py-3`. |
| Stat strip | `patterns/StatStrip` | One card, metrics separated by hairlines (`grid gap-px bg-border`, cells `bg-card px-5 py-4`): label `text-13 text-muted` with a 16 px icon, value `text-2xl font-semibold`, hint on the same line. Replaces rows of floating KPI cards. Cells can be links or toggle filters (`aria-pressed`, selected = `bg-accent`). No empty cell at any width. |
| Stage rail | `patterns/StageRail` | `mini`: status label over five 4 px segments (tables, lists). `full`: five nodes with a line, label and time (case header); vertical on phones. Waiting = `warning-fill`, failed = `danger-fill`, recovered = `success-fill`, stopped = neutral. |
| Bar list | `patterns/BarList` | Name left, value right, 6 px bar below, optional second line. Replaces horizontal bar charts with cut-off axis labels. |
| Button | `ui/Button` | 36 px (44 px on touch), `rounded-md px-3.5 text-sm font-medium`. `primary` one per view, `secondary` white with `border-strong`, `ghost` for cancel and quiet actions, `danger-outline` for Reject, `danger` only inside a confirm dialog. Disabled = `bg-surface-3 text-muted`, no shadow. |
| Tabs | `ui/Tabs` | Page level: underline with a sliding 2 px indicator, count pill, scrolls sideways on phones. |
| Segmented control | `ui/Segmented` | View or range switch inside a card: `bg-surface-3/70 p-[3px]`, selected = white raised pill that slides. |
| Badge | `ui/Badge` | 24 px, `rounded-full border`, `-soft` / `-line` / text colour, icon plus label. In tables use at most one chip per row (severity); status is the stage rail. |
| Table | `ui/Table` | Header 40 px, `text-13 font-medium text-muted bg-surface-2/60`; rows 52 to 58 px, two lines max (name + muted detail), numbers right-aligned, hover `bg-surface-2/60`, edge shadow when it scrolls sideways. On phones hide secondary columns and show them as the second line. Filters sit in the card above the table, pagination in the card below it. |
| Pagination | `ui/Pagination` | "1 to 20 of 134", "Page 1 of 7", two 32 px arrow buttons. The only pagination. |
| Form field | `ui/Field` | Label `text-13 font-medium`, control 36 px (44 px on touch), `border-input`, hint or error below; error = icon + text + red border. Focus = blue border plus soft 3 px ring. |
| Alert | `ui/Alert` | `rounded-lg border-*-line bg-*-soft px-4 py-3`, icon, bold title, one sentence, action on the right. Never a tinted box inside a tinted box. |
| Dialog, sheet | `ui/Dialog`, `ui/Sheet` | `rounded-2xl shadow-dialog`, footer bar with actions on the right, scale-in from 97%. On phones a dialog becomes a bottom sheet. |
| Empty, error | `ui/EmptyState`, `ui/ErrorState` | Raised icon tile, one plain sentence that says what to do next, one action. |
| Page header | `ui/PageHeader` | Title, one-line description, live status and actions on the right. No eyebrow, no divider. |

## v4.6 Layout
- Content width 1600 px max; page padding 16 / 24 / 32 px; 20 px between cards; 12-column grid from 1024 px, two columns on tablets, one on phones.
- Cards in a row have equal height and their content fills it. No orphan card, no unintended gap over 24 px, no horizontal page scroll at 375, 768, 1366, 1440, 1920, 2560 px.
- Titles and names wrap to two lines before anything is cut off. Give the title the width: fixed columns (status, amount) are only as wide as their content.
- Lead with what needs attention, then the detail. One primary action per page.
- Breadcrumbs use the real name ("Pune Forge & Motors", "RC-000045"), never "Details", and pages do not repeat them. On phones they become a back link.

## v4.7 Words
Plain, short, sentence case. No raw enums (`PENDING_APPROVAL`), no `->`, no "1 / 1 case", no `.00` on whole rupees in lists (the exact value stays in the case and approval detail). A number that is missing says why ("Not provided by the supplier"), in normal text size, not in KPI type. Buttons keep their verb through the flow: "Approve change" gives the toast "Change approved".

---

# History

## v3 (R-14)
Goal: a premium, colorful AI SaaS look. v1 (rich, violet, tinted icon tiles) was liked; v2 (flat slate minimal) was rejected as "too basic". v3 keeps the v1 DNA and cleans up the structure. No new UI library: Radix + CVA + Tailwind (shadcn style) + Recharts.

### Tokens (`frontend/src/index.css`, `frontend/tailwind.config.js`; light + `.dark`)
- **Primary:** violet/indigo `--primary` (252 83% 57%), second brand stop `--brand-2` (fuchsia), warm accent `--warm` (orange) and `--brand-3` (pink). Utilities: `bg-brand-gradient`, `bg-warm-gradient`, `shadow-glow`, `text-warm`.
- **Neutrals:** violet-tinted (hue 250-255) background, borders and muted text; cards are white (dark: deep indigo-slate).
- **Sidebar:** light in light mode: very light lavender gradient `bg-sidebar-gradient` (`#FAF9FF` -> `#F5F3FF`), subtle right border `sidebar-border`, slate-700 text `sidebar-fg`, slate-500 group labels `sidebar-muted`. In dark mode it matches the app's dark surface. Tokens `--sidebar-from` / `--sidebar-to`.
- **Semantic:** success / warning / danger / info / `sev-*` unchanged in meaning, re-tuned per theme.
- **Radius and shadow:** `--radius` 0.875rem (cards `rounded-xl` / `rounded-2xl`), `shadow-soft` for rest, `shadow-lift` for hover and popovers, violet-tinted shadow colour.
- **Fonts (Google Fonts):** Plus Jakarta Sans for UI, JetBrains Mono for numbers. Use the `.num` class (mono + tabular) on KPI values, counts and money.

### Shell
- **Sidebar:** one static nav, every group always visible, only the active highlight moves. Groups: Overview; Supplier Safeguard (Suppliers, Risk Command Center, Recommendations, Approvals, What-if); Governance (Supplier Lifecycle, Integration Center, Audit Center, AI Usage & Billing [ADMIN], Settings [ADMIN]). Each item has a tinted icon tile (colour per item, `layout/nav.ts` `tone`; pastel on light, translucent on dark). Active item: soft violet tinted background with violet text, no strip, no glow. Under the logo: "Supply chain intelligence" tagline (hidden when collapsed). Collapsed: only the coloured tiles, centred, with a tooltip and an accessible name; the choice is stored in `localStorage` (`sg.sidebar.collapsed`).
- **No Agents hub in the UI.** `/agents` and `/agents/*` redirect to the flat page and keep the query string (`routes/legacyTarget.ts`).
- **Header:** breadcrumbs, theme toggle, user menu (avatar + name, no chevron: Profile, Settings if ADMIN, theme, Logout). No search box, no Ctrl+K palette, no "synthetic data" chip.
- **Profile** (`/profile`): name, email, phone, job title, notification preferences, theme. Saves via `PATCH /me` (MSW only; the real endpoint is pending).

### Visual language (unchanged from v1, still the rules for new screens)
- **Page header (every screen):** eyebrow (small uppercase, `text-primary`), `text-3xl` title, one-line description, actions right (`PageHeader`).
- **Cards:** `rounded-xl/2xl`, soft border, `shadow-soft`; hero cards may use a gradient glow blob (see `PagePlaceholder`).
- **Color as meaning:** severity hues (low=emerald, medium=amber, high=orange, critical=rose) as soft tinted chips plus an icon; never colour alone.
- **KPI tiles:** icon in a tinted rounded square, big mono number, delta chip, sparkline.
- **Charts:** gradient area fills, rounded bars, soft grid, tooltip card, CSS-variable colours.
- **Tables:** sticky header, uppercase small headers, roomy rows, hover tint.
- **Empty / loading:** skeletons matching the layout; empty states with a tinted icon.
- **Motion:** 150-250 ms ease-out, respect `prefers-reduced-motion`.
- **AI content:** violet accent (sparkles, "AI" chip); facts / estimates / assumptions / missing data labelled (AC-03).

### UX rules
- Every screen answers "what needs my attention?" first, then detail.
- One obvious primary action per screen; destructive / approval actions use a confirm Dialog.
- Toasts for every mutation result; inline errors with retry.
- Focus rings visible, tables keyboard navigable, responsive down to mobile (sidebar becomes a sheet).

## v3.1 calm (R-20)
Roop's feedback: too many colours distract. v3.1 keeps the v3 layout, spacing, light sidebar, tagline and rounded cards, and removes decorative colour. Flat grey (the rejected v2) is NOT the goal: neutrals are cool slate with one indigo accent.

**Chrome is neutral.** Sidebar nav icons are monochrome slate on a light-gray tile; the active item gets the accent tint (`bg-accent`) with accent text and icon. KPI/stat tile icons are slate on `surface-2`. Cards, tabs, page headers, eyebrows, avatars and sparklines use neutral or the single accent. One brand accent: `--primary` (indigo) for primary buttons, links, active nav, focus ring and selected tabs. The old warm/pink tokens (`--brand-3`, `--warm`) now alias the accent.

**When to use colour (rule).** Use a hue only if the reader must notice a concern or a state. If removing the colour loses no meaning, make it neutral. Never use colour to decorate or to tell categories apart (use labels, shades of one hue, or position). Colour is never the only signal: keep icon + text.

| Meaning | Colour | Where |
|---|---|---|
| Severity | CRITICAL red, HIGH orange, MEDIUM amber, LOW green | SeverityBadge, severity donut/bars, risk gauge, supplier risk levels |
| Status | success green, warning amber, danger red, info blue (sparingly) | Badge tones, StatusBadge outcomes, ERP connected/degraded/down, sync states, capability Active/Paused/Blocked, alerts |
| KPI delta | good green, bad red (as each tile defines, not by direction) | KpiTile/KpiCard/StatCard delta chip |
| Neutral status | gray chip | Closed, Draft, Rejected, Viewer, Fallback-less labels |
| Brand | indigo | primary action, active nav, links, focus, selected tab, "info-less" highlights |

**Charts.** Trends (exposure, tokens, cost) use the accent with a light area fill, optionally paired with neutral slate. Multi-series stacks (tokens by capability, supplier exposure, categories) use one indigo family in shades plus slate (`CATEGORY_COLORS`, `CAPABILITY_COLOR`). Only severity/status charts use semantic colours: severity donut and mix, risk levels, status pipeline (in-flight steps climb an indigo ramp; only outcomes use green/amber/red). No rainbow; legends always show labels.

**Contrast (WCAG AA).** Semantic chip text on tint: light `-700`/`-800` (amber `-800`) on `-50`/`/10`, dark `-300` on translucent `/10`; never `-500/-600` text on white. Accent `--primary` is about 8.5:1 on white and about 9:1 on the dark card.

## v3.2 EasyStepIn brand (R-29)
The product stays **SupplyGuard AI**, shown as **"SupplyGuard AI by EasyStepIn"**. The calm v3.1 rules (neutral chrome, colour only for meaning, severity colours unchanged) still apply; only the single brand accent and the font change. Values were measured on easystepin.com.

**Colours**
| Token | Light | Dark | Use |
|---|---|---|---|
| `--primary` / `--ring` | `#0F52BA` (217 85% 39%) | 217 92% 70% | primary button, links, active nav, focus ring |
| `--primary-hover` | 217 85% 33% | 217 92% 77% | primary button hover |
| `--accent` / `--accent-foreground` | 217 85% 96% / 217 80% 28% | 217 45% 21% / 217 90% 88% | active nav tint, selected rows |
| `--lime` | `#ACDC04` (73 96% 44%) | 73 96% 50% | tiny brand highlight only |

Lime is a sparing accent: a small bar or dot on dark or blue surfaces (login panel). It fails as text or as an icon on white (about 1.4:1), so never use it for text, borders or fills on light surfaces. Severity and status colours are unchanged. Charts use one blue family (`#0F52BA`, `#5b8ade`, `#8fb0e8`) plus slate. Contrast numbers are enforced by `src/test/contrast.test.ts`.

**Font:** Outfit (Google Fonts, 400-800) is the sans font; JetBrains Mono stays for numbers.

**Logo usage**
- Assets are in `frontend/public/brand/` (see its README): full logo, `esi` emblem, favicon, apple-touch-icon.
- Expanded sidebar: emblem + "SupplyGuard AI" + "by EasyStepIn". Collapsed: emblem only with `aria-label` "SupplyGuard AI by EasyStepIn". Login: full logo + name. Footer: "Built by EasyStepIn".
- Logo and emblem always sit on a white chip, so the dark figure and wordmark stay legible in dark mode and on the dark login panel.
- Give logo images meaningful `alt` ("EasyStepIn logo"); the emblem next to text is decorative (`alt=""`).

**Do not**
- Recolour, stretch, crop, rotate, add effects or shadows to the logo; do not put it on a coloured or busy background.
- Use lime as text on white, or as a second general accent; no rainbow charts.
- Invent a new product logo; the old shield mark is retired.
