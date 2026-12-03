# SupplyGuard AI - Shared Contracts (v0.1 DRAFT)

**Status:** draft - to be frozen as v1 by task **S-01** (target Day 2, 20 Nov).
**Rule:** after v1, any change needs a PR that edits this file, adds a changelog line (section 9) and tags the other two members. Code that crosses a stream boundary MUST follow this file.

Derived from LLD sections 16.1-16.7 in `docs/BRD_HLD_LLD.md`.

---

## 1. Conventions

- IDs: string, prefixed - `SUP-1008`, `PO-1001`, `EVT-000123`, `RC-000045`, `REC-...`, `APR-...`, `EXE-...`, and (R-22 draft) `DOC-000001`, `OFB-000001`, `INV-000001`.
- Timestamps: ISO-8601 UTC (`2026-12-02T10:15:00Z`).
- Money: `{ "amount": "420000.00", "currency": "INR" }` (decimal as string).
- Every request/response carries `X-Correlation-ID` (UUID v4). Django generates it if absent; Boomi must pass it through to every call and event.
- Tenant: **never** taken from body/query. Users -> JWT claim `tenant_id`. Boomi/system callers -> API credential mapped to a tenant (`X-Api-Key` -> tenant).
- Error body (all services):
  ```json
  { "error": { "code": "VALIDATION_ERROR", "message": "human readable", "details": {}, "correlation_id": "uuid" } }
  ```
  Codes: `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409, e.g. invalid state transition / duplicate), `BUSINESS_RULE` (422), `DOWNSTREAM_ERROR` (502), `DOWNSTREAM_TIMEOUT` (504).

## 2. Roles (RBAC)

| Role | Can |
|---|---|
| `ADMIN` | Tenant settings, users, thresholds, integrations, everything below |
| `PROCUREMENT_MANAGER` | View all, approve/reject/request-change, request retry |
| `OPS_MANAGER` | View all, run what-if, cannot approve |
| `VIEWER` | Read-only |
| `SYSTEM` (API key) | Event intake + Boomi callbacks only |

The R-22 role-matrix keys (sections 12-15) extend this table:
- every user role, `VIEWER` included, may edit its own profile (`me.write`)
- `PROCUREMENT_MANAGER` (and `ADMIN`) may write offboardings (`lifecycle.write`)
- all user roles may read ERP status (`erp.status.read`)
- the AI governance and billing routes are `ADMIN` only

## 3. Canonical disruption event (Event Streams topic `supplier.disruption`, and `POST /api/v1/events/disruptions`)

```json
{
  "event_id": "EVT-000123",
  "tenant_id": "TEN-ACME",
  "supplier_id": "SUP-1008",
  "event_type": "FACTORY_OUTAGE",
  "severity": "HIGH",
  "event_time": "2026-12-02T10:15:00Z",
  "expected_duration_hours": 48,
  "description": "Line 2 fire, production halted",
  "source_system": "supplier-portal",
  "correlation_id": "6f1c..."
}
```
- `event_type`: `FACTORY_OUTAGE | SHIPMENT_DELAY | QUALITY_HOLD | CAPACITY_REDUCTION | LOGISTICS_DISRUPTION`
- `severity`: `LOW | MEDIUM | HIGH | CRITICAL`
- `tenant_id` in the payload is informational only; the trusted value comes from the credential and they must match, else 403.
- Duplicate `event_id` -> `200` with the existing `correlation_id` and `risk_case_id` (no new case).

Other topics: `shipment.delay` (same shape, `event_type=SHIPMENT_DELAY`, plus `shipment_id`, `po_id`), `recovery.status` (`{risk_case_id, execution_id, status, correlation_id, time}`).

## 4. Django REST API (`/api/v1`, JSON, JWT unless noted)

| Method & path | Owner | Notes |
|---|---|---|
| `POST /auth/token`, `POST /auth/refresh` | Uday | simplejwt; claims: `user_id`, `tenant_id`, `role` |
| `GET /me` | Uday | user + tenant + role |
| `GET /suppliers?status=&risk_level=&search=` | Roop | paginated `{count,next,previous,results}` |
| `GET /suppliers/{id}` | Roop | profile + KPIs + disruption history |
| `GET /dashboard/summary` | Roop | counts for Executive Overview |
| `GET /risk-cases?status=&severity=&from=&to=` | Roop | list |
| `GET /risk-cases/{id}` | Roop | event, affected POs, analysis, recommendations, approvals, executions, timeline |
| `POST /events/disruptions` | Uday | `SYSTEM` or `ADMIN`; returns `202 {event_id, correlation_id, status:"RECEIVED"}` |
| `POST /demo/simulate-disruption` | Uday | `ADMIN`; builds a canonical event from a scenario name and runs the same path as above |
| `POST /internal/risk-cases` | Uday (endpoint) + Nikhil (engine) | `SYSTEM` (Boomi callback) - posts ERP snapshot; Django runs impact engine, creates RiskCase + AffectedPO. Response also carries `agents_allowed` (R-22, section 12) |
| `POST /internal/risk-cases/{id}/analysis` | Nikhil | `SYSTEM` - agent output; validated by N-07 before persisting. Body gains `agent` (`RISK_ANALYST` / `RECOVERY_PLANNER`, one callback per agent) and optional `usage {tokens_in, tokens_out, latency_ms}` (R-22, section 12) |
| `POST /risk-cases/{id}/what-if` and `POST /what-if` | Nikhil | no persistence; returns estimate + assumptions |
| `POST /recommendations/{id}/decision` | Nikhil | `PROCUREMENT_MANAGER`; body `{decision: APPROVE|REJECT|REQUEST_CHANGES, comments}` |
| `POST /internal/executions/{id}/result` | Uday | `SYSTEM` - Boomi reports ERP write result |
| `POST /executions/{id}/retry` | Uday | `PROCUREMENT_MANAGER`; only if `EXECUTION_FAILED` and error is retryable |
| `GET /integrations/status` | Uday | connection health for Integration Center |
| `GET /audit?entity_type=&action=&from=&to=&correlation_id=` | Uday | tenant-scoped |
| `GET/PATCH /settings` , `GET/POST /users` | Uday | `ADMIN`; thresholds live here |

OpenAPI is generated by drf-spectacular at `/api/schema/` and is the machine-readable version of this table. Frontend types are generated from it.

## 5. Mock ERP API (Nikhil, `mock-erp/`, called only by Boomi)

| Method & path | Purpose |
|---|---|
| `GET /erp/suppliers/{id}` | supplier master |
| `GET /erp/purchase-orders?supplier_id=&status=OPEN` | open POs (lines: item_id, qty, due_date, unit_price) |
| `GET /erp/inventory?item_id=` | on_hand, reserved, safety_stock per location |
| `GET /erp/alternate-suppliers?item_id=` | qualified alternates with lead_time_days, unit_price, capacity |
| `PATCH /erp/purchase-orders/{id}` | header `Idempotency-Key` required; change `expected_date` / `supplier_id` / split qty |
| `POST /erp/_chaos` | test only: `{mode: "timeout"|"500"|"off"}` for TC-08 |

## 6. AI agent contracts (Nikhil; JSON Schemas live in `ai/schemas/`)

**Supplier Risk Analyst -> `risk_analysis.schema.json`**
```json
{
  "risk_case_id": "RC-000045",
  "risk_level": "CRITICAL",
  "risk_score": 92,
  "summary": "one paragraph",
  "affected_entities": [{"type": "PO", "id": "PO-1001"}],
  "evidence": [{"source": "ERP", "entity": "PO-1001", "field": "expected_date", "value": "2026-12-03"}],
  "facts": ["..."],
  "estimates": [{"statement": "...", "basis": "..."}],
  "assumptions": ["..."],
  "missing_data": ["supplier capacity not provided"],
  "confidence": "MEDIUM"
}
```
**Recovery Planning Agent -> `recovery_plan.schema.json`**
```json
{
  "risk_case_id": "RC-000045",
  "options": [{
    "rank": 1,
    "option_type": "ALTERNATE_SUPPLIER",
    "proposed_action": {"po_id": "PO-1001", "change": {"supplier_id": "SUP-2001", "qty": 400}},
    "action_steps": ["..."],
    "estimated_lead_time_days": 2,
    "estimated_cost_delta": {"amount": "33600.00", "currency": "INR"},
    "trade_offs": ["..."],
    "evidence": [{"source": "ERP", "entity": "SUP-2001", "field": "unit_price", "value": "84.00"}],
    "assumptions": ["..."],
    "data_gaps": []
  }],
  "no_viable_option_reason": null
}
```
- `option_type`: `ALTERNATE_SUPPLIER | INVENTORY_TRANSFER | REVISED_SCHEDULE | SPLIT_ORDER`
- If no option is supported by data: `options: []` and `no_viable_option_reason` set (TC-05).
- Validator (N-07) rejects any option whose referenced IDs/quantities/prices do not exist in the ERP snapshot.

## 7. RiskCase state machine (Nikhil owns transitions, everybody uses it)

```
RECEIVED -> ANALYZING -> RECOMMENDATION_READY -> PENDING_APPROVAL -> APPROVED -> EXECUTING -> RECOVERED -> CLOSED
                                                      |                              |
                                                      v                              v
                                                  REJECTED -> (ANALYZING | CLOSED)   EXECUTION_FAILED -> (EXECUTING via retry | CLOSED)
```
Only `apps.workflow.services.transition(case, to_state, actor)` may change state. It writes an AuditEvent every time. Invalid transition -> `409 CONFLICT`.

## 8. Fallbacks (if a Boomi service is unavailable - decided in U-01)

| Missing | Fallback (same contracts) |
|---|---|
| Event Streams | Boomi process triggered directly by API Management endpoint |
| Agentstudio / Agent Garden | Django `apps.intelligence.agents` calls Claude API (claude-sonnet-5-5) with the same JSON schemas; still labelled "AI agent" honestly |
| Flow | Approval only in SaaS Approval Center; Boomi execution triggered by Django after decision |
| API Management | Boomi Web Services Server listener with basic auth |
| Data Hub | Skip (optional) |

## 9. Changelog
| Version | Date | Who | Change |
|---|---|---|---|
| 0.1 | 2026-11-19 | Roop (via Claude) | Initial draft from LLD |
| 0.2 | 2026-11-19 | Roop (via Claude) | Owners re-assigned by role: UI read endpoints -> Roop (`apps/portal`), event intake/execution/integrations -> Uday, mock ERP -> Nikhil. No shape changes. |
| 0.3 | 2026-11-23 | Uday (via Claude) | DRAFT: added section 10 (Entities: model field names). D-10.1 approved in principle by Roop and Nikhil; the table is to be approved in the U-03 PR. Opus-reviewed. Section 7 transitions PENDING_APPROVAL -> ANALYZING and RECOMMENDATION_READY -> CLOSED (approved by Nikhil) are applied at the S-01 freeze. No existing shape changed. |
| 0.4 | 2026-11-23 | Uday (via Claude) | DRAFT: Tenant `settings.risk_thresholds` gains optional `exposure_full_scale` (number > 0, default 500000, per-tenant currency; requested and approved by Nikhil for N-04). Section 10 point 7 agreed by Nikhil: `transition()` (N-10) is the only writer of `RiskCase.status` (`select_for_update` + `status_change_allowed()`, `save(update_fields=...)`, never `.update(status=...)`); CHANGES_REQUESTED -> ANALYZING raises `analysis_round`; N-07 writes one `AgentRun` per call and flags rejected options with `unsupported`. Additive only. Needs Roop's ack. |
| 0.5 | 2026-12-03 | Roop (via Claude) | DRAFT (R-22, revised after two strict reviews): added sections 11-16 for the screens that run on MSW only: AI governance (`/admin/ai-usage`, `/admin/ai-limits`, `/admin/ai-capabilities` + pause/resume; logic N-15), billing (`/admin/billing`; R-21), Supplier Lifecycle (`/lifecycle/*`; N-16), ERP status (`/integrations/erp-status`, new key `erp.status.read` for all user roles; R-21 + U-14), profile (`PATCH /me`, plus additive fields on `GET /me`; U-13). Section 2 notes the new role-matrix keys. Additive `agent` (one callback per agent) and optional `usage` on `POST /internal/risk-cases/{id}/analysis`, and additive `agents_allowed` in the `POST /internal/risk-cases` response, which N-08 must honour (section 4 rows). `POST /internal/risk-cases/{id}/analysis` answers 409 for a capability that is not ACTIVE. These two guards apply only to the N-08 Boomi-native path; every Django-orchestrated run (any `AGENT_BACKEND`) uses the `_step` check. RiskCase gains `analysis_refused_capability`, so each refusal is counted once. Additive model deltas at the end of section 10: AgentRun usage fields, AiUsageDaily, AiCapabilityState, AiLimits, `Tenant.settings.billing` (seed/superuser only, rejected by `PATCH /settings`), User `phone`/`job_title`/`notifications` plus case-insensitive per-tenant email uniqueness, Tenant `erp_type`/`erp_display_name`, ErpConnectionState. Models and migrations are in Uday's `core`/`tenants`/`accounts` apps; the logic is Nikhil's. New id prefixes `DOC-`, `OFB-`, `INV-`. Only the two LLM agents are metered. `GET /agents` is superseded by `/admin/ai-capabilities`. No existing field changed; the frontend changes are listed in section 16. Pending sign-off: Nikhil, Uday. |

## 10. Entities (Django models) - DRAFT 0.3, added by U-03, table approval pending in the U-03 PR
Rule from S-01 (D-10.1, approved by Roop and Nikhil 2026-11-23): where a field appears in an API response the API name wins (sections 3-6, else `frontend/src/api/types.ts`); otherwise the LLD 16.1 name. Fields below are **model field names**; where the API shows a different name it is written `-> api_name`. Derived values are computed in the API and never stored. Reviewed by the opus reviewer on 2026-11-23 (3 blockers fixed in this version).

**Structure and rules**
- Apps (all in Uday's stream; Nikhil's `workflow` / `intelligence` hold logic, not tables): `tenants` = Tenant; `accounts` = User; `core` = everything else; `audit` = AuditEvent.
- `TenantOwned` (abstract, `apps.core`): `tenant` FK (PROTECT) and `created_at`. **Tenant-owned:** every model except `Tenant`, `User` (nullable `tenant` for superusers only), `AuditEvent` (nullable `tenant`) and `IdSequence`.
- **Same-tenant guard:** `TenantOwned.save()` checks that every FK target has the same `tenant_id` as the row (for `Approval.decided_by` this is `User.tenant`). Child rows (line, AffectedPO, Recommendation, Approval, Execution, AgentRun) copy `tenant` from their parent when unset; a mismatch raises. `bulk_create` and `QuerySet.update` skip this, so a caller that uses them must check itself. One test iterates over every tenant-owned model. Lookups by an external id are always `(tenant, id)`, e.g. `DisruptionEvent.objects.get(tenant=t, event_id=x)`; "exists in another tenant" answers exactly like "not found".
- **Ids.** ERP-originated records (Supplier, PurchaseOrder, Shipment) have a surrogate primary key and a business id `erp_id` with `UniqueConstraint(tenant, erp_id)`; the API shows `id` = `erp_id` (`SUP-1001`). The same id in two tenants is therefore legal and can never overwrite or reveal another tenant's row. The externally supplied `event_id` is likewise unique per tenant. System-generated ids (`RC-`, `REC-`, `APR-`, `EXE-`) are string primary keys from `IdSequence` (global counter: ids are not contiguous and one tenant could infer another's case volume, accepted for v1). `User` keeps its integer pk; the API shows `id` as `USR-<n>` through one helper that formats and parses it; the JWT `user_id` claim is the integer.
- Money: `DecimalField(14, 2)` plus a 3-letter currency column, serialised as `{amount, currency}`. Prices that come from snapshots (`unit_price`) are `Decimal(14, 4)`; everything else rounds half-up to 2 dp on write (D-1.2). Never `float`.
- Statuses and enums are `CharField` with choices. Ids are not regex-enforced in the database (the patterns in `ai/schemas/common.schema.json` stay the validation rule). Every list model has a `Meta.ordering` that makes pagination stable.

| Model | Fields (type, notes) |
|---|---|
| **Tenant** (`tenants`) | `id` (pk, `TEN-ACME`), `name`, `status` (ACTIVE / INACTIVE), `currency`, `locations` (JSON list, e.g. `DC-PUNE`), `settings` (JSON: `risk_thresholds{medium,high,critical,exposure_full_scale}` (`exposure_full_scale` optional, number > 0, in the tenant currency, default 500000 when absent; read by the N-04 impact engine), `max_cost_increase_pct`, `require_qualified_alternates`; shape validated by the loader now and by U-04), `created_at` (`default=now`, **not** `auto_now_add`, so the seed value is kept) |
| **User** (`accounts`, extends AbstractUser) | existing `username` (globally unique), `email`, `password`, `is_active`; **add** `tenant` FK, `role` (ADMIN / PROCUREMENT_MANAGER / OPS_MANAGER / VIEWER, default VIEWER), `name` (`get_full_name()` returns it). `CheckConstraint(condition=Q(is_superuser=True) \| Q(tenant__isnull=False), name="user_tenant_unless_superuser")`. The admin add-user form includes `tenant` and `role`. `SYSTEM` is not a user (API keys are a U-04 table). Login body `{username, password}`; `/me` is flat `{id, email, name, role, tenant{id,name}}`. U-04: a user with no tenant, or whose tenant is INACTIVE, gets 403 on every tenant API. Migration 0002 depends on `tenants.0001`; existing non-superuser dev users need `docker compose down -v` |
| **Supplier** (`core`) | `erp_id`, `name`, `tax_id` (indexed, **not** unique: the seed has deliberate duplicates), `category`, `city`, `country` (ISO-2), `status` (ACTIVE / ON_HOLD / INACTIVE), `risk_level` (LOW / MEDIUM / HIGH / CRITICAL), `on_time_delivery_pct` (Decimal 5,2), `quality_score` (Decimal 3,1, scale 0-5), `capacity_per_week` (null = unknown), `contact_email`. Index (tenant, status). Not stored: `disruption_history`, KPIs, `open_po_count`, supplier `risk_score` (no task writes it; the API returns null until N-04 defines one) |
| **PurchaseOrder** | `erp_id`, `supplier` FK, `order_date`, `expected_date` (date; equals the latest line `due_date`), `status` (OPEN / RECEIVED / CANCELLED), `amount` + `currency`. Indexes (tenant, status), (tenant, supplier). Django's PO tables are a **seed-time read model** for the dashboard and supplier pages, refreshed by `load_seed`; after an ERP write (TC-07, SPLIT) they are stale until refreshed (whether the execution-result endpoint applies the verified PO is decided in U-10) |
| **PurchaseOrderLine** | `po` FK, `line_no`, `item_id`, `item_name`, `qty`, `due_date`, `unit_price` (Decimal 14,4). Unique (po, line_no). Index (tenant, item_id). Currency = the PO currency |
| **Inventory** | `item_id`, `item_name`, `location_id`, `on_hand`, `reserved`, `safety_stock`, `daily_demand`. Unique (tenant, item_id, location_id) |
| **Shipment** | `erp_id`, `po` FK, `carrier`, `status` (IN_TRANSIT / DELIVERED / CANCELLED; "active" = IN_TRANSIT), `origin`, `destination_location_id`, `departed_at` (datetime), `eta` (**date**). No supplier column (use `po.supplier`). Stored because the dashboard counts active shipments |
| **DisruptionEvent** | surrogate pk; `event_id` (unique per tenant), `supplier_erp_id` (text copy of the payload `supplier_id`; renamed to avoid clashing with the FK column), `supplier` FK (null; set only after a tenant-filtered lookup, so null for an unknown or foreign supplier), `event_type` (5 values, s3), `severity` (4 values), `event_time`, `expected_duration_hours` (Decimal 8,2, null), `description`, `source_system`, `correlation_id` (UUID, indexed), `shipment_id` / `po_id` (text, null; `shipment.delay` only), `needs_data_correction` (bool), `publish_status` (RECEIVED / PUBLISHED / PUBLISH_FAILED, for U-06 and U-11). Indexes (tenant, supplier), (tenant, event_time). Unknown supplier (TC-02) and another tenant's supplier answer identically to the caller; the difference is only in the audit row. Per U-06, TC-02 stores the event flagged and creates no RiskCase |
| **RiskCase** | `id` (pk `RC-000045`), `event` OneToOne, `supplier` FK (null, copied from the event), `status` (the 10 states of s7; **guarded**: see below), `risk_level` (-> `severity` in the provisional frontend types; `?severity=` filters this column), `risk_score` (0-100, the impact engine's value; the agent's value is inside `analysis`), `title`, `impact_summary`, `exposure_amount` + `currency` (-> `exposure`), `analysis_round` (int, default 1), `snapshot` (JSON, the `POST /internal/risk-cases` body as received, money strings unchanged), `snapshot_captured_at`, `impact` (JSON, the full N-04 output incl. per-location coverage and `total_exposure`), `data_quality_flags` (JSON list), `analysis` (JSON, the current validated analysis), `no_viable_option_reason` (null), `recovered_at` (null; set by `transition()` on RECOVERED), `correlation_id`, `updated_at`. Indexes (tenant, status), (tenant, created_at); ordering `-created_at, -id`. Derived: `affected_po_count`, `supplier_name` |
| **AgentRun** | `risk_case` FK, `agent` (RISK_ANALYST / RECOVERY_PLANNER), `round`, `raw` (JSON, the unmodified agent output), `valid` (bool), `validation_errors` (JSON), `created_at`. One row per agent call, append-only: an existing row cannot be re-saved with changes (AC-07: raw output stored) |
| **AffectedPO** | `risk_case` FK, `po_id` (text; the snapshot is the source of truth), `item_id`, `item_name`, `affected_qty` (PositiveInteger; -> `qty`), `estimated_delay_days` (Decimal 7,2; -> `days_late_estimate`), `exposure_amount` + `currency` (-> `value`), `due_date` (date), `inventory_coverage_days` (Decimal 9,2, null; -> `stock_cover_days`), `shortage` (bool). One row per PO line: unique (risk_case, po_id, item_id); N-04 aggregates if a PO repeats an item |
| **Recommendation** | `id` (pk `REC-000101`), `risk_case` FK, `round`, `rank`, `option_type` (4 values, s6), `proposed_action` (JSON), `action_steps`, `trade_offs`, `evidence`, `assumptions`, `data_gaps` (JSON lists), `estimated_lead_time_days` (null), `estimated_cost_delta` + `currency` (null), `status` (PENDING / APPROVED / REJECTED / CHANGES_REQUESTED; set by the workflow app), `unsupported` (bool) and `unsupported_reasons` (JSON list, why N-07 rejected it). Unique (risk_case, round, rank). `CheckConstraint`: not (`unsupported` and `status = APPROVED`). Decisions are accepted only for `round == risk_case.analysis_round`. Index (tenant, status) |
| **Approval** | `id` (pk `APR-...`), `risk_case` FK (denormalised), `round`, `recommendation` FK, `decided_by` FK -> User (LLD `approver_id`), `decision` (APPROVE / REJECT / REQUEST_CHANGES), `comments`, `decided_at` (LLD `decision_time`). Partial unique (risk_case, round) where `decision = APPROVE`: at most one approval per round, so no double ERP write. **Immutable after insert** (a recorded decision cannot be re-saved as another one), and an `unsupported` recommendation cannot be approved. The admin shows Approval, Execution, AgentRun, Recommendation and IdSequence read-only: workflow records are only written by the workflow code |
| **Execution** | `id` (pk `EXE-...`, also the ERP `Idempotency-Key`), `approval` OneToOne (`save()` raises unless `approval.decision == APPROVE`), `status` (PENDING / RUNNING / SUCCEEDED / FAILED), `retry_count` (retries requested by a user; Boomi's internal attempts within one run do not count), `error_class` (VALIDATION / AUTH / BUSINESS / TRANSIENT / DOWNSTREAM, null), `error` (sanitised text, null), `target_system`, `request_payload` (JSON, the exact change sent), `response_status` (null), `response_payload` (JSON, sanitised, null), `started_at` (null), `finished_at` (null). Derived: `retryable = status == FAILED and error_class in (TRANSIENT, DOWNSTREAM) and retry_count < EXECUTION_MAX_RETRIES` (setting, default 3); `recommendation` via the approval. Index (tenant, status) |
| **AuditEvent** (`audit`) | surrogate pk; `tenant` FK (**nullable**: superuser actions and unknown-key attempts have none; `GET /audit` never returns null-tenant rows), `timestamp`, `actor` (text: `USR-<n>`, `SYSTEM` or an external source; not an FK so the log outlives users), `action`, `entity_type`, `entity_id`, `correlation_id` (null), `data` (JSON detail). **Append-only in the model**: `save()` on an existing pk raises, `delete()` raises, the admin has no change or delete rights (U-05). Indexes (tenant, timestamp), (tenant, entity_type, entity_id), (tenant, correlation_id); ordering `-timestamp, -id` |
| **IdSequence** (`core`, internal) | `prefix` (pk), `last_value`; rows for `RC`, `REC`, `APR`, `EXE` (and, R-22 draft, `DOC`, `OFB`, `INV`, width 6) are created by a data migration; `next_id(prefix, width)` runs inside `transaction.atomic()` with `select_for_update` (a no-op on SQLite, so concurrency is not covered by the SQLite test run) |

**RiskCase.status is guarded.** `status` may only change inside `apps.workflow.services.transition()`: the model remembers the loaded value, `save()` raises if `status` changed without the `status_change_allowed()` context manager (which only `transition()` uses), the manager's `update()` rejects a `status` keyword, and the admin shows it read-only. `transition()` locks the case with `select_for_update`. **Needs Nikhil's agreement** (open point 7), because `transition()` is his function and must use the hook.

**Not stored in Django:** alternate suppliers (the ERP is the source and the stored `snapshot` embeds them; add a table only if a Django reader appears), supplier `disruption_history`, KPIs and counts (computed), `retryable`.

**Seed loader (`manage.py load_seed [--data-dir PATH] [--demo-users]`):** one `transaction.atomic`, in order tenants, suppliers, purchase orders + lines, inventory, shipments. Idempotent: get the row by `(tenant, erp_id)` or natural key and update in place; never `update_or_create` on a key that ignores the tenant; abort if a row would change tenant. Lines upsert on (po, line_no) and lines missing from the seed are deleted; POs are never deleted. Renames: `tenant_name` -> `name`, `supplier_id` / `po_id` / `shipment_id` -> `erp_id`. Skips `disruption_history` and `alternate_suppliers.json`. Money via `Decimal(str)`; checks line currency = PO currency = tenant currency, `amount` = sum of `qty x unit_price`, `expected_date` = latest line `due_date`, `location_id` in the tenant's `locations`, `shipment.po` and `shipment.supplier_id == po.supplier` in the same tenant; fails loudly on any mismatch; the loaded totals for tenants, suppliers, purchase orders, inventory and shipments are compared with `manifest.json` (2 / 100 / 500 / 187 / 20); the line total (806) is only reported, because the manifest has no line count. Inside Docker the `data/` folder is mounted read-only at `/data`, so `docker compose exec backend python manage.py load_seed` works without options. No users by default. `--demo-users` creates one admin / procurement / viewer per tenant (usernames per tenant, e.g. `acme.admin`), takes the password only from `DEMO_USER_PASSWORD` (validated, never logged, existing passwords not reset). `--data-dir` loads the re-anchored `--as-of` seed (same ids, new dates, updated in place).

**Names that differ from the provisional frontend types** (Roop maps them in R-02; the left name is the model/API name): `risk_level` (not `severity`; the `?severity=` filter applies to it), `exposure_amount` (not `exposure`) on cases, `affected_qty` / `estimated_delay_days` / `exposure_amount` / `inventory_coverage_days` (not `qty` / `days_late_estimate` / `value` / `stock_cover_days`) on affected POs, `timestamp` (not `at`) on audit events. `decided_by` / `decided_at` are kept. **No Django source:** the UI's supplier `quality_pass_pct` (the seed has `quality_score` on a 0-5 scale), `avg_lead_time_days` and supplier `risk_score`: rename the field or accept null; nothing is invented.

**Open points for the approvers in the U-03 PR**
1. ERP ids are tenant-scoped business keys (`erp_id`), not global primary keys. (Reviewer change; confirm.)
2. `AlternateSupplier` is not stored; `Shipment` is. The full ERP snapshot is stored on the case instead.
3. `User` keeps its integer pk and exposes `USR-<n>`.
4. Recommendation `unsupported` is a flag plus reasons, not a status (Nikhil: the N-07 text in `tasks/NIKHIL.md` still says `status=UNSUPPORTED`).
5. `EXECUTION_MAX_RETRIES` default 3, counting user-requested retries, paired with `error_class`.
6. **Roop:** please confirm the AffectedPO and exposure names above (they come from the agent input schema, which is only part of CONTRACTS once D-6.1 is approved) and the three supplier gaps.
7. **Nikhil:** `RiskCase.status` guard and the re-analysis fields (`analysis_round`, `Recommendation.round`, `AgentRun`) change how `transition()` and N-07 write; also the pending transitions `PENDING_APPROVAL -> ANALYZING` and `RECOMMENDATION_READY -> CLOSED` land in section 7 at the S-01 freeze.

**R-22 deltas (DRAFT 0.5, pending sign-off: Nikhil, Uday).** These are proposed names: Uday writes the models and migrations in `core` / `tenants`, and Nikhil (N-15, N-16) owns the logic. They are additive; no existing column changes.
- **AgentRun** gains:
  - `tokens_in`, `tokens_out`, `latency_ms`: integers, null
  - `cost` (Decimal 14,2, null) + `currency`
  - `cost` = `round_half_up((tokens_in + tokens_out) / 1000) x rate_per_credit`. It is informational only; aggregates recompute from tokens (section 12).
- **AiUsageDaily**: `date`, `capability` (`RISK_ANALYST` / `RECOVERY_PLANNER`), `runs`, `tokens_in`, `tokens_out`, `latency_ms_sum`, `latency_runs`, `blocked_runs`.
  - Unique (tenant, date, capability).
  - Updated in the same transaction as the AgentRun or refusal it counts.
- **RiskCase** gains `analysis_refused_capability` (`RISK_ANALYST` / `RECOVERY_PLANNER`, null). It marks a case whose analysis was refused for that capability, so each refusal is counted once (section 12).
- **AiCapabilityState**: `capability`, `state` (`ACTIVE` / `PAUSED` / `BLOCKED`), `blocked_reason` (JSON, null), `exempt_until` (null), `exempt_limit` (`daily_token_cap` / `monthly_token_cap` / `monthly_cost_cap`, null), `last_run_at` (null).
  - Unique (tenant, capability).
  - Rows for both capabilities are created per tenant.
- **AiLimits**: `tenant` OneToOne, `defaults` (JSON), `overrides` (JSON). If a tenant has no row, the defaults are:
  - all caps 0 (disabled)
  - alert 80, stop 100
  - `HARD_STOP`
- **Tenant.settings** gains `billing`: `plan_name`, `monthly_fee` (decimal string), `included_credits` (int) and `rate_per_credit` (decimal string), all in the tenant currency. It is validated like `risk_thresholds`.
  - It is set only by the seed (`load_seed`) or a superuser.
  - `PATCH /settings` answers `400 VALIDATION_ERROR` when the body contains `billing`.
  - `GET /settings` returns it read-only to `ADMIN`.
- **User** (`accounts`, U-13) gains:
  - `phone` (max 32) and `job_title` (max 100), both default `""`
  - `notifications` (JSON, default `{critical_risk_email: true, approval_requests: true, weekly_digest: false}`)
  - a case-insensitive unique email per tenant: `UniqueConstraint(Lower("email"), "tenant")`, excluding empty email

  `PATCH /me` and `POST /users` both map a clash to `409 CONFLICT` with `details.email`.
- **Tenant** (U-14) gains `erp_type` (`MOCK` / `SAP`, default `MOCK`) and `erp_display_name` (default `Mock ERP`).
- **ErpConnectionState** (`core`, U-14), tenant OneToOne:
  - `health` (`CONNECTED` / `DEGRADED` / `DOWN` / `UNKNOWN`)
  - `last_sync_at` (null): the last successful Boomi-reported ERP round trip
  - `last_error` (sanitised text, null)
  - `latency_ms` (null)
  - `updated_at`

  It is written only from Boomi-reported results (the execution-result callback and Boomi connection status). Django never calls the ERP or mock-erp.
- **Lifecycle** (N-16 data model, in `core`): supplier stage history, documents (`DOC-`), offboardings (`OFB-`). The shape is in section 13.

## 11. New screens: shared rules (DRAFT 0.5, R-22, pending sign-off: Nikhil, Uday)
Sections 11-16 add the endpoints that the merged screens call today only through MSW:
- R-14 Profile
- R-15 Supplier Lifecycle
- R-16 AI Usage & Billing
- R-17 capability state
- R-18 ERP status

Field names come from the frontend types. Where a mock broke a rule of sections 1-10, or the team decided otherwise in the R-22 review, this contract wins and the frontend change is listed in section 16.

Rules for every route in sections 12-15:
- **Transport:** all paths are under `/api/v1`, JWT only. `SYSTEM` (API key) is refused (403).
- **Tenant:** comes from the JWT claim only. No path, query or body field selects a tenant.
- **Ids in the path:** every lookup is `(tenant, id)`. Another tenant's id answers `404 NOT_FOUND`, exactly like an unknown id.
- **Ids in a body:** an id referenced in a body (for example `supplier_id`) that is unknown or belongs to another tenant answers `400 VALIDATION_ERROR` with that field in `details`, again identical for both cases.
- **Errors:** use the envelope and codes of section 1. `400 VALIDATION_ERROR` puts field errors in `details` DRF-style, `{"field": ["message"]}`, nested for nested bodies. Unknown body fields are rejected with `400` unless a section says otherwise.
- **Money:** follows section 1, `{ "amount": "<decimal string>", "currency": "<tenant currency>" }`, rounded half-up to 2 dp (D-1.2). The currency is always the tenant's `currency` (section 10), never a hard-coded `INR`. The one exception is `blocked_reason` in section 12, which uses plain numbers plus `unit` and `currency`. Token, run and latency counts are plain integers.
- **Pagination:** paginated lists use the section 4 envelope `{count, next, previous, results}` with `?page=` and `?page_size=` (default 25, max 100). Lists without that note return a plain JSON value.
- **Dates:** dates are `YYYY-MM-DD`, months are `YYYY-MM`, and timestamps are ISO-8601 UTC (section 1). "Today" and "this month" are UTC.
- **Enums:** upper case, like sections 3-10.
- **Audit:** audit rows follow section 10 `AuditEvent`, with `action` in the existing dotted lower-case style (e.g. `settings.updated`) and an explicit `entity_type` / `entity_id`. A no-op request writes no audit row.
- **Roles:** role-matrix keys (`backend/apps/accounts/permissions.py`, `ROLE_MATRIX`) are proposed in brackets. The matrix stays the single place where roles are decided.

## 12. AI governance (logic owner Nikhil, N-15; models in Uday's `core` app; billing endpoint owner Roop, R-21)
**Capabilities.** Only the LLM agents are metered, so there are exactly two. The keys are the same values as `AgentRun.agent` (section 10). What-if (N-11) and the evidence check (N-07) are deterministic code: they are not capabilities and are never metered or blocked.

| `key` | `name` |
|---|---|
| `RISK_ANALYST` | Risk Analyst |
| `RECOVERY_PLANNER` | Recovery Planner |

**Credits and cost (one rule for ai-usage, ai-limits and billing).** All examples in this section assume a tenant currency of INR, `rate_per_credit` 2.50, and today = 2026-12-03 (UTC).
- `credits = tokens / 1000`, rounded ROUND_HALF_UP to an integer (D-1.2).
- The rounding is applied to the **summed** tokens of the row being shown: a day, a capability over the range, the range total, or the month. Per-run credits are never summed.
- `cost = credits x rate_per_credit`, in the tenant currency. `rate_per_credit` comes from the tenant's billing settings (section 10 deltas, above).
- Because each figure is rounded from its own token sum, a total can differ from the sum of its rows by rounding. Totals are always computed from tokens.
- Provider (USD) pricing is internal and never exposed.

| Method & path | Owner | Roles | Notes |
|---|---|---|---|
| `GET /admin/ai-usage?from=&to=` | Nikhil (N-15) | `ADMIN` [`ai.usage.read`] | usage for a date range |
| `GET /admin/ai-limits` | Nikhil (N-15) | `ADMIN` [`ai.limits.read`] | limits + current consumption |
| `PUT /admin/ai-limits` | Nikhil (N-15) | `ADMIN` [`ai.limits.write`] | replaces the limits; returns the GET shape |
| `GET /admin/ai-capabilities` | Nikhil (N-15) | `ADMIN` [`ai.capabilities.read`] | plain array, not paginated |
| `POST /admin/ai-capabilities/{key}/pause` | Nikhil (N-15) | `ADMIN` [`ai.capabilities.write`] | `ACTIVE -> PAUSED` |
| `POST /admin/ai-capabilities/{key}/resume` | Nikhil (N-15) | `ADMIN` [`ai.capabilities.write`] | `PAUSED -> ACTIVE`, and `BLOCKED -> ACTIVE` (the admin approval) |
| `GET /admin/billing` | Roop (R-21) | `ADMIN` [`billing.read`] | read-only |

Every route is ADMIN only, **including GET**. `PROCUREMENT_MANAGER`, `OPS_MANAGER` and `VIEWER` get `403 FORBIDDEN`; a missing or expired token gets `401 UNAUTHENTICATED`.

**`GET /admin/ai-usage?from=YYYY-MM-DD&to=YYYY-MM-DD`**
- `from` and `to` are required, inclusive, UTC dates. `from <= to`, and the range is at most 366 days. Otherwise the call answers `400 VALIDATION_ERROR` with `details.from` / `details.to`.
- Response:
  ```json
  {
    "from": "2026-11-04", "to": "2026-12-03", "currency": "INR",
    "days": [{ "date": "2026-11-04", "tokens": { "RISK_ANALYST": 52000, "RECOVERY_PLANNER": 0 } }],
    "by_capability": [{
      "capability": "RISK_ANALYST", "name": "Risk Analyst", "runs": 36,
      "tokens_in": 1834560, "tokens_out": 713440, "avg_latency_ms": 3210,
      "cost": { "amount": "6370.00", "currency": "INR" }, "blocked_runs": 1
    }],
    "totals": { "credits_used": 4284, "tokens": 4283500, "runs": 980, "cost": { "amount": "10710.00", "currency": "INR" }, "blocked_runs": 2 },
    "month_to_date": { "tokens": 1500000, "cost": { "amount": "3750.00", "currency": "INR" } }
  }
  ```
- `days` has one entry for every date in the range, in ascending order. Every entry's `tokens` has both capability keys, with 0 when there was no usage.
- `by_capability` always has 2 entries, in the order of the capability table.
- `tokens = tokens_in + tokens_out`.
- `avg_latency_ms` is the mean over runs with a recorded latency, rounded half-up. It is 0 when there were none.
- `blocked_runs` counts agent calls refused for any reason: a limit at stop, `BLOCKED`, or `PAUSED`.
- `month_to_date` covers the current UTC calendar month up to today, whatever the selected range. The UI uses it for "% of monthly cap".

**`GET /admin/ai-limits`** and **`PUT /admin/ai-limits`**
- PUT body (the editable part of the GET response):
  ```json
  {
    "defaults": {
      "daily_token_cap": 400000, "monthly_token_cap": 6000000,
      "monthly_cost_cap": { "amount": "40000.00", "currency": "INR" },
      "alert_threshold_pct": 80, "stop_threshold_pct": 100, "enforcement": "HARD_STOP"
    },
    "overrides": { "RECOVERY_PLANNER": { "daily_token_cap": 100000 } }
  }
  ```
- GET response: the same fields, plus `current`. `current` has both capability keys. `daily_tokens` is today; the other two are month to date. `monthly_cost` follows the credits/cost rule above.
  ```json
  "current": { "RISK_ANALYST": { "daily_tokens": 152000, "monthly_tokens": 410000, "monthly_cost": { "amount": "1025.00", "currency": "INR" } } }
  ```
- `defaults` apply to every capability individually. `overrides` is keyed by capability; each value may set any of `daily_token_cap`, `monthly_token_cap` and `monthly_cost_cap`. A key that is absent or `null` inherits the default.
- PUT **replaces** `defaults` and `overrides` as a whole: an override missing from the body is removed. All 6 `defaults` fields are required. The response is the full GET shape.
- With no saved limits, GET returns the default limits from section 10 (all caps 0 = disabled, alert 80, stop 100, `HARD_STOP`).
- Validation (`400 VALIDATION_ERROR`):
  - each token cap is an integer `>= 0`, and `monthly_cost_cap.amount` is a decimal `>= 0`. `0` disables that cap.
  - `stop_threshold_pct` is an integer from 1 to 100.
  - `alert_threshold_pct` is an integer from 1 to `stop_threshold_pct - 1`.
  - `enforcement` is `HARD_STOP` or `ALERT_ONLY`.
  - `monthly_cost_cap.currency` equals the tenant currency.
  - override keys are capability keys, and override fields are the 3 cap names.
  - the only allowed top-level fields are `defaults` and `overrides`. Anything else gives 400, including a `current` copied back from the GET response.
  - `details` is nested like the body, for example `{"defaults": {"stop_threshold_pct": ["..."]}, "overrides": {"RECOVERY_PLANNER": {"daily_token_cap": ["..."]}}}`.
- A successful PUT writes AuditEvent `ai_limits.updated` with `entity_type=AiLimits`, `entity_id=<tenant id>` and `data={before, after}`, where before and after are the full `{defaults, overrides}`. An unchanged body writes no row.
- **Enforcement (N-15).**
  - The check runs in Django, **per capability, right before each agent call** in the orchestrator (`apps/intelligence`, `run_analysis_for_case` -> `_step`).
    - So it covers every Django-orchestrated run, whatever `AGENT_BACKEND` is (`mock`, `claude` or `boomi`). `AGENT_BACKEND` only swaps the agent client that `_step` calls.
    - That includes the analysis trigger (`WORKFLOW_ANALYSIS_TRIGGER`, default `AgentAnalysisTrigger`), the runner and `run_pending_analysis`.
    - Only the agent whose capability is refused is skipped, and its `blocked_runs` is counted.
  - The effective cap is the override if set, else the default.
  - At `alert_threshold_pct` of any effective cap, the capability is flagged in the UI and nothing is refused.
  - At `stop_threshold_pct` with `HARD_STOP`, the call is refused, the capability becomes `BLOCKED` with `blocked_reason` set, and AuditEvent `ai_capability.blocked` is written (`entity_type=AiCapabilityState`, `entity_id=<key>`). `ALERT_ONLY` never blocks.
  - A refused call (`BLOCKED` or `PAUSED`) starts no agent and the RiskCase stays in `ANALYZING`. AuditEvent `analysis.refused` is written with `entity_type=RiskCase`, `entity_id=RC-...`, `data.capability` and `data.reason` (`BUDGET_BLOCKED` or `CAPABILITY_PAUSED`).
  - **Each refusal is counted once per case and capability.**
    - The first refusal, from `_step`, the N-08 creation gate or the N-08 callback, sets `RiskCase.analysis_refused_capability`, writes `analysis.refused` and increments `blocked_runs`.
    - `run_analysis_for_case` (so the trigger and the runner), and `run_pending_analysis`, skip a case with this marker **before** writing `analysis.started`.
    - A later refusal of an already-marked case writes no new audit row and no new count.
  - `run_pending_analysis` is the existing N-09 command, extended by N-15.
    - It skips a marked case, and any case whose next capability is not `ACTIVE`, **before** writing `analysis.started`. So a still-blocked case is not retried, and there is no repeated `analysis.refused` and no `blocked_runs` inflation.
  - **Restart, on every path (N-08 cases included).** When a capability becomes `ACTIVE` again (resume or raised cap), N-15:
    - clears `analysis_refused_capability` on that tenant's `ANALYZING` cases marked with that capability
    - **after the transaction commits** (`transaction.on_commit`), runs them through the Django orchestrator with `runner.submit(AnalysisRequest(...))`

    The restart is not inside the request, and the `--older-than` wait does not apply. It runs the `_step` check again. A valid risk analysis already stored for the round is reused, so only the refused agent runs. Boomi is not re-invoked, and `agents_allowed` is not involved.
  - **Unblocking by a limit change.** A PUT clears the block (`BLOCKED -> ACTIVE`) when, for the fired limit, any of these is true:
    - consumption < `effective_cap x stop_threshold_pct / 100`
    - the effective cap becomes 0
    - `enforcement` becomes `ALERT_ONLY`

    The PUT then sets `blocked_reason` to null and writes `ai_capability.unblocked` (`entity_type=AiCapabilityState`, `entity_id=<key>`, actor = the admin, `data.reason=LIMIT_CHANGED`). The pending cases are started as after a resume.
- **N-08 Boomi-native path: Boomi's own process invokes the agents after `POST /internal/risk-cases`.** This path is not tied to `AGENT_BACKEND`. Because no Django `_step` runs here, the two guards below apply **only** to this path:
  1. **Gate:** the `POST /internal/risk-cases` response also returns `agents_allowed: {"RISK_ANALYST": bool, "RECOVERY_PLANNER": bool}`. `agents_allowed[cap]` is `true` exactly when the capability is `ACTIVE` **and** the budget check above would not refuse the call. That check:
     - ignores caps set to 0
     - never refuses under `ALERT_ONLY`
     - skips the exempt limit until `exempt_until`

     Boomi (N-08) must not invoke an agent whose flag is `false`. The handler runs that same check, and when a flag is `false` it records the refusal exactly like the orchestrator:
     - a limit at stop moves the capability to `BLOCKED` and writes `ai_capability.blocked`
     - `analysis.refused` is written for the case
     - that capability's `blocked_runs` is incremented
     - the case stays `ANALYZING`
  2. **Defence in depth:** the analysis callback body gains `agent` (`RISK_ANALYST` / `RECOVERY_PLANNER`): one callback per agent, so refusal and `usage` are per capability. At `POST /internal/risk-cases/{id}/analysis`, Django refuses output for a capability that is not `ACTIVE`. The output is not applied, AuditEvent `analysis.refused` is written (as above), the case stays `ANALYZING` (and is marked, as above), and the response is `409 CONFLICT`.
  - **Usage:** Boomi sends the optional `usage {tokens_in, tokens_out, latency_ms}` (integers) with `POST /internal/risk-cases/{id}/analysis`, taken from the Agentstudio Execute API reply when that reply carries token counts. Without `usage`, the AgentRun usage fields are null and the run is **not** counted in usage, limits or billing.
  - **Restart:** as for every path, a refused N-08 case is restarted by N-15 through the Django orchestrator (see Restart above). Boomi is not asked again.

**`GET /admin/ai-capabilities`** returns a plain array of 2 `CapabilityState`:
```json
{ "key": "RECOVERY_PLANNER", "name": "Recovery Planner", "state": "BLOCKED",
  "blocked_reason": { "limit": "daily_token_cap", "value": 104200, "cap": 100000, "unit": "TOKENS", "currency": null,
                      "fired_at": "2026-12-03T08:47:00Z" },
  "exempt_until": null, "exempt_limit": null, "cap_used_pct": 104.2, "last_run_at": "2026-12-03T08:46:00Z" }
```
- `state` is one of `ACTIVE`, `PAUSED` or `BLOCKED`.
- `blocked_reason` is always sent: an object when `state` is `BLOCKED`, otherwise `null`. Its fields:
  - `limit`: `daily_token_cap`, `monthly_token_cap` or `monthly_cost_cap` (field names, so lower case).
  - `value`, `cap`: plain JSON numbers. They are integer tokens when `unit` is `TOKENS`, and amounts with 2 dp in `currency` when `unit` is `MONEY`.
  - `unit`: `TOKENS` or `MONEY`.
  - `currency`: `null` for `TOKENS`, the tenant currency for `MONEY`.
  - `fired_at`: timestamp.
- `exempt_until`: a timestamp, or `null`. `exempt_limit`: the limit that is exempt (`daily_token_cap` / `monthly_token_cap` / `monthly_cost_cap`), or `null`. Both are set by a resume from `BLOCKED` (see below), and both become `null` once `exempt_until` has passed.
- `cap_used_pct`: the highest percentage used across the 3 effective caps, a number with 1 dp that may exceed 100. Caps set to 0 are ignored, and it is 0 when all caps are 0.
- `last_run_at`: a timestamp, or `null` if the capability never ran.

**`POST /admin/ai-capabilities/{key}/pause`** and **`.../resume`**
- Body: `{ "comment": "optional text, max 500" }` (or `{}`). The response is the updated `CapabilityState`.
- An unknown `key` gives `404 NOT_FOUND`.
- `pause`:
  - `ACTIVE -> PAUSED`.
  - On a `PAUSED` capability it is a no-op: 200, no audit row.
  - On a `BLOCKED` capability it returns `409 CONFLICT` ("a blocked capability can only be approved and resumed").
- `resume`:
  - `PAUSED -> ACTIVE`, or `BLOCKED -> ACTIVE`.
  - On an `ACTIVE` capability it is a no-op: 200, no audit row.
- Resuming a `BLOCKED` capability **is the admin approval**:
  - It sets `blocked_reason` to null.
  - It sets `exempt_limit` to the fired limit and `exempt_until` to the end of that limit's period: the next UTC midnight for `daily_token_cap`, the first instant of the next UTC month for the monthly caps.
  - Until then, the same limit does not block the capability again (no silent re-block). The other limits still apply.
  - It writes AuditEvent `ai_capability.approved_resume` with `entity_type=AiCapabilityState`, `entity_id=<key>`, the actor `USR-<n>`, the comment, the cleared `blocked_reason`, `exempt_limit` and `exempt_until`.
- The other changes write `ai_capability.paused` / `ai_capability.resumed`, with the same entity fields and the comment.

**`GET /admin/billing`** (R-21, read-only)
```json
{
  "currency": "INR",
  "plan": { "name": "Growth", "monthly_fee": { "amount": "24999.00", "currency": "INR" }, "included_credits": 15000,
            "overage_rate_per_credit": { "amount": "2.50", "currency": "INR" } },
  "credit_balance": 13500, "credits_used": 1500,
  "period": { "start": "2026-12-01", "end": "2026-12-31" },
  "projected_month_end_spend": { "amount": "26249.00", "currency": "INR" },
  "invoices": []
}
```
- `plan` comes from the tenant's billing settings (section 10 deltas). `overage_rate_per_credit` is the tenant's `rate_per_credit`, the same rate as the usage cost.
- `period` is the current UTC calendar month.
- Worked example, as of 2026-12-03:
  - `credits_used` = 1500, the same as `month_to_date` in ai-usage (1,500,000 tokens)
  - `projected_credits` = 1500 / 3 x 31 = 15500
  - overage = 500 x 2.50 = 1250.00
  - `projected_month_end_spend` = 24999.00 + 1250.00 = 26249.00
  - `credit_balance` = 15000 - 1500 = 13500
- `credits_used` uses the month-to-date credits rule above.
- `credit_balance` = `max(0, included_credits - credits_used)`. There are no top-ups in v1.
- `projected_month_end_spend` = `monthly_fee + max(0, projected_credits - included_credits) x overage_rate_per_credit`, where:
  - `projected_credits` = `credits_used / elapsed_days x days_in_month`, rounded half-up to an integer
  - `elapsed_days` = the UTC day of the month (1 on the 1st)
  - money is rounded half-up to 2 dp
- `invoices`: `[]` until a real billing source exists. When there is one, each item is `{id: "INV-000001", period: "YYYY-MM", credits, amount: Money, status: "PAID" | "DUE"}`, newest first, at most 12, as a plain array. There is no payment action in v1.

**`GET /agents`** is superseded by `GET /admin/ai-capabilities` and is not part of this contract. The UI dropped the agent hub on 2026-11-30.

## 13. Supplier Lifecycle (owner Nikhil, N-16)
| Method & path | Owner | Roles | Notes |
|---|---|---|---|
| `GET /lifecycle/suppliers?stage=` | Nikhil (N-16) | `ADMIN`, `PROCUREMENT_MANAGER`, `OPS_MANAGER`, `VIEWER` [`lifecycle.read`] | paginated |
| `GET /lifecycle/documents?supplier_id=&status=` | Nikhil (N-16) | same [`lifecycle.read`] | paginated |
| `GET /lifecycle/scorecards/{supplier_id}` | Nikhil (N-16) | same [`lifecycle.read`] | one object |
| `GET /lifecycle/offboardings?status=` | Nikhil (N-16) | same [`lifecycle.read`] | paginated |
| `POST /lifecycle/offboardings` | Nikhil (N-16) | `ADMIN`, `PROCUREMENT_MANAGER` [`lifecycle.write`] | `201` + Offboarding |
| `PATCH /lifecycle/offboardings/{id}/checklist` | Nikhil (N-16) | `ADMIN`, `PROCUREMENT_MANAGER` [`lifecycle.write`] | returns the updated Offboarding |

All filters are optional. A filter value outside its enum gives `400 VALIDATION_ERROR`. An unknown or other-tenant `supplier_id` filter gives an empty list (not an error). `OPS_MANAGER` and `VIEWER` get `403 FORBIDDEN` on the writes.

**LifecycleSupplier** (`GET /lifecycle/suppliers`, ordered by `name`, then `id`)
- `id`: `SUP-...`
- `name`, `category`, `country` (ISO-2)
- `stage`: `PROSPECT | ONBOARDING | QUALIFICATION | ACTIVE | UNDER_REVIEW | OFFBOARDING | OFFBOARDED`
- `days_in_stage`: integer, whole UTC days since the supplier entered the current stage
- `owner`: display name (string)
- `score`: integer 0-100, the scorecard `overall_score`; `null` when that is null

**SupplierDocument** (`GET /lifecycle/documents`, ordered by `supplier_name`, then `type`, then `id`)
- `id`: `DOC-000001`
- `supplier_id`, `supplier_name`
- `type`: `ISO_9001 | INSURANCE | TAX_CERT | NDA | ESG | BANK_DETAILS`
- `status`: `VALID | EXPIRING | EXPIRED | MISSING`
- `expires_on`: date or `null`
- `status` is derived on read from `expires_on` and today, never stored:
  - `MISSING` exactly when `expires_on` is null
  - `EXPIRED` when it is before today
  - `EXPIRING` when it is 0-30 days ahead
  - `VALID` otherwise

**Scorecard** (`GET /lifecycle/scorecards/{supplier_id}`)
- Returns an object for **every** supplier of the tenant, never a 404 for an existing one; `404` only for an unknown or other-tenant id. A supplier with no data (for example `PROSPECT`) gets an object whose metrics are all `null` and whose `trend` is `[]`.
- Example:
  ```json
  { "supplier_id": "SUP-1008", "supplier_name": "...", "grade": "B", "overall_score": 87,
    "on_time_pct": 91.0, "quality_ppm": 4000, "quality_acceptance_pct": 99.6,
    "cost_variance_pct": 1.6, "responsiveness_hours": 9.0,
    "trend": [
      { "month": "2026-11", "on_time_pct": 93.0, "quality_pct": 99.4, "cost_variance_pct": 0.8, "responsiveness_hours": 7.0 },
      { "month": "2026-12", "on_time_pct": 91.0, "quality_pct": 99.6, "cost_variance_pct": 1.6, "responsiveness_hours": 9.0 } ] }
  ```
- Top-level fields:
  - `supplier_id`, `supplier_name`: never null.
  - `overall_score` (integer 0-100), `grade`, `on_time_pct`, `quality_ppm` (integer), `quality_acceptance_pct`, `cost_variance_pct`, `responsiveness_hours`: each nullable.
  - `trend`: a list, never null, may be `[]`.
- Trend point fields: `month` (`YYYY-MM`, never null), plus `on_time_pct`, `quality_pct`, `cost_variance_pct` and `responsiveness_hours`, each nullable. (CLAUDE.md: missing data is stated, never invented.)
- The top-level metrics come from the **last** trend point:
  - `on_time_pct`, `cost_variance_pct` and `responsiveness_hours` are copied from it.
  - `quality_acceptance_pct` = its `quality_pct`.
  - `quality_ppm` = `round((100 - quality_pct) x 10000)`, rounded half-up.

  With an empty `trend`, all of them are `null`.
- `grade` follows from `overall_score`: `A` for 92 and above, `B` for 85-91, `C` for 75-84, `D` below 75. It is `null` when `overall_score` is `null`.
- `cost_variance_pct` is positive when the tenant pays more than the quoted price.
- `trend` covers up to the last 6 months, oldest first. A month with no data is omitted.

**Offboarding**
- `id`: `OFB-000001`
- `supplier_id`, `supplier_name`
- `reason`: text
- `status`: `IN_PROGRESS | COMPLETED`
- `target_date`, `started_on`: dates
- `checklist`: always 5 items `{key, label, done}`, in this order:

| `key` | `label` |
|---|---|
| `OPEN_POS_CLOSED` | Open purchase orders closed |
| `FINAL_PAYMENT` | Final payment made |
| `ACCESS_REVOKED` | System access revoked |
| `DOCUMENTS_ARCHIVED` | Documents archived |
| `ERP_VENDOR_BLOCKED` | ERP vendor blocked |

The checklist is a manual record of work done elsewhere. Ticking `ERP_VENDOR_BLOCKED` (or any item) makes **no** ERP or Boomi call; section 5 stays "Boomi only".

The list is ordered by `started_on` descending, then `id`.

- **`POST /lifecycle/offboardings`**: body `{ "supplier_id": "SUP-1009", "reason": "text", "target_date": "2026-12-31" }`
  - `400 VALIDATION_ERROR` with field `details` when:
    - `supplier_id` is unknown or belongs to another tenant (identical answer, section 11)
    - `reason` is blank (max 1000)
    - `target_date` is missing or invalid
  - `409 CONFLICT` when the supplier already has an `IN_PROGRESS` offboarding, or is `OFFBOARDED`.
  - On success: `started_on` = today, all checklist items `done: false`, and the supplier moves to `OFFBOARDING` with `days_in_stage` 0.
  - Writes AuditEvent `offboarding.started` (`entity_type=Offboarding`, `entity_id=OFB-...`, `data.supplier_id`).
- **`PATCH /lifecycle/offboardings/{id}/checklist`**: body `{ "key": "FINAL_PAYMENT", "done": true }`
  - An unknown `key`, or a `done` that is not a boolean, gives `400`. An unknown or other-tenant `id` gives `404`.
  - When all 5 items are done, `status` becomes `COMPLETED` and the supplier moves to `OFFBOARDED`.
  - Un-ticking an item on a `COMPLETED` offboarding reopens it: `IN_PROGRESS`, and the supplier moves back to `OFFBOARDING`.
  - Each stage change resets `days_in_stage` to 0. Setting an item to its current value is a no-op: 200, no audit row.
  - Writes AuditEvent `offboarding.checklist_updated` (`data.key`, `data.done`), plus `offboarding.completed` on completion or `offboarding.reopened` on a reopen. All use `entity_type=Offboarding`.

## 14. ERP status (endpoint owner Roop, R-21; adapter health owner Uday, U-14)
| Method & path | Owner | Roles | Notes |
|---|---|---|---|
| `GET /integrations/erp-status` | Roop (R-21) + Uday (U-14) | `ADMIN`, `PROCUREMENT_MANAGER`, `OPS_MANAGER`, `VIEWER` [`erp.status.read`, new key] | one object; the header pill polls it every 60 s |

`GET /integrations/status` keeps its own key `integrations.status` (ADMIN only) and does not change.

```json
{ "erp_type": "MOCK", "display_name": "Mock ERP", "status": "CONNECTED",
  "last_sync_at": "2026-12-03T10:13:00Z", "last_error": null, "latency_ms": 84 }
```
- `erp_type`: `Tenant.erp_type` (U-14): `MOCK` now, `SAP` later. `display_name` is `Tenant.erp_display_name`.
- `display_name`: the only source of the ERP name in the UI. Screens never hard-code "Mock ERP" or "SAP".
- `status`: `CONNECTED | DEGRADED | DOWN | UNKNOWN`. It is `UNKNOWN` when adapter health is unknown and there is no Boomi data for the tenant.
- `last_sync_at`: `ErpConnectionState.last_sync_at` (section 10 deltas), the last successful Boomi-reported ERP round trip, or `null`.
- `last_error`: sanitised text, with no secrets or URLs carrying credentials, or `null`. It is **always `null` for non-ADMIN callers**.
- `latency_ms`: integer from the last health check, or `null` when `DOWN` or unknown.
- The endpoint itself answers `200` even when the ERP is down: it reports the state rather than failing with it.
- **Source.** R-21 derives the status from U-14 adapter health plus the Boomi connection and execution data Django already stores (U-10 / U-11). Django never calls mock-erp `/health` or any ERP URL directly; section 5 stays "Boomi only". Until U-14 lands, the status comes from Boomi execution and connection data only (adapter health unknown). With no Boomi data at all, it is `UNKNOWN`.

## 15. Profile (owner Uday, U-13)
| Method & path | Owner | Roles | Notes |
|---|---|---|---|
| `GET /me` | Uday (U-13) | all four user roles [`me.read`] | **additive change** to the existing section 4 row: adds `phone`, `job_title` and `notifications` |
| `PATCH /me` | Uday (U-13) | all four user roles, including `VIEWER` [`me.write`] | partial update of the caller's **own** profile only; returns the full `GET /me` shape |

- `GET /me` response, flat: `{id, email, name, role, tenant{id,name}}` (section 10), plus:
  - `phone`: string, `""` when unset, max 32
  - `job_title`: string, `""` when unset, max 100
  - `notifications`: always the full object `{ "critical_risk_email": true, "approval_requests": true, "weekly_digest": false }`, with these defaults for a new user
- `PATCH /me` body: any subset of `name`, `email`, `phone`, `job_title`, `notifications`.
  - `name` must not be blank (max 150).
  - `email` must be a valid address; an address already used by another user of the tenant (compared case-insensitively) gives `409 CONFLICT` with `details.email` (section 1 "duplicate").
  - `notifications`, when sent, must be the full object with exactly the 3 boolean keys. A missing key, an extra key or a non-boolean gives 400.
  - `id`, `role`, `tenant`, or any other unknown field gives `400 VALIDATION_ERROR` with that field in `details` ("read-only"), so the role or tenant can never change through this endpoint.
  - There is no `{id}` in the path, so another user's profile cannot be addressed.
- A changed email does not change the login `username`, and in v1 it is accepted without a verification step. This is a known v1 limitation.
- Writes AuditEvent `profile.updated` (`entity_type=User`, `entity_id=USR-<n>`) with the changed field **names** only. The values are not logged, because email and phone are personal data. A PATCH that changes nothing writes no row.

## 16. Decisions, frontend changes and open questions (R-22)
**Decided in the R-22 review (Roop's advisor, 2026-12-03). Decided, pending sign-off by Nikhil and Uday:**
1. **ERP status:** readable by all 4 user roles through the new key `erp.status.read`. Non-admins get `last_error: null`.
2. **Enums:** upper case everywhere in sections 11-15, like sections 3-10. Capability keys equal `AgentRun.agent`.
3. **Duplicate email** on `PATCH /me`: `409 CONFLICT`.
4. **Resume of a `BLOCKED` capability:** grants `exempt_limit` / `exempt_until` up to the end of the fired limit's period. Raising the cap also clears the block. No silent re-block.
5. **`PUT /admin/ai-limits`:** writes `ai_limits.updated` with before/after. Unknown top-level fields, including `current`, give 400.
6. **Credits:** `tokens / 1000` on summed tokens, ROUND_HALF_UP (D-1.2), the same in ai-usage and billing.
7. **Cost:** `credits x rate_per_credit` from tenant settings, in the tenant currency, and the same number everywhere. Provider USD pricing is not exposed.
8. **Metering:** only `RISK_ANALYST` and `RECOVERY_PLANNER` are metered.
   - The budget check runs per capability before each agent call in the Django orchestrator (`_step`), for every `AGENT_BACKEND`.
   - A refused case stays `ANALYZING`, with audit `analysis.refused`.
   - A refusal marks the case (`analysis_refused_capability`) and is counted once. The trigger and `run_pending_analysis` skip marked cases until a resume.
   - After a resume or a raised cap, N-15 restarts refused cases on every path through the Django orchestrator, after commit, via `runner.submit` (`transaction.on_commit`), not inside the request. Boomi is not re-invoked.
   - Only on the N-08 Boomi-native path, where Boomi's own process invokes the agents:
     - `agents_allowed` gates N-08
     - the per-agent callback (`agent` + optional `usage`) is refused with 409 for a non-`ACTIVE` capability
   - The models are in Uday's `core` app (Uday writes the migrations; Nikhil owns the logic).
9. **`blocked_reason`:** `value`/`cap` are plain numbers, plus `unit` and `currency`.
10. **Scorecard:** an object for every tenant supplier, never a 404; the nullable fields are listed; `grade` is null when `overall_score` is null.
11. **ERP status source:** U-14 adapter health plus Boomi data. Django never calls mock-erp directly.
12. **Billing:** the plan and rate come from tenant settings, and `invoices` is `[]` until a real billing source exists. The model owner is Uday (`core` / `tenants`).

Also drafted and not open: `blocked_runs` includes paused/blocked refusals; reopening a `COMPLETED` offboarding by un-ticking an item is allowed; audit `action` names use the existing dotted lower-case style.

**Frontend changes** (Roop, follow-up to R-22). The types, mocks and screens move to the shapes above:
1. **Money.** Bare `*_inr` numbers in `features/admin/ai-usage/api.ts`, `limits.ts` and the `aiUsage.ts` mock become money objects:
   - `by_capability[].cost_inr` -> `cost`
   - `totals.cost_inr` -> `totals.cost`
   - `month_to_date.cost_inr` -> `month_to_date.cost`
   - `plan.monthly_fee_inr` -> `plan.monthly_fee`
   - `plan.overage_rate_inr_per_credit` -> `plan.overage_rate_per_credit`
   - `projected_month_end_spend_inr` -> `projected_month_end_spend`
   - `invoices[].amount_inr` -> `invoices[].amount`
   - `defaults/overrides.monthly_cost_cap_inr` -> `monthly_cost_cap`
   - `current.*.monthly_cost_inr` -> `monthly_cost`

   `currency` becomes the tenant currency instead of the literal `'INR'`.
2. **Capabilities: 4 cards become 2.** `CAPABILITIES` becomes `['RISK_ANALYST', 'RECOVERY_PLANNER']`. `whatif_simulator` and `evidence_check` are removed from the types, labels, colours, chart series, limits form and mocks.
3. **Upper-case enums:**
   - capability keys `risk_analyst` / `recovery_planner` -> `RISK_ANALYST` / `RECOVERY_PLANNER` (also as object keys in `days[].tokens`, `overrides` and `current`)
   - `state` `active|paused|blocked` -> `ACTIVE|PAUSED|BLOCKED`
   - `enforcement` `hard_stop|alert_only` -> `HARD_STOP|ALERT_ONLY`
   - ERP `status` `connected|degraded|down` -> `CONNECTED|DEGRADED|DOWN`
   - `erp_type` `mock` -> `MOCK`
   - invoice `status` `paid|due` -> `PAID|DUE`
4. **`name` for the capability label:** `by_capability[].label` -> `name` (already `name` on `CapabilityState`).
5. **`blocked_reason`:** the `limit` value `monthly_cost_cap_inr` -> `monthly_cost_cap`; add `unit` (`TOKENS|MONEY`) and `currency` (`string|null`). `value`/`cap` stay numbers.
6. **`CapabilityState`:**
   - add `exempt_until: string | null` and `exempt_limit: 'daily_token_cap' | 'monthly_token_cap' | 'monthly_cost_cap' | null`
   - `blocked_reason` is always present, `null` unless `BLOCKED` (the type changes from optional to nullable)
7. **Limits form:** both thresholds must be integers, `alert` from 1 to `stop - 1`. The token caps must be integers, and `monthly_cost_cap` is sent as a money object.
8. **Billing:** `invoices` can be `[]`, so the Billing tab needs an empty state. When invoices exist, `period` is `YYYY-MM` (the UI formats the label) and `id` is `INV-000001`. There are no top-ups, so `credit_balance` = included minus used.
9. **Scorecard type:** the metric fields listed in section 13 (top level and trend points, including `quality_pct`) become `number | null`. `quality_acceptance_pct` and `quality_ppm` are derived from the last trend point (section 13). Also: `grade` becomes `'A'|'B'|'C'|'D'|null`, and `trend` may be `[]`. The Scorecard tab shows "no data" instead of a 404 error.
10. **Lifecycle lists:** they use the paginated envelope, so the client must follow `next` (or send `page_size=100` and page). A tenant has about 50 suppliers and about 250 documents, so reading only `results` would show page 1 only.
11. **ERP pill:** add `UNKNOWN` to `ErpConnectionStatus` (neutral tone, label "Unknown"). The pill is shown to all 4 roles (`INTEGRATION_PAGE_ROLES` no longer gates the pill; the `/integrations` page stays ADMIN). The pill must tolerate `last_error: null`.
12. **Mocks enforce the rules above:**
    - `GET /admin/ai-usage`, `GET /admin/ai-limits` and `GET /admin/billing` give 403 for non-admins.
    - The lifecycle and erp-status handlers give 401 without a token.
    - erp-status hides `last_error` for non-admins (no 403).
    - Lifecycle 400s carry field `details`.
    - `POST /lifecycle/offboardings` gives 409 for an `OFFBOARDED` supplier.
    - `PUT /admin/ai-limits` rejects unknown top-level fields.
13. **Settings form:** `Tenant.settings.billing` is read-only, so the Settings screen must not send `billing` back in `PATCH /settings` (it answers 400).
14. **Profile mock:**
    - rejects `role`/`tenant`/`id` and extra `notifications` keys with 400
    - returns 409 for a duplicate email

**Open questions (implementation only, no shape impact):**
- Nikhil (N-16):
  - Prospect and onboarding suppliers (not in the ERP seed) need `core.Supplier` rows or their own table. Which, and what `SUP-` numbering avoids clashing with future ERP ids?
  - Which scorecard metrics can be computed from PO/seed data now (the rest stay `null`)?
- Uday (U-13): are the max lengths (name 150, phone 32, job_title 100) fine?
- Uday + Nikhil: the table and field names for the section 10 deltas above (the shapes above do not depend on them).
