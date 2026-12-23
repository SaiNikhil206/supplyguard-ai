# Data model changes for the December enhancement

Status: PROPOSED - review only, not approved
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f (2026-12-01). Review date: 2026-12-03.
Updated 2026-12-04 for BRD V2 (adds Execution verification fields, `ReconciliationRun`/`ReconciliationItem`, risk-weight settings, score fields `formula_version`/`evidence_coverage`/`missing_inputs`, StageRequest aligned to FR-09 minimal; migration order and seed updated). Everything stays PROPOSED.
Supersedes / revises: `docs/CONTRACTS.md` section 10 (Entities) and `docs/BRD_HLD_LLD.md` section 16.1. Additive only; no existing column changes.

Ownership rule (CLAUDE.md): tables and migrations are in Uday's `apps/core`, `apps/tenants`, `apps/accounts`; the logic that fills them is in Nikhil's `apps/intelligence` / `apps/workflow`; Roop's `apps/portal` only reads. All models below inherit `TenantOwned` (tenant FK + `created_at`) and every query is tenant-filtered. IDs use `IdSequence` prefixes.

## 1. R-22 section 10 deltas (summary only)

Branch `origin/roop/R-22-contracts-draft`, DRAFT 0.5, pending Nikhil + Uday sign-off. See the R-22 text for fields.

| Delta | Model owner | Logic owner | Task |
|---|---|---|---|
| `AgentRun` + tokens_in/out, cost, currency, latency_ms | Uday (core) | Nikhil | N-15 |
| `AiUsageDaily` (unique tenant+date+capability) | Uday | Nikhil | N-15 |
| `AiCapabilityState` (unique tenant+capability) | Uday | Nikhil | N-15 |
| `AiLimits` (tenant 1:1) | Uday | Nikhil | N-15 |
| `RiskCase.analysis_refused_capability` | Uday | Nikhil | N-15 |
| `Tenant.settings.billing` | Uday (tenants) | Roop reads | R-21 |
| `Tenant.erp_type`, `erp_display_name`; `ErpConnectionState` | Uday | Uday + Roop | U-14, R-21 |
| `User` phone, job_title, notifications; unique lower(email) per tenant | Uday (accounts) | Uday | U-13 |
| Lifecycle: stage history, documents (`DOC-`), offboardings (`OFB-`), `INV-` prefix | Uday (core) | Nikhil | N-16 |

## 2. New deltas

### 2.1 N-17: `SupplierRiskScore` (history, append-only)

| Item | Value |
|---|---|
| App | models in `apps/core/models` (Uday); service `apps/intelligence/supplier_risk.py` (Nikhil) |
| Tenant FK | `tenant` FK `Tenant`, from `TenantOwned` |

| Field | Type | Notes |
|---|---|---|
| `id` | BigAutoField | internal, not exposed |
| `supplier` | FK `Supplier`, PROTECT, related `risk_scores` | |
| `computed_at` | DateTimeField, default now | |
| `score` | PositiveSmallIntegerField, null | 0-100; null when no factor had data |
| `band` | CharField(10), choices `LOW/MEDIUM/HIGH/CRITICAL` | tenant thresholds at compute time |
| `factors` | JSONField | list of `{key, value, weight, contribution, inputs}` |
| `missing_factors` | JSONField, default list | |
| `formula_version` (V2, replaces `weights_version`) | CharField(20) | version of the scoring formula, stored with every score (FR-04) |
| `weights_used` (V2) | JSONField | the tenant weights applied (five keys, sum 100), so a score can be reproduced |
| `evidence_coverage` (V2) | DecimalField(5,2) | 0-100, overall share of required inputs present |
| `missing_inputs` (V2) | JSONField, default list | named inputs absent, per factor and overall |
| `insufficient_evidence` (V2) | BooleanField | true when `evidence_coverage` is below the tenant threshold (D10); `score` is then null |
| `trigger` | CharField(20), choices `SCHEDULED/EVENT/EXECUTION/MANUAL` | |

Determinism (FR-04): the score is a pure function of the inputs, `weights_used` and `formula_version`; no LLM. Constraints / indexes: `CheckConstraint(score between 0 and 100 or null)`; index `(tenant, supplier, -computed_at)`; index `(tenant, computed_at)`. Append-only like `AgentRun` (queryset blocks update/delete). Migration owner: Uday.

`Supplier.risk_level` is updated only by the service from the latest score (one writer, as `transition()` is for status). The existing column is reused; no new Supplier column. The "risk_rising" and "single_source" values are computed from rows below, not stored on `Supplier`.

### 2.2 N-17: `RiskAlert`

| Field | Type | Notes |
|---|---|---|
| `id` | CharField(20) pk, `ALR-000001` | new `IdSequence` prefix |
| `tenant` | FK `Tenant` | from `TenantOwned` |
| `supplier` | FK `Supplier`, PROTECT | |
| `kind` | CharField(16), choices `RISK_RISING/CROSSED_HIGH/SINGLE_SOURCE` | |
| `status` | CharField(14), choices `OPEN/ACKNOWLEDGED/RESOLVED`, default `OPEN` | |
| `score_from`, `score_to` | PositiveSmallIntegerField, null | |
| `score_row` | FK `SupplierRiskScore`, null, SET_NULL | evidence |
| `item_id` | CharField(40), blank | set for `SINGLE_SOURCE` |
| `dedupe_key` | CharField(120) | `supplier:kind:item:YYYY-MM-DD` |
| `raised_at` | DateTimeField, default now | |
| `acknowledged_by` | FK `User`, null, SET_NULL | |
| `acknowledged_at`, `resolved_at` | DateTimeField, null | |
| `ack_comment` | TextField, blank | |

Constraints / indexes: `UniqueConstraint(tenant, dedupe_key)`; index `(tenant, status, -raised_at)`; index `(tenant, supplier)`. Status moves are made only by the alert service. App and migration owner as in 2.1; logic Nikhil.

### 2.3 N-17: single-source flag (computed, plus one cache table)

| Option | Decision proposed |
|---|---|
| Per item | derived at compute time from alternates in the snapshot or seed; stored in `SupplierRiskScore.factors[SINGLE_SOURCE].inputs` and returned as `single_source_items` |
| Per supplier | `true` when at least one item has `alternate_count = 0` |
| Cache | none in Dec; no extra table. If the alternates source proves too slow, add `ItemSourcing(tenant, item_id, supplier, alternate_count, computed_at)` in 2027 |

Open data issue: `AlternateSupplier` is not stored (CONTRACTS section 10 point 2); the seed or Boomi read must supply it. Nikhil to confirm the source.

### 2.4 N-18: `RecommendationOutcome`

| Item | Value |
|---|---|
| App | model in `apps/core/models` (Uday); written by `apps/workflow` hook and `apps/intelligence` aggregation (Nikhil) |

| Field | Type | Notes |
|---|---|---|
| `id` | CharField(20) pk, `OUT-000001` | new prefix |
| `tenant` | FK `Tenant` | |
| `execution` | OneToOne `Execution`, PROTECT, related `outcome` | one per execution |
| `recommendation` | FK `Recommendation`, PROTECT | copied for query speed |
| `risk_case` | FK `RiskCase`, PROTECT | |
| `status` | CharField(14), choices `PENDING/MEASURED/UNMEASURABLE`, default `PENDING` | |
| `predicted_delay_days` | Decimal(7,2), null | from `estimated_lead_time_days` at approval time |
| `predicted_cost_delta` | Decimal(14,2), null | from `estimated_cost_delta` |
| `currency` | CharField(3) | |
| `actual_delay_days` | Decimal(7,2), null | |
| `actual_cost_delta` | Decimal(14,2), null | |
| `delay_error_days` | Decimal(7,2), null | actual minus predicted |
| `cost_error_pct` | Decimal(7,2), null | |
| `unmeasurable_reason` | TextField, blank | |
| `measured_at` | DateTimeField, null | |

Constraints / indexes: OneToOne on `execution`; `CheckConstraint(status != MEASURED or measured_at is not null)`; index `(tenant, status, -measured_at)`; index `(tenant, risk_case)`. Created in an after-commit hook of `record_execution_result` when the execution succeeds; never created for failed executions. Migration owner: Uday. Predicted values are frozen copies, so later edits to the recommendation do not change history.

### 2.5 R-24: `SavedView`

| Item | Value |
|---|---|
| App | model in `apps/accounts` (Uday); endpoints in `apps/portal` (Roop). Cross-stream: needs Uday's agreement or an explicit handoff note |

| Field | Type | Notes |
|---|---|---|
| `id` | CharField(20) pk, `VW-000001` | new prefix |
| `tenant` | FK `Tenant` | |
| `user` | FK `User`, CASCADE, related `saved_views` | owner; every query filters by tenant and user |
| `screen` | CharField(12), choices `SUPPLIERS/RISK_CASES/LIFECYCLE` | |
| `name` | CharField(60) | |
| `filters` | JSONField, default dict | validated per screen |
| `sort` | JSONField, default dict | `{field, dir}` |
| `columns` | JSONField, default list | |
| `is_default` | BooleanField, default False | |
| `updated_at` | DateTimeField, auto_now | |

Constraints / indexes: `UniqueConstraint(tenant, user, screen, Lower(name))`; partial `UniqueConstraint(tenant, user, screen)` where `is_default`; index `(tenant, user, screen)`; max 20 per user per screen enforced in the service. Migration owner: Uday. Naming: the brief called this "SavedView / UserPreference"; proposal is only `SavedView` in Dec. A general `UserPreference` table (theme, density) is not needed now and stays a 2027 option.

### 2.6 N-16 / FR-09 minimal: `StageRequest` (needs approval, not in R-22 section 13)

Aligned to FR-09 minimal (Must): a stage move to Qualified or Active exists only as an approved `StageRequest`; the move is refused unless required documents are valid; every move writes an audit row. Expiry tasks (Should) and offboarding approval (2027) need no extra column here.

| Field | Type |
|---|---|
| `id` | CharField(20) pk, `SRQ-000001` |
| `tenant` | FK `Tenant` |
| `supplier` | FK `Supplier`, PROTECT |
| `from_stage`, `to_stage` | CharField(16), lifecycle stage enum |
| `status` | CharField(10), `PENDING/APPROVED/REJECTED/CANCELLED` |
| `requested_by`, `decided_by` | FK `User`, SET_NULL (decided_by null until decided) |
| `requested_at`, `decided_at` | DateTimeField |
| `reason`, `comment` | TextField, blank |
| `documents_check` (V2) | JSONField | result of the document-validity check at decision time: required documents, status, blocking ones |
| `approval_ref` (V2) | CharField(40), null | recorded approval id or audit reference written when approved; null until decided |

Constraints / indexes: partial unique `(tenant, supplier)` where `status = PENDING`; `CheckConstraint(requested_by != decided_by)` when decided; index `(tenant, status)`. App `core` (Uday migration), logic Nikhil. Expiry-document work items need no table (derived from `SupplierDocument.expires_on`).

### 2.7 R-23: impact chain (no model)

The impact chain is **computed on read** from `RiskCase.impact`, `RiskCase.snapshot`, `AffectedPO` and `Supplier`. It is not stored, so it cannot go stale or diverge from the case. No migration, no new table. Customer-order data does not exist in the schema; that level returns `available: false` until a source exists ("not available (no model)"). A customer-order source needs its own model and is 2027. The location source is open decision D12.

### 2.9 FR-21 (U-10): Execution verification fields

Additive columns on `Execution` (`core/models/cases.py:346`; model owner Uday; compare logic Uday, or Nikhil's workflow app if the mitigation is approved).

| Field | Type | Notes |
|---|---|---|
| `verification_status` | CharField(10), choices `PENDING/VERIFIED/MISMATCH`, default `PENDING` | `VERIFIED` only after the read-back matches the approved change field by field; today only a Boolean `verified` is trusted and not stored |
| `verified_at` | DateTimeField, null | |
| `mismatch_details` | JSONField, null | list of `{field, expected, actual}`; null unless `MISMATCH`; no secrets |

Constraints: `CheckConstraint(verification_status != VERIFIED or verified_at is not null)`; `mismatch_details` required when `MISMATCH`. The existing `Status` values are not changed. The `Idempotency-Key` is the execution id; no new column. Setting `MISMATCH` writes audit `execution.mismatch`; no automatic correction.

### 2.10 FR-21 (U-11): `ReconciliationRun` and `ReconciliationItem` (owner: Uday's core)

| Model | Field | Type | Notes |
|---|---|---|---|
| `ReconciliationRun` | `id` | CharField(20) pk, `RCN-000001` | new `IdSequence` prefix (`RCN-`; `REC-` is already used for recommendations) |
| | `tenant` | FK `Tenant` | from `TenantOwned` |
| | `trigger` | CharField(10), `SCHEDULED/ON_DEMAND` | |
| | `started_at`, `finished_at` | DateTimeField, finished null | |
| | `checked_count`, `drift_count` | PositiveIntegerField | |
| | `status` | CharField(10), `RUNNING/COMPLETED/FAILED` | one `RUNNING` per tenant (partial unique) |
| | `requested_by` | FK `User`, null, SET_NULL | null for scheduled |
| `ReconciliationItem` | `run` | FK `ReconciliationRun`, CASCADE, related `items` | |
| | `tenant` | FK `Tenant` | |
| | `execution` | FK `Execution`, PROTECT | |
| | `kind` | CharField(22), `MISSING/PARTIAL/CHANGED_AFTER_WRITE` | |
| | `expected`, `actual` | JSONField | the compared PO fields |
| | `detected_at` | DateTimeField | |

Indexes: `(tenant, -started_at)` on the run; `(tenant, run, kind)` on the item. Append-only: runs and items are never edited after completion. The job only reads the ERP (through Boomi; Django never calls the mock ERP directly) and never corrects it.

### 2.8 Not stored (derived)

| Item | Where derived |
|---|---|
| My-work items | `GET /me/work-items` queries cases, stage requests, documents, alerts live |
| Document status VALID/EXPIRING/EXPIRED/MISSING | on read from `expires_on` (R-22 section 13) |
| ERP status staleness | on read from `ErpConnectionState.last_sync_at` |

## 3. Tenant settings additions (JSON, no migration)

| Key | Content | Owner |
|---|---|---|
| `risk_weights` (V2, replaces `risk_score.weights`) | five factor weights, each 0-100, sum 100; defaults per D11; change writes audit `risk_weights.updated` | Nikhil |
| `evidence_coverage_threshold` (V2) | 0-100; below it a score shows "insufficient evidence" (D10) | Nikhil |
| `risk_score.country_risk` | map ISO-2 to 0-100 | Nikhil |
| `outcome_tolerance` | `{delay_days, cost_pct}` | Nikhil |

Validated in `tenants/settings_schema.py` (Uday) and rejected or accepted by `PATCH /settings` like `risk_thresholds`.

## 4. Migration plan

| Order | Migration | App | Owner | Depends on |
|---|---|---|---|---|
| 1 | R-22 deltas (N-15, N-16, U-13, U-14) | core/tenants/accounts | Uday | sign-off of R-22 |
| 2 | `SupplierRiskScore`, `RiskAlert` | core | Uday | N-17 start |
| 3 | `RecommendationOutcome` | core | Uday | N-18 start |
| 4 | `SavedView` | accounts | Uday | R-24 start |
| 5 | `StageRequest` (FR-09 minimal fields incl. `documents_check`, `approval_ref`) | core | Uday | N-16 |
| 6 | `Execution` verification fields; `ReconciliationRun`, `ReconciliationItem` (FR-21) | core | Uday | U-10 start (fields), U-11 (models); fields go first because the verify step needs them |

Proposal: Uday batches 2-5 into one migration PR after the model fields are signed, to avoid five separate cross-stream requests. `IdSequence` prefixes added: `ALR`, `OUT`, `VW`, `SRQ`, `RCN`. Because FR-21 and FR-09 minimal are Must and FR-07 (`RecommendationOutcome`) and FR-10/11 (`SavedView`) are Should or cut candidates, migrations 2 (score part), 5 and 6 go first; 3 and 4 are batched only if the 10 Dec freeze keeps them.

## 5. Seed data changes (owner `data/` Nikhil; loader `load_seed` Uday)

| Seed | Change |
|---|---|
| Supplier history | 6 months of `SupplierRiskScore` rows for the 6-10 demo suppliers, with one supplier rising +18 in 30 days and one crossing HIGH, so the alerts have data on day one |
| Disruption history | enough past `DisruptionEvent` rows per supplier (180 days) to make the history factor non-trivial |
| Single source | at least 3 items with zero alternates, plus items with 1-2 alternates |
| Geography | `country_risk` map in tenant settings; suppliers in at least 3 countries |
| Outcomes | 8-12 past `RecommendationOutcome` rows (mixed MEASURED, PENDING, one UNMEASURABLE) with predicted vs actual for the accuracy KPI; actuals are clearly seed data |
| Alerts | 2 OPEN, 1 ACKNOWLEDGED, 1 RESOLVED |
| Saved views | one default view for `demo` procurement user on each of the three screens |
| Lifecycle | documents with expiry in 10, 25 and 40 days, one expired, one missing; one PENDING `StageRequest` |
| Settings | `risk_score.weights`, `outcome_tolerance`, plus R-22 `billing` and `erp_type` |
| Customer orders | none (not modelled; 2027) |
| Executions (FR-21) | one execution `VERIFIED`, one `MISMATCH` with `mismatch_details`, one `PENDING`; one `ReconciliationRun` with 2 drift items (`MISSING`, `CHANGED_AFTER_WRITE`) so the report has data on day one; a documented way to inject a mismatch in the mock ERP for the demo |
| Risk weights (FR-04) | tenant `risk_weights` default and `evidence_coverage_threshold`; one supplier with low coverage (shows "insufficient evidence") and one fully covered |
| Stage requests (FR-09) | one supplier with valid documents (move allowed), one with an invalid or expired document (move refused) |
| Kiosk judge user (NFR-10) | one read-only user (VIEWER role) on the demo tenant; password from host env `DEMO_USER_PASSWORD`-style variable, never in git |

Re-anchoring: seeds follow the existing `--as-of` convention so dates stay relative to the demo day. Reset script must truncate the new tables including `ReconciliationRun/Item` and restore the Execution verification fields (one-command reset under 2 min, NFR-07 and NFR-10).

## 6. Risks

| Risk | Mitigation |
|---|---|
| Five new tables in Uday's apps while he owns the serial Boomi chain (V2 adds two more plus Execution fields, about 16 h more for Uday) | single batched migration PR; Nikhil or Roop drafts field lists, Uday only reviews and runs migrations; Django-side verify and reconciliation logic could move to Nikhil's workflow app (needs both approvals) |
| Predicted cost and delay may be absent on some recommendations | outcome becomes `UNMEASURABLE` with reason; never defaulted to 0 |
| Seeded history looks invented | label as seed in the demo script and in `source` field of the outcome rows if the team agrees |
