# R-25 screen evidence

Tree measured: a local-only merge of origin R-34 `f0459f5`, R-24 `6cb78d1` and R-25 `057e751` (only conflict: PROGRESS.md). That merge is not pushed, and it does not include the fixes on `--measured`.
Mock build (MSW), installed Microsoft Edge (headless), 28 Dec 2026.

| Route | runs | horizontal overflow | console / HTTP errors | blank or crashed | axe violations | result |
|---|---|---|---|---|---|---|
| supplier-360 | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |

The one axe finding is the shared header's user menu button (R-34 app shell), not this page.

## Browser checks

| Acceptance | Result |
|---|---|
| Page opens from the supplier list | pass: Enter on the first row link opened SUP-1008 |
| Sections without data state it | seen: quality pass "Not available", audit trail "No ... events recorded" |
| Unknown supplier id | pass in the UI: "Supplier not found" |
| Foreign supplier id returns the same 404 | see the API check below |
| Keyboard reachable | pass: Tab reaches the contact link, both case links, Lifecycle link and Audit link |
| Baseline screenshots and a diff run | met, locally on Windows (30 Dec): baseline in `frontend/visual/baseline/win32/`, `npm run test:visual` passed. CI does not run it. `screens/` are separate reference pictures |

## Tests and API check

- Vitest, the 9 test files that touch the supplier pages: 97 tests passed (on the merged tree).
- Real backend on SQLite, `GET /api/v1/suppliers/SUP-1001`: own tenant 200, another tenant 404, unknown id `SUP-999999` 404, with the same `NOT_FOUND` body.

## Real backend, merged tree (SQLite, seeded TEN-ACME, admin)

| Route | runs | horizontal overflow | console / HTTP errors | blank or crashed | axe violations | result |
|---|---|---|---|---|---|---|
| supplier-360 | 10 | 0 | 0 | 0 | label-content-name-mismatch (user menu) x8 | pass, axe open |

First supplier in the list (60 seeded). The page states what is missing: insufficient evidence for a risk score, quality pass not available, no disruptions, no linked risk case. Picture: `screens/real-supplier-360-1440-light.jpg`.
