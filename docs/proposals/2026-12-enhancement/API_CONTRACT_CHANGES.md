# API contract changes for the December enhancement

Status: PROPOSED - review only, not approved
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f (2026-12-01). Review date: 2026-12-03.
Updated 2026-12-04 for BRD V2 (adds K-O: execution verification, reconciliation, idempotency rules, risk weights, Supplier 360 composition; B extended; J aligned to FR-09 minimal).
Supersedes / revises: `docs/CONTRACTS.md` section 4 (REST table) and the R-22 draft sections 11-16 (additive, new section proposed as 17). Not copied from R-22; referenced by section number.

Every endpoint and field below is **PROPOSED - needs Nikhil + Uday sign-off**. Nothing here is approved or built. FR-07 (outcome endpoints F and G) and FR-10 (H, `GET /me/work-items`) are Should and cut candidates decided at the 10 Dec freeze; if cut, their rows stay as 2027 definitions.

## 1. R-22 draft (reference only)

Branch `origin/roop/R-22-contracts-draft`, CONTRACTS DRAFT 0.5. Sign-off status for all rows: pending Nikhil + Uday.

| R-22 section | Endpoints added | Owner task | Sign-off |
|---|---|---|---|
| 11 shared rules | none (rules: JWT only, tenant from claim, 404 for foreign id, upper-case enums, money objects, pagination) | R-22 | pending Nikhil + Uday |
| 12 AI governance | `GET /admin/ai-usage`, `GET/PUT /admin/ai-limits`, `GET /admin/ai-capabilities`, `POST /admin/ai-capabilities/{key}/pause`, `.../resume`, `GET /admin/billing`; additive `agent`/`usage` on the analysis callback; `agents_allowed` in the case callback response | N-15, R-21 | pending |
| 13 Lifecycle | `GET /lifecycle/suppliers`, `/documents`, `/scorecards/{supplier_id}`, `/offboardings`; `POST /lifecycle/offboardings`; `PATCH /lifecycle/offboardings/{id}/checklist` | N-16 | pending |
| 14 ERP status | `GET /integrations/erp-status` (key `erp.status.read`) | R-21 + U-14 | pending |
| 15 Profile | `GET /me` (additive fields), `PATCH /me` | U-13 | pending |
| 16 decisions | 12 decisions, frontend change list | R-22 | pending |
| existing, no route yet | `POST /executions/{id}/retry` (service exists) | U-11 | in section 4 already, route missing |

## 2. Conventions used below (from CONTRACTS section 1 and R-22 section 11)

- Base `/api/v1`, JWT only; `SYSTEM` API key gets 403 on user endpoints.
- Tenant from the JWT claim only; no tenant field in path, query or body.
- A foreign-tenant id returns the same `404 NOT_FOUND` as an unknown id; a foreign id in a body returns `400 VALIDATION_ERROR` naming the field.
- Error body: `{ "error": { "code", "message", "details", "correlation_id" } }`; codes `VALIDATION_ERROR` 400, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT` 409, `BUSINESS_RULE` 422.
- Pagination `{count, next, previous, results}`, `?page=`, `?page_size=` (default 25, max 100).
- Enums upper case; dates `YYYY-MM-DD`; timestamps ISO-8601 UTC; money `{ "amount": "420000.00", "currency": "<tenant currency>" }`.
- New role-matrix keys are shown in brackets and live only in `ROLE_MATRIX` (Uday's `accounts`).

## 3. New proposed endpoints

Summary:

| # | Endpoint | FR | Roles | Owner task | Status |
|---|---|---|---|---|---|
| A | `GET /risk-cases/{id}/impact-chain` | FR-03 | all 4 user roles | R-23 (Roop) | PROPOSED - needs Nikhil + Uday sign-off |
| B | `GET /suppliers/{id}/risk-score` | FR-04/06 | all 4 user roles | N-17 (Nikhil) | PROPOSED - needs Nikhil + Uday sign-off |
| C | `GET /suppliers/{id}/risk-score/history` | FR-04 | all 4 user roles | N-17 | PROPOSED - needs Nikhil + Uday sign-off |
| D | `GET /risk-alerts` and `POST /risk-alerts/{id}/acknowledge` | FR-05 | read all; acknowledge ADMIN, PROCUREMENT_MANAGER | N-17 | PROPOSED - needs Nikhil + Uday sign-off |
| E | additive fields on `GET /suppliers`, `GET /suppliers/{id}` | FR-04/05/06 | as existing | N-17 (data), R-23/R-24 (UI) | PROPOSED - needs Nikhil + Uday sign-off |
| F | additive fields on `GET /risk-cases/{id}` (executions, outcome) | FR-07 | as existing | N-18 | PROPOSED - needs Nikhil + Uday sign-off |
| G | `GET /dashboard/summary` additive `recommendation_accuracy` | FR-07 | as existing | N-18 (aggregate), Roop (view) | PROPOSED - needs Nikhil + Uday sign-off |
| H | `GET /me/work-items` | FR-10 | all 4 user roles | R-24 (Roop) | PROPOSED - needs Nikhil + Uday sign-off |
| I | `GET/POST /me/saved-views`, `PATCH/DELETE /me/saved-views/{id}` | FR-11 | all 4 user roles (own views only) | R-24 | PROPOSED - needs Nikhil + Uday sign-off |
| J | `POST /lifecycle/suppliers/{id}/stage-requests` and approve/reject | FR-09 (Must, minimal) | request ADMIN, PROCUREMENT_MANAGER; decide a different ADMIN or PROCUREMENT_MANAGER | N-16 | PROPOSED - needs Nikhil + Uday sign-off |
| K | additive execution fields `verification_status`, `verified_at`, `mismatch_details` | FR-21 | as existing | U-10 (Uday) | PROPOSED - needs Nikhil + Uday sign-off |
| L | `GET /executions/reconciliation` | FR-21 | ADMIN, PROCUREMENT_MANAGER | U-11 (Uday); UI R-21 (Roop) | PROPOSED - needs Nikhil + Uday sign-off |
| M | idempotency rules (no new endpoint) | FR-21 | n/a | U-10, U-11 | PROPOSED - needs Nikhil + Uday sign-off |
| N | `GET/PUT /admin/risk-weights` (or `risk_weights` in `/settings`) | FR-04 | read ADMIN, PM; write ADMIN | N-17 (Nikhil) | PROPOSED - needs Nikhil + Uday sign-off |
| O | Supplier 360 composition (no new endpoint) | FR-22 (Should) | all 4 user roles | R-25 (Roop) | PROPOSED - needs Nikhil + Uday sign-off |

### A. `GET /risk-cases/{id}/impact-chain` (FR-03, R-23) [`risk_cases.read`]

PROPOSED - needs Nikhil + Uday sign-off. Computed on read, nothing stored.

| Item | Value |
|---|---|
| Roles | `ADMIN`, `PROCUREMENT_MANAGER`, `OPS_MANAGER`, `VIEWER` |
| Query | none |
| Errors | `404` unknown or other-tenant case; `403` for `SYSTEM` |

Response:

| Field | Type | Notes |
|---|---|---|
| `case_id` | string | `RC-...` |
| `generated_at` | timestamp | |
| `total_exposure` | money | equals the case `exposure_amount` |
| `levels` | array | fixed order: `EVENT`, `SUPPLIER`, `PURCHASE_ORDER`, `ITEM`, `LOCATION`, `CUSTOMER_ORDER` |
| `levels[].level` | enum | as above |
| `levels[].available` | bool | `CUSTOMER_ORDER` is `false` at baseline (no source data) |
| `levels[].unavailable_reason` | string or null | stated, never invented |
| `levels[].nodes[]` | array | nodes live inside their level (as built in R-23): `id`, `level`, `label`, `parent_ids[]`, `link_id` (ERP id or case/supplier id to open, or null), `exposure` (money or null), `status` (`SHORTAGE`/`AT_RISK`/`OK`/`UNKNOWN`; EVENT and SUPPLIER take the worst child status), `missing[]` (names of inputs that are absent), `meta` (object: `due_date`, `estimated_delay_days`, `inventory_coverage_days` where known) |
| `exposure_check` | object | `matches` (bool), `node_sum` (money or null), `gap` (money or null): whether the PO-level sum equals `total_exposure`, and the difference if not |

Rule: a node's exposure is the sum of its descendants' `AffectedPO.exposure_amount`. The PO-level sum should equal `total_exposure`; when it does not (missing or mixed-currency rows), `exposure_check.matches` is false and the gap is returned and shown, never hidden. Nodes with unknown data carry `exposure: null` and a `missing[]` entry, not 0. Permission key in code: `risk-cases.read` (hyphenated, existing).

Change log (4 Dec, R-23 build): `nodes` moved under `levels[]`; added `link_id`, `missing[]`, `exposure_check`; EVENT/SUPPLIER status derived from children. Still PROPOSED - needs Nikhil + Uday sign-off.

### B. `GET /suppliers/{id}/risk-score` (FR-04/06, N-17) [`suppliers.read`]

PROPOSED - needs Nikhil + Uday sign-off. BRD V2 (FR-04): deterministic (same inputs, weights and formula version give the same score), no LLM; V2 additions are marked (V2).

| Field | Type | Notes |
|---|---|---|
| `supplier_id` | string | |
| `score` | int 0-100 or null | null when no factor has data, or when `insufficient_evidence` is true |
| `band` | enum | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` (tenant thresholds) |
| `computed_at` | timestamp | |
| `factors[]` | array | `key` (`DELIVERY_PERFORMANCE`, `DISRUPTION_HISTORY`, `SINGLE_SOURCE`, `GEOGRAPHY`, `QUALITY`), `value` (0-100 or null), `weight` (number), `contribution` (number), `inputs` (object, the raw numbers used) |
| `missing_factors[]` | string array | keys with no data; weights of the rest are renormalised |
| `factors[].weight` (V2) | number | tenant weight, all five sum to 100 |
| `factors[].evidence_coverage_pct` (V2) | number 0-100 | share of the inputs required by this factor that are present |
| `factors[].missing_inputs[]` (V2) | string array | named inputs absent for this factor (for example `quality_pass_pct`) |
| `evidence_coverage_pct` (V2) | number 0-100 | overall, weight-averaged over the factors |
| `missing_inputs[]` (V2) | string array | union of the factor-level lists |
| `formula_version` (V2) | string | stored with each score row, for example `rs-1` |
| `insufficient_evidence` (V2) | bool | true when overall coverage is below the tenant threshold (D10); UI shows "insufficient evidence", not a confident score |
| `delta_30d` | int or null | change against the row 30 days back |
| `rising` | bool | `delta_30d >= 15` or band crossed into HIGH in 30 days |
| `single_source_items[]` | array | `item_id`, `item_name`, `alternate_count` (0 means single source) |

Errors: `404` unknown or other-tenant supplier. A supplier never computed returns 200 with `score: null`, `factors: []`, `missing_factors` listing all five.

### C. `GET /suppliers/{id}/risk-score/history?from=&to=` (FR-04)

PROPOSED - needs Nikhil + Uday sign-off. Paginated `SupplierRiskScore` rows: `computed_at`, `score`, `band`, `factors` (as in B). `from`/`to` are dates; invalid gives 400. Ordered newest first.

### D. Alerts (FR-05, N-17)

PROPOSED - needs Nikhil + Uday sign-off.

`GET /risk-alerts?status=&kind=&supplier_id=` [`risk_alerts.read`], paginated.

| Field | Type | Notes |
|---|---|---|
| `id` | string | `ALR-000001` (new prefix) |
| `supplier_id`, `supplier_name` | string | |
| `kind` | enum | `RISK_RISING`, `CROSSED_HIGH`, `SINGLE_SOURCE` |
| `status` | enum | `OPEN`, `ACKNOWLEDGED`, `RESOLVED` |
| `score_from`, `score_to` | int | |
| `raised_at` | timestamp | |
| `message` | string | generated from numbers only |

Filters outside the enums give 400. `POST /risk-alerts/{id}/acknowledge` [`risk_alerts.write`]: roles `ADMIN`, `PROCUREMENT_MANAGER`; body `{ "comment": "optional text" }`; `OPEN -> ACKNOWLEDGED`; already acknowledged gives `409 CONFLICT`; audit `risk_alert.acknowledged`. `RESOLVED` is set only by the service when the score falls back.

### E. Additive supplier fields (FR-04/05/06)

PROPOSED - needs Nikhil + Uday sign-off. Added to each supplier in `GET /suppliers` and `GET /suppliers/{id}`: `risk_score` (int or null; fills the existing "no Django source" gap), `risk_band`, `risk_rising` (bool), `single_source` (bool). `?risk_rising=true` and `?single_source=true` filters. No existing field changes.

### F. Outcome fields (FR-07, N-18)

PROPOSED - needs Nikhil + Uday sign-off. Added to each item of `executions[]` in `GET /risk-cases/{id}`:

| Field | Type | Notes |
|---|---|---|
| `outcome` | object or null | null before success |
| `outcome.status` | enum | `PENDING`, `MEASURED`, `UNMEASURABLE` |
| `outcome.predicted_delay_days`, `outcome.actual_delay_days` | number or null | |
| `outcome.predicted_cost_delta`, `outcome.actual_cost_delta` | money or null | |
| `outcome.delay_error_days` | number or null | actual minus predicted |
| `outcome.cost_error_pct` | number or null | |
| `outcome.measured_at` | timestamp or null | |
| `outcome.unmeasurable_reason` | string or null | |

Also `GET /risk-cases?has_outcome=` filter (boolean). No write endpoint: outcomes are written only by the service.

### G. Dashboard accuracy summary (FR-07)

PROPOSED - needs Nikhil + Uday sign-off. `GET /dashboard/summary` gains an additive block:

| Field | Type |
|---|---|
| `recommendation_accuracy.measured_count` | int |
| `recommendation_accuracy.pending_count` | int |
| `recommendation_accuracy.within_tolerance_pct` | number or null (null when `measured_count` is 0) |
| `recommendation_accuracy.mean_delay_error_days` | number or null |
| `recommendation_accuracy.mean_cost_error_pct` | number or null |
| `recommendation_accuracy.window_days` | int (default 90) |

Tolerance values come from tenant settings (proposed `outcome_tolerance`, defaults in code); `PATCH /settings` validates them like `risk_thresholds`. FR-07 is a cut candidate (10 Dec freeze).

### H. `GET /me/work-items` (FR-10, R-24) [`me.work_items.read`]

PROPOSED - needs Nikhil + Uday sign-off.

| Item | Value |
|---|---|
| Roles | all 4 user roles; items depend on the role |
| Query | `kind=` (repeatable), `page`, `page_size` |
| Errors | `400` unknown `kind`; `403` for `SYSTEM` |

Item fields: `id` (synthetic `kind:entity_id`), `kind` (`CASE_NEEDS_APPROVAL`, `EXECUTION_FAILED`, `STAGE_REQUEST`, `DOCUMENT_EXPIRING`, `DOCUMENT_EXPIRED`, `RISK_ALERT`), `title`, `severity` (enum or null), `entity_type`, `entity_id`, `due_at` (timestamp or null), `waiting_since` (timestamp), `route` (frontend path hint, no host). Response also has `counts_by_kind` (object of ints, unpaginated). Items are derived, not stored; they vanish when the source state changes. Role filters: approval and retry items only for `PROCUREMENT_MANAGER` and `ADMIN`; stage requests only for deciders other than the requester.

### I. Saved views (FR-11, R-24) [`me.preferences.read` / `me.preferences.write`]

PROPOSED - needs Nikhil + Uday sign-off. Own views only; another user's view id returns 404.

| Method and path | Body / result |
|---|---|
| `GET /me/saved-views?screen=` | plain array of views, max 20 per screen |
| `POST /me/saved-views` | `{ "screen": "SUPPLIERS", "name": "High risk India", "filters": {}, "sort": {"field": "risk_score", "dir": "DESC"}, "columns": ["name"], "is_default": false }` -> 201 |
| `PATCH /me/saved-views/{id}` | partial update of the same fields |
| `DELETE /me/saved-views/{id}` | 204 |

Fields: `id` (`VW-000001`), `screen` enum `SUPPLIERS`, `RISK_CASES`, `LIFECYCLE`; `name` 1-60 chars, unique per user and screen (clash `409 CONFLICT`, `details.name`); `filters` object, validated per screen against the same query parameters the list endpoint accepts (unknown key `400`); `sort`; `columns`; `is_default` (at most one per screen; setting a new one clears the old one); `created_at`. Eleventh-plus view past the limit gives `422 BUSINESS_RULE`. Role keys: all four user roles including `VIEWER` (own preferences, same rule as `me.write`). No audit row (personal convenience).

### J. Lifecycle stage requests (FR-09, N-16)

PROPOSED - needs Nikhil + Uday sign-off. Not in R-22 section 13.

| Method and path | Roles | Notes |
|---|---|---|
| `POST /lifecycle/suppliers/{id}/stage-requests` | `ADMIN`, `PROCUREMENT_MANAGER` [`lifecycle.write`] | body `{ "to_stage": "...", "reason": "text" }`; `to_stage` must be a legal move from the current stage; `422 BUSINESS_RULE` otherwise; `409` if an open request exists |
| `GET /lifecycle/stage-requests?status=` | lifecycle read roles | paginated |
| `POST /lifecycle/stage-requests/{id}/approve` and `/reject` | `ADMIN`, `PROCUREMENT_MANAGER`, not the requester | body `{ "comment": "text" }` (required on reject); `409` if not `PENDING` or the requester decides; audit `lifecycle.stage.changed` or `lifecycle.stage.rejected` |

`StageRequest` fields: `id` (`SRQ-000001`), `supplier_id`, `from_stage`, `to_stage`, `status` (`PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`), `requested_by`, `requested_at`, `decided_by`, `decided_at`, `reason`, `comment`. BRD V2 FR-09 minimal (Must): Prospect/Onboarding to Qualified to Active needs a recorded approval by an allowed role and valid required documents. Approve is refused with `422 BUSINESS_RULE` (details list the invalid or missing documents) and nothing changes; a move without a recorded approval returns an error and changes nothing; every move writes an audit row. Expiry tasks 30 days before document expiry are Should; offboarding approval and the full lifecycle workflows are 2027.

### K. Execution verification fields (FR-21, U-10)

PROPOSED - needs Nikhil + Uday sign-off. Additive on each execution in `GET /risk-cases/{id}` and on the internal result callback (`POST /internal/executions/{id}/result`, API key only). Today the callback only trusts a Boolean `verified` and has no stored state (`integrations/executions.py:90`).

| Field | Type | Notes |
|---|---|---|
| `verification_status` | enum | `PENDING` (written, not yet read back), `VERIFIED` (read-back matches the approved change field by field), `MISMATCH` (differs) |
| `verified_at` | timestamp or null | null while `PENDING` |
| `mismatch_details` | array or null | per field: `field`, `expected`, `actual`; null unless `MISMATCH`; no secrets |

Callback body gains `read_back` (object, the PO fields Boomi re-read); Django compares and sets the status. `MISMATCH` raises an alert and an audit row (`execution.mismatch`); it never auto-corrects (a fix needs a new approval). An existing result value `SUCCEEDED` without a verified read-back stays FAILED per current rule.

### L. `GET /executions/reconciliation` (FR-21, U-11) [`executions.reconciliation.read`]

PROPOSED - needs Nikhil + Uday sign-off. Roles `ADMIN`, `PROCUREMENT_MANAGER` only (OPS and VIEWER get 403). Query `from`, `to`, `kind`, `page`, `page_size`. Report of the latest scheduled or on-demand reconciliation run; `POST /executions/reconciliation/run` (same roles, 202, one run in flight, else 409) starts an on-demand run.

| Field | Type | Notes |
|---|---|---|
| `run` | object | `id`, `started_at`, `finished_at`, `trigger` (`SCHEDULED`/`ON_DEMAND`), `checked_count`, `drift_count`, `status` |
| `items[]` | array | `execution_id`, `case_id`, `po_id`, `kind` (`MISSING`, `PARTIAL`, `CHANGED_AFTER_WRITE`), `expected`, `actual`, `detected_at` |

Read is through a Boomi process (Django never calls the mock ERP directly). Nothing here writes to the ERP. Foreign tenant data never appears.


Note (R-28 mock, 4 Dec): each drift item also carries `status` (`OPEN` | `RESOLVED`) so the report can hide resolved drift; proposed addition, needs sign-off.

### M. Idempotency rules (FR-21, U-10 and U-11)

PROPOSED - needs Nikhil + Uday sign-off. No new endpoint; rules for the existing internal and ERP legs.

| Rule | Detail |
|---|---|
| Key | `Idempotency-Key` equals the execution id (`ExecutionRequest.execution_id`); required on every ERP write (mock ERP returns 400 without it, `mock-erp/app/main.py:194`) |
| Retry | `POST /executions/{id}/retry` reuses the same key; it never creates a new key |
| Duplicate submit | same key and same body returns the first result (`Idempotent-Replayed: true`), no second change; same key with a different body is `409 KEY_REUSED`; in flight is `409 IN_FLIGHT` |
| Callback | stale attempt `409 STALE_EXECUTION_RESULT`; identical repeat is a 200 no-op (existing) |

### N. Risk weights (FR-04, N-17) [`risk_weights.read` / `risk_weights.write`]

PROPOSED - needs Nikhil + Uday sign-off. Either `GET/PUT /admin/risk-weights` or a `risk_weights` block in `GET/PUT /settings` (decide with Uday; the tenant-settings route already validates `risk_thresholds`).

| Item | Value |
|---|---|
| Read | `ADMIN`, `PROCUREMENT_MANAGER` |
| Write | `ADMIN` only |
| Body | `{ "weights": {"DELIVERY_PERFORMANCE": 30, "DISRUPTION_HISTORY": 20, "SINGLE_SOURCE": 20, "GEOGRAPHY": 15, "QUALITY": 15}, "evidence_coverage_threshold": 60 }` (values are examples; defaults are decision D11, threshold is D10) |
| Validation | five known keys, each 0-100, sum exactly 100, else `400 VALIDATION_ERROR` naming the field |
| Effects | audit row `risk_weights.updated` with old and new values and correlation id; new `formula_version` stamped on later scores; existing score rows are not rewritten |

### O. Supplier 360 composition (FR-22, R-25)

PROPOSED - needs Nikhil + Uday sign-off. No new endpoint is required; the page composes existing and proposed calls and shows "no data" per section when a source is empty.

| Section | Source |
|---|---|
| Profile and KPIs, recent events | `GET /suppliers/{id}` (`apps/portal/views.py:120-141`) |
| Risk score and factors | B, `GET /suppliers/{id}/risk-score` (optional: section says "not computed" without N-17) |
| Open POs and exposure | existing PO list filtered by supplier; case exposure from `GET /risk-cases?supplier_id=` |
| Cases and disruption history | `GET /risk-cases?supplier_id=` and the supplier events list |
| Lifecycle stage and documents | R-22 section 13: `GET /lifecycle/suppliers`, `/documents` (mock-only until N-16) |
| Scorecard | R-22 section 13: `GET /lifecycle/scorecards/{supplier_id}` |
| Audit trail | existing audit list filtered by supplier (`GET /audit?entity_id=`; role per D4) |

## 4. Role-matrix keys proposed (Uday's `permissions.py`)

| Key | Roles |
|---|---|
| `risk_cases.read` (impact chain reuses existing read key) | ADMIN, PM, OPS, VIEWER |
| `suppliers.read` (reuse) | ADMIN, PM, OPS, VIEWER |
| `risk_alerts.read` | ADMIN, PM, OPS, VIEWER |
| `risk_alerts.write` | ADMIN, PM |
| `me.work_items.read` | ADMIN, PM, OPS, VIEWER |
| `me.preferences.read`, `me.preferences.write` | ADMIN, PM, OPS, VIEWER |
| `lifecycle.write` (existing proposal) | ADMIN, PM |
| `executions.reconciliation.read` (V2) | ADMIN, PM |
| `risk_weights.read` (V2) | ADMIN, PM |
| `risk_weights.write` (V2) | ADMIN |

## 5. Open questions for sign-off

| # | Question | Who |
|---|---|---|
| 1 | Where do the new routes live: portal (Roop) for reads, Nikhil's modules for logic and writes? Alerts acknowledge and stage requests are writes. | Nikhil, Roop |
| 2 | Impact-chain `CUSTOMER_ORDER` level stays unavailable in Dec? | all |
| 3 | `ALR-`, `VW-`, `SRQ-` id prefixes added to `IdSequence` | Uday |
| 4 | Accuracy tolerance defaults and the 30-day lookback | Nikhil |
| 5 | Weights endpoint: dedicated route or `/settings` block (K-N, D11) | Nikhil, Uday |
| 6 | Evidence-coverage threshold (D10) and default weights (D11) | Nikhil, Roop |
| 7 | Who owns the reconciliation read and the Django compare logic: Uday's core, or Nikhil's workflow app (mitigation proposal); report UI owner (D9) | Uday, Nikhil, Roop |
