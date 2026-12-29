# R-30 screen evidence

## Empty space and header/table consistency (close-out)

Tree: `roop/R-34-visual-excellence--closeout` (collaboration with R-24 merged; R-25 not in it). Mock build unless a line says real backend, admin user, installed Microsoft Edge (headless), 28 Dec 2026. Script-driven checks; no screen reader, no manual pointer testing.

Measured at 1366, 1440, 1920 and 2560 on 22 routes.

**24 px rule: not met.** No orphan card in any card grid. Cards with more than 24 px between their last content and their edge (px below normal padding, at 1440):

| Page | Card | Extra space | Why |
|---|---|---|---|
| Supplier detail (pre-R-25) | Disruption history | 115 | stretched to the height of Risk score |
| What-if | No simulation yet | 205 | empty state centred beside the form |
| AI Usage, Billing | Credits this period | 91 | ring centred, card as tall as Invoices |
| Profile | Personal details | 58 | equal to the right-hand column |

The same four appear at the other widths. The v4 page rules ask for cards in one row to end at the same height **and be filled**, so a stretched card with blank space fails:

- **Open, not fixed:** Supplier detail (Disruption history) and Profile (Personal details) are real misses.
- **For Roop to decide:** What-if and Billing centre their content in the space, which may be intended.

An earlier run also listed a card on Approvals; it was the comment box, which the script had not treated as content. Re-run at all four widths: no gap there.

**Header: consistent** on 21 of 22 routes: shared `PageHeader`, 28px/600 title, 15px description, 32 px left. Exceptions: the risk case page has its own case header (by design), Profile is a centred narrow column (80 px).

**Tables: mostly consistent**: header font 12 to 13px/500; header row 29 to 40 px; rows 37 to 112 px. Lists (Suppliers, Risk, Audit) are 56 to 58. Outside the 52 to 58 px rule: Documents 49, AI capability detail 37, Reconciliation 64 to 112, Limits 61 to 89, Decision history 81, Recommendations comparison 60. Only Documents and Capability detail have a sticky header. One left-aligned number column found in the Recommendations comparison.

## Follow-up fixes (`--r30`, 29 Dec 2026)

This section supersedes the Profile, sticky header, number column and risk case header findings above. Mock build, admin, headless Edge.

| Item | Result |
|---|---|
| Profile empty space | fixed: who you are moved into the Personal details card; no gap over 24 px at 1366, 1440, 1920, 2560 or 375 |
| Sticky table headers | fixed: on by default in `ui/Table`. Where a table scrolls inside its region (Suppliers, Audit, Documents, Risk in a short window, Reconciliation at 375) the header stayed at the top |
| Number columns | fixed: Recommendations comparison (lead time, extra cost) and Limits overrides are right-aligned |
| Risk case header | now the shared `PageHeader`; title, supplier, event type, times, severity, ID, exposure, orders and stage rail are all kept; 32 px left like other pages (centred at 2560) |
| axe, light and dark, 1440 and 375, on 12 routes | only the impact tree finding (intended pattern) |

Behaviour to know: a long table now scrolls inside a region of up to 70% of the window height.

Still open: Supplier detail (replaced by R-25, not checked here); What-if and Billing (design call for Roop); Profile keeps its centred narrow column; table row heights still vary (37 to 112 px).

