# R-34 measured screen pass (28 Dec 2026)

Tree: `roop/R-34-visual-excellence--measured` (R-34 plus commit 4b5d8b7). Admin user, installed Microsoft Edge (headless).
Script: `screen_matrix.py DIST OUT 375,1366,1440,1920,2560 --axe`. Widths 375, 1366, 1440, 1920, 2560, light and dark.
768 px was run separately (table below). Not measured: other roles, the collapsed and V2 sidebars, the tour, refresh/back/forward, empty-chart detection beyond Recharts surfaces.

## Mock build (MSW sample data), 230 runs

| Route | runs | horizontal overflow | console / HTTP errors | blank or crashed | axe violations | result |
|---|---|---|---|---|---|---|
| login | 10 | 0 | 0 | 0 | none | pass |
| overview | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| suppliers | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| supplier-360 | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| risk | 10 | 0 | 0 | 0 | label-content-name-mismatch (severity filter) x2; label-content-name-mismatch (user menu) x8 | pass, axe open |
| risk-case | 10 | 0 | 0 | 0 | label-content-name-mismatch (impact tree) x2; label-content-name-mismatch (user menu) x8 | pass, axe open |
| recommendations | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| approvals | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| what-if | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| lifecycle | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| documents | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| scorecard | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| offboarding | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| stage-approvals | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| integrations | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| audit | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| reconciliation | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| ai-usage | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| billing | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| limits | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| profile | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| settings | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| not-found | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |

## Real backend (SQLite, `load_seed --demo-users` and `seed_lifecycle`, no PostgreSQL on this machine), 220 runs

The seed has no disruption events, so there is no risk case page to open and most pages show their empty states.

| Route | runs | horizontal overflow | console / HTTP errors | blank or crashed | axe violations | result |
|---|---|---|---|---|---|---|
| login | 10 | 0 | 0 | 0 | none | pass |
| overview | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| suppliers | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| supplier-360 | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| risk | 10 | 0 | 0 | 0 | label-content-name-mismatch (severity filter) x2; label-content-name-mismatch (user menu) x8 | pass, axe open |
| recommendations | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| approvals | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| what-if | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| lifecycle | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| documents | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| scorecard | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| offboarding | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| stage-approvals | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| integrations | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| audit | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| reconciliation | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| ai-usage | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| billing | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| limits | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| profile | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| settings | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| not-found | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |

## Mock build at 768 px, 46 runs

| Route | runs | horizontal overflow | console / HTTP errors | blank or crashed | axe violations | result |
|---|---|---|---|---|---|---|
| login | 2 | 0 | 0 | 0 | none | pass |
| overview | 2 | 0 | 0 | 0 | none | pass |
| suppliers | 2 | 0 | 0 | 0 | none | pass |
| supplier-360 | 2 | 0 | 0 | 0 | none | pass |
| risk | 2 | 0 | 0 | 0 | label-content-name-mismatch (severity filter) x2 | pass, axe open |
| risk-case | 2 | 0 | 0 | 0 | label-content-name-mismatch (impact tree) x2 | pass, axe open |
| recommendations | 2 | 0 | 0 | 0 | none | pass |
| approvals | 2 | 0 | 0 | 0 | none | pass |
| what-if | 2 | 0 | 0 | 0 | none | pass |
| lifecycle | 2 | 0 | 0 | 0 | none | pass |
| documents | 2 | 0 | 0 | 0 | none | pass |
| scorecard | 2 | 0 | 0 | 0 | none | pass |
| offboarding | 2 | 0 | 0 | 0 | none | pass |
| stage-approvals | 2 | 0 | 0 | 0 | none | pass |
| integrations | 2 | 0 | 0 | 0 | none | pass |
| audit | 2 | 0 | 0 | 0 | none | pass |
| reconciliation | 2 | 0 | 0 | 0 | none | pass |
| ai-usage | 2 | 0 | 0 | 0 | none | pass |
| billing | 2 | 0 | 0 | 0 | none | pass |
| limits | 2 | 0 | 0 | 0 | none | pass |
| profile | 2 | 0 | 0 | 0 | none | pass |
| settings | 2 | 0 | 0 | 0 | none | pass |
| not-found | 2 | 0 | 0 | 0 | none | pass |

## Note on Supplier 360

This tree has the supplier detail page from before R-25. The `supplier-360` rows and pictures here are that page, not R-25 evidence.

## Open axe findings (rule `label-content-name-mismatch`, WCAG 2.5.3 Label in Name, Level A)

The "WCAG 2.2 AA kept" box stays open until these are decided.

- User menu button: accessible name "User menu" does not contain the visible name and company (1366 px and up). Eight tests query the exact name. `origin/collaboration` has the same `aria-label`.
- Risk severity filter at 375 px: name "Critical" does not contain the visible count. Existing tests query the exact name.
- Impact tree at 375 px: tree item named by its own row only, which is the intended tree pattern.

## Small-target report

The script also lists the case-number links on Risk (69x16). `RowLink` stretches them over the whole row, so the real target is the row.

## Fixed in this pass

- Overview "Exposure" link, pending-approval title link and "Review open risk cases": 24 px high.
- A capped table that only scrolls downwards (Lifecycle documents) is now reachable by keyboard.
- ERP pill no longer cuts "SupplyGuard ERP (built-in)".
- Contrast test now covers the hero card text and the chart series colours.

## Screenshots

`screens/`: mock build, 1440 light, 1440 dark and 375 light, scaled to 720 px wide.

## Tests on this branch

Full Vitest (`--maxWorkers=2`): 70 files, 738 tests passed. Typecheck, lint and `npm run build` passed. `python scripts/run_checks.py` was not run (only the frontend steps, one by one).

## Close-out (`--closeout`)

The two WCAG 2.5.3 findings above are fixed: the user menu button is named "name, company, role, user menu" and its initials are drawn by CSS; the severity filter is named by its own text (label and count). axe re-run on login, overview and risk at 375 and 1440, light and dark: neither finding appears. The impact tree finding (intended tree pattern) is unchanged; the other routes were not re-run after the last change to the badge.

Vitest 73 files / 782 tests passed before the badge change; the 10 shell, tour and auth files (105 tests) passed after it. Typecheck, lint and build pass.

