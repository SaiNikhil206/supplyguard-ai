# Propagation sheet: BRD V2 changes every dependent doc must reflect (advisor, 2026-12-04)

Sources: `ENHANCEMENT_BRD_V2.md`, `BRD_V1_V2_CHANGELOG.md`, `_research/08_review_decisions.md`, `_research/06_v1_verification.md`.

## Priority alignment (advisor decision, to be confirmed at the 10 Dec freeze)
- FR-07 (outcome metrics, N-18) and FR-10 ("My work" inbox, R-24) are both **Should, cut candidate**. They are decided at the 10 Dec scope freeze. This matches the DELIVERY_FEASIBILITY ranked cuts.
- R-23 (FR-03) and N-17 (FR-04) stay **Must in reduced form**.

## Key verified facts
- ERP execution is **STUBBED** at baseline. Evidence:
  - `StubExecutionTrigger` at `backend/config/settings.py:209` and `apps/workflow/hooks.py:73`.
  - No Boomi execution process exists.
  - The retry service has no route.
  - There is no VERIFIED/MISMATCH state and no reconciliation.
- U-10 and U-11 are both still `todo`.
- Mock ERP idempotency is enforced at `mock-erp/app/main.py:194-240`.
- The real ERP write is therefore the single biggest delivery risk. It sits at the head of the critical path.

## New or changed IDs and where they land

| ID | Priority | Task mapping | Owner |
|---|---|---|---|
| FR-21 idempotency + write-back verification + reconciliation | Must | U-10 (idempotent write via Boomi plus read-back verify, `VERIFIED`/`MISMATCH`), U-11 (retry reuses the key; reconciliation job + API), R-21 (reconciliation report UI) | Uday, Roop |
| FR-09 minimal qualification + activation with approval | Must (minimal) | N-16 (stage-request model and approval, document-validity check, audit), R-15 follow-up UI | Nikhil, Roop |
| FR-04 deterministic score, configurable weights, evidence coverage, formula version | Must (reduced) | N-17 (score, weights in tenant settings with audit, coverage) + R-25 or R-23 UI | Nikhil |
| FR-22 Supplier 360 | Should | **R-25 (new)**: Supplier 360 page, reusing existing APIs | Roop |
| NFR-09 visual regression (Playwright screenshots, light/dark, 1440/375) | Should | **R-25 (new)**, same task | Roop |
| NFR-10 hosted demo protection | Must | U-12 (sign-up off, admin/ hidden or allow-listed, rate limits incl. agent calls, low AI caps, one-command reset < 2 min, health/warm-up, secrets in host env) + R-19 (kiosk read-only judge user doc, frontend env) | Uday, Roop |
| NFR-05 WCAG 2.2 AA | Must | R-20 follow-up: target size 24 px, focus not obscured, dragging alternative, consistent help, redundant entry, accessible authentication | Roop |
| FR-08, FR-12 | Deferred to 2027 | roadmap | - |
| FR-20 (production billing, portal, tier-2, feeds, SAP), customer orders in the impact chain, offboarding approval | 2027 | roadmap | - |

## Added effort estimates (advisor estimate; owners to confirm by 6 Dec)

| Item | Uday h | Nikhil h | Roop h |
|---|---|---|---|
| FR-21 verify + reconciliation (Must) | 10 | - | 4 |
| FR-09 minimal (Must) | - | 6 | 3 |
| FR-04 weights + coverage (Must, beyond the N-17 reduced form) | - | 5 | 2 |
| NFR-10 demo protection (Must) | 6 | - | 2 |
| NFR-05 WCAG 2.2 delta (Must) | - | - | 4 |
| **Must subtotal** | **16** | **11** | **15** |
| FR-22 Supplier 360 (Should) | - | - | 8 |
| NFR-09 visual regression (Should) | - | - | 6 |

- **Re-validation rule.** Add the Must subtotal (42 h) to the 204 h base, giving about 246 h of 486 h on a 7-day week, or of 342 h on weekdays only.
- **Uday's critical path.** It grows by 16 h. U-10 is still a stub, so the critical-path risk goes up. The verdict stays **FEASIBLE WITH CUTS**, but Uday's lane has less slack.
- **Mitigations, proposals only:**
  - The Django-side verification and reconciliation logic could move to Nikhil's workflow app. This needs Nikhil's and Uday's approval.
  - R-25 is the first Should to drop.

## New open decisions (from the BRD, D9-D12)

| ID | Decision |
|---|---|
| D9 | Owner of the reconciliation UI |
| D10 | Evidence-coverage threshold |
| D11 | Risk-weight defaults and data sources |
| D12 | Source of location data for the impact chain |

## Do not change
- Requirement and task IDs.
- Gates: 6 Dec (R-22 sign-off), 10 Dec (scope freeze), 20 Dec (feature stop), 24 Dec (demo URL live); package ready about 29 Dec, submit by 31 Dec.
- The rule that Roop does not edit `NIKHIL.md` or `UDAY.md`.
- Every doc keeps the PROPOSED status and the baseline SHA in its header. Add "Updated 2026-12-04 for BRD V2" under the header.
