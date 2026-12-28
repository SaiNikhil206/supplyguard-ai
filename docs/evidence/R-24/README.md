# R-24 screen evidence

Tree measured: a local-only merge of origin R-34 `f0459f5`, R-24 `6cb78d1` and R-25 `057e751` (only conflict: PROGRESS.md). That merge is not pushed, and it does not include the fixes on `--measured`.
Mock build (MSW), installed Microsoft Edge (headless), 28 Dec 2026.

| Route | runs | horizontal overflow | console / HTTP errors | blank or crashed | axe violations | result |
|---|---|---|---|---|---|---|
| my-work | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |

The one axe finding is the shared header's user menu button (R-34 app shell), not this page.

## Browser checks

| Acceptance | Result |
|---|---|
| A viewer sees no approval items | pass on mocks: viewer 0, manager and admin see the approval item. Backend: `test_non_deciders_get_no_approval_items_or_counts` (VIEWER and OPS_MANAGER) |
| Saved view: save, survive reload, apply, delete | pass on Suppliers (filter "On hold"); Risk and Lifecycle not tried in the browser |
| Expiring document at 30 days, not 31 | see the test results below |
| Empty states on each list page with an empty tenant | partly: see the real-backend section below |
| Vitest + axe, screenshots | tests below; `screens/` |

## Wording found on the page (not fixed here)

- Item titles show ISO dates ("expired on 2026-10-23") next to a readable date on the next line.
- Facts in a row are joined with middle dots, which the v4 page rules avoid.

## Tests

- `apps/portal/tests/test_work_items.py`: 15 passed on SQLite (no PostgreSQL on this machine), including `test_document_window_is_30_days_inclusive`.
- Vitest `features/mywork`, `features/savedViews`, `test/emptyStates`: 3 files, 33 tests passed (on the merged tree).

## Real backend, merged tree (SQLite, seeded TEN-ACME, admin)

| Route | runs | horizontal overflow | console / HTTP errors | blank or crashed | axe violations | result |
|---|---|---|---|---|---|---|
| my-work | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| risk | 10 | 0 | 0 | 0 | label-content-name-mismatch (severity filter) x2; label-content-name-mismatch (user menu) x8 | pass, axe open |
| recommendations | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| approvals | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |
| reconciliation | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |

Empty on this seed, with the R-24 next action shown: Risk Command Center ("View suppliers"), Approvals queue ("Open risk cases"), Recommendations ("Open Risk Command Center"), Reconciliation ("Run a check"), AI usage ("Choose dates"), invoices ("View usage"), stage approvals ("Open the pipeline"). Decision history is empty with no action.
Not empty, so their empty state was not seen: Suppliers (60), Lifecycle pipeline and documents, Audit, My work (4 items). No empty tenant was used, and filtered-to-nothing states were not tried.
My work shows ISO dates in item titles against the real backend too.
