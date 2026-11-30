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
