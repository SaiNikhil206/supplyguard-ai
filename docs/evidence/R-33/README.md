# R-33 screen evidence

## V2 sidebar switched on (close-out)

Tree: `roop/R-34-visual-excellence--closeout` (collaboration with R-24 merged; R-25 not in it). Mock build unless a line says real backend, admin user, installed Microsoft Edge (headless), 28 Dec 2026. Script-driven checks; no screen reader, no manual pointer testing.

| Check | Result |
|---|---|
| Toggle switches without reload, and back | pass |
| 1366, 1440, 1920, 2560, 375 | no page or sidebar sideways scroll (375 uses the menu sheet) |
| Filter "audit" finds the page | pass at 1366 and 1440 |
| Group collapses; pin and V2 choice survive reload | pass at 1366 and 1440 |
| Rail fly-outs by keyboard | pass: Enter opens and focuses the first link, Escape returns to the group button |

axe (WCAG 2.0 to 2.2 A and AA tags) with V2 on, expanded and collapsed, on the Overview: no violations, including the account card.

Mock badge counts were seen as dots on the rail; their numbers were not checked.
