# SupplyGuard AI - Design direction (v3, R-14)

Goal: a premium, colorful AI SaaS look. v1 (rich, violet, tinted icon tiles) was liked; v2 (flat slate minimal) was rejected as "too basic". v3 keeps the v1 DNA and cleans up the structure. No new UI library: Radix + CVA + Tailwind (shadcn style) + Recharts.

## Tokens (`frontend/src/index.css`, `frontend/tailwind.config.js`; light + `.dark`)
- **Primary:** violet/indigo `--primary` (252 83% 57%), second brand stop `--brand-2` (fuchsia), warm accent `--warm` (orange) and `--brand-3` (pink). Utilities: `bg-brand-gradient`, `bg-warm-gradient`, `shadow-glow`, `text-warm`.
- **Neutrals:** violet-tinted (hue 250-255) background, borders and muted text; cards are white (dark: deep indigo-slate).
- **Sidebar:** light in light mode: very light lavender gradient `bg-sidebar-gradient` (`#FAF9FF` -> `#F5F3FF`), subtle right border `sidebar-border`, slate-700 text `sidebar-fg`, slate-500 group labels `sidebar-muted`. In dark mode it matches the app's dark surface. Tokens `--sidebar-from` / `--sidebar-to`.
- **Semantic:** success / warning / danger / info / `sev-*` unchanged in meaning, re-tuned per theme.
- **Radius and shadow:** `--radius` 0.875rem (cards `rounded-xl` / `rounded-2xl`), `shadow-soft` for rest, `shadow-lift` for hover and popovers, violet-tinted shadow colour.
- **Fonts (Google Fonts):** Plus Jakarta Sans for UI, JetBrains Mono for numbers. Use the `.num` class (mono + tabular) on KPI values, counts and money.

## Shell
- **Sidebar:** one static nav, every group always visible, only the active highlight moves. Groups: Overview; Supplier Safeguard (Suppliers, Risk Command Center, Recommendations, Approvals, What-if); Governance (Supplier Lifecycle, Integration Center, Audit Center, AI Usage & Billing [ADMIN], Settings [ADMIN]). Each item has a tinted icon tile (colour per item, `layout/nav.ts` `tone`; pastel on light, translucent on dark). Active item: soft violet tinted background with violet text, no strip, no glow. Under the logo: "Supply chain intelligence" tagline (hidden when collapsed). Collapsed: only the coloured tiles, centred, with a tooltip and an accessible name; the choice is stored in `localStorage` (`sg.sidebar.collapsed`).
- **No Agents hub in the UI.** `/agents` and `/agents/*` redirect to the flat page and keep the query string (`routes/legacyTarget.ts`).
- **Header:** breadcrumbs, theme toggle, user menu (avatar + name, no chevron: Profile, Settings if ADMIN, theme, Logout). No search box, no Ctrl+K palette, no "synthetic data" chip.
- **Profile** (`/profile`): name, email, phone, job title, notification preferences, theme. Saves via `PATCH /me` (MSW only; the real endpoint is pending).

## Visual language (unchanged from v1, still the rules for new screens)
- **Page header (every screen):** eyebrow (small uppercase, `text-primary`), `text-3xl` title, one-line description, actions right (`PageHeader`).
- **Cards:** `rounded-xl/2xl`, soft border, `shadow-soft`; hero cards may use a gradient glow blob (see `PagePlaceholder`).
- **Color as meaning:** severity hues (low=emerald, medium=amber, high=orange, critical=rose) as soft tinted chips plus an icon; never colour alone.
- **KPI tiles:** icon in a tinted rounded square, big mono number, delta chip, sparkline.
- **Charts:** gradient area fills, rounded bars, soft grid, tooltip card, CSS-variable colours.
- **Tables:** sticky header, uppercase small headers, roomy rows, hover tint.
- **Empty / loading:** skeletons matching the layout; empty states with a tinted icon.
- **Motion:** 150-250 ms ease-out, respect `prefers-reduced-motion`.
- **AI content:** violet accent (sparkles, "AI" chip); facts / estimates / assumptions / missing data labelled (AC-03).

## UX rules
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
