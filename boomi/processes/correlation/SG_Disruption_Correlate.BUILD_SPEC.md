# SG_Disruption_Correlate - BUILD SPEC (N-08)

Status: **N-08 (revision 38) is deployed on `SG-Gateway-Test` as a sub-process packaged inside `SG_Subscribe_Disruption`, and ran there on 2026-12-28, including the SUP-1008 demo and TC-03 (`boomi/TEST_LOG.md`); see section 12 for what is still open and the known limits. The error classes, dead-letter path and `outcome` values (4.5 and section 6) are planned and not in the as-built flow.** History: spec verified against the four `SG_Sub_Get_*` exports on 2026-12-01 (section 1c), when N-08 was not yet built. First written 2026-11-27; **revised 2026-12-01 (spec-b)** after the decision with Uday: option (c) one account + connection option B (section 0). Written against Uday's real exports on `personal/uday/U-10-execution` (`boomi/processes/export/`), the U-06 Django code (`backend/apps/integrations`) and `docs/CONTRACTS.md`. Items marked **(verify)** come from memory of the Boomi UI; if the UI differs, change the step, not the contract. Naming follows Uday's build: `SG_` prefix, dynamic process properties in **lower case** (`dpp_cid`, as in his `SG_Get_*`), Notify lines with `cid=` first.

Pipeline analogy: this process is one ETL job. Extract = four reads from the ERP (one per source table, each a sub-process call); Transform = assemble one JSON "snapshot" (the staging record); Load = one POST that makes Django compute impact and create the case. Everything after the load (the agents) is a separate job, see section 5.

## 0. Decisions at a glance

| # | Decision | Why |
|---|---|---|
| D0 | **Option (c), one account, plus connection option B (agreed with Uday 2026-12-01).** N-08 is built in Uday's training account, folder `SupplyGuard/Correlation` only, and runs on his runtime ESI-PC28 (environment `BIMBA-OPCUA-Test`). Nobody edits his `SG_*` components; N-08 only adds components in its own folder. | One account, one runtime, no network hop between the subscriber and N-08. **2026-12-23:** plan agreed with Uday: he moves `SG_Subscribe_Disruption` to `SG-Gateway-Test` with a package that embeds the clean N-08 (section 12). **2026-12-28:** the move is done; N-08 now runs on `SG-Gateway-Test`, not `BIMBA-OPCUA-Test`. |
| D1 | **Agents are run by Django (option b)**, not by Boomi Agent Steps. N-08 only creates the case. | The agents need the case's own `impact` and `analysis_round`, both held by Django; re-analysis after a rejection starts inside Django; an Agent Step needs an Agent Control Tower account nobody has; it keeps the 5 s demo path free of LLM latency. Detail in section 5. |
| D2 | **Entry = Data Passthrough start**, called by a Process Call in Uday's `SG_Subscribe_Disruption`. Uday makes that edit (section 1b). An optional listener wrapper `SG_Disruption_Correlate_Entry` (no connection needed) exposes the same process for tests and the `SG_Disruption_Direct` fallback. | Same runtime, no HTTP hop. |
| D3 | **The four ERP reads are Process Call shapes** to Uday's four Data Passthrough sub-processes `SG_Sub_Get_Supplier`, `SG_Sub_Get_Open_POs_By_Supplier`, `SG_Sub_Get_Inventory`, `SG_Sub_Get_Alternate_Suppliers`. They reuse his existing `SG_HTTP_MockERP` connection, so they cost **no** connection slot (verified 2026-12-01: all four operations point at connection id `b7da0424-...` = `SG_HTTP_MockERP`). **Built and exported by Uday (v2, 2026-12-01 06:49-06:52 UTC, branch `uday/U-10-execution`); the export does not prove the deployment, see 1c.** | The account has exactly ONE free Standard (Test) connection slot, and N-08 needs it for Django. |
| D3b | **Exactly one new connection: `SG_HTTP_Django`** (HTTP Client, POST `/api/v1/internal/risk-cases`, SYSTEM `X-Api-Key` for TEN-ACME). No `SG_HTTP_ERPRead`. Django's gateway (`localhost:8077`, U-09) is not used by N-08. | The slot budget. |
| D4 | Inventory and alternates are **per item**: one request document per distinct `item_id` over the OPEN PO lines, sent in ONE Process Call each (Boomi runs the sub-process's HTTP shape once per document). | The two ERP operations take one `item_id` each. |
| D5 | An ERP error aborts the run (no partial snapshot). An **empty** list is data, not an error. | A failed inventory read turned into "no inventory" would understate risk. |
| D6 | Never create a second correlation id; the tenant comes from the event plus the API key only. | CONTRACTS s1. |
| D7 | The request document carries `correlation_id`, `tenant_id`, `supplier_id`/`item_id`: the sub-processes read everything from the document (their `Init` shape copies `correlation_id` into their own `dpp_cid`). N-08 therefore **does not rely on DPP inheritance** into the sub-process. | Uncertain Boomi behaviour **(verify)**; the document is the contract. |

## 1. What the sub-processes expose (the contract N-08 is built against)

Read from Uday's exports of the listener versions (`SG_Get_*.process.xml`, `SG_JSON_Get_Request`, `SG_HTTP_GET_*`, `SG_HTTP_MockERP`). The `SG_Sub_Get_*` exports (2026-12-01, `origin/uday/U-10-execution:boomi/processes/export/SG_Sub_Get_*.process.xml`) were compared shape by shape with this section: **same logic as the listener versions, Data Passthrough start, no other difference** (section 1c). Component ids for the Process Call picker: `SG_Sub_Get_Supplier` `9e1b043e-3e82-47ad-acb5-93e27aa34ee4`, `SG_Sub_Get_Open_POs_By_Supplier` `d49f7a50-20dc-4055-982d-fbe881e4eb2d`, `SG_Sub_Get_Inventory` `e9e835f7-cd06-454b-a287-e1f1d9d4c07c`, `SG_Sub_Get_Alternate_Suppliers` `8befdef9-eba9-4d5e-8790-c0e7e81b9870`. All four live in folder `SupplyGuard` (not `Correlation`) and have `allowSimultaneous=true`.

**Request document** (all four; profile `SG_JSON_Get_Request`, flat object, all strings): `{"correlation_id","tenant_id","supplier_id","item_id"}`. Supplier and POs read `tenant_id` + `supplier_id`; inventory and alternates read `tenant_id` + `item_id`. There is **no** `location_id` (the ERP supports it, the export does not use it: inventory returns all locations of the item). The profile `SG_JSON_Get_Request` (id `61e6f3a3-574b-4bba-9c0b-05820ce6a277`) has exactly those four fields; a field missing from the document reads as empty. Each sub starts with `Init` (sets `dpp_cid` from the document, **no fallback**: a document without `correlation_id` gives an empty `dpp_cid`, the ERP then invents its own `X-Correlation-ID` and the end-to-end id is lost, so N-08 must always send it) and `Tenant valid?` (regex `^TEN-[A-Z0-9]+$`; false -> `VALIDATION_ERROR` document). The ERP call sends `X-Tenant-ID` = request `tenant_id`, `X-Correlation-ID` = `dpp_cid`; connection `SG_HTTP_MockERP` = `http://localhost:8081`, auth NONE, nothing credential-like in it.

| Sub-process | ERP call (operation) | Success document |
|---|---|---|
| `SG_Sub_Get_Supplier` | `GET erp/suppliers/{supplier_id}` (`SG_HTTP_GET_Supplier`) | `{"correlation_id":"..","supplier":{<ERP supplier>}}` |
| `SG_Sub_Get_Open_POs_By_Supplier` | `GET erp/purchase-orders?status=OPEN&supplier_id=..` (`SG_HTTP_GET_PurchaseOrders`) | `{"correlation_id":"..","purchase_orders":{"count":n,"results":[PO]}}` |
| `SG_Sub_Get_Inventory` | `GET erp/inventory?item_id=..` (`SG_HTTP_GET_Inventory`) | `{"correlation_id":"..","inventory":{"count":n,"results":[row]}}` |
| `SG_Sub_Get_Alternate_Suppliers` | `GET erp/alternate-suppliers?qualified=true&item_id=..` (`SG_HTTP_GET_AlternateSuppliers`) | `{"correlation_id":"..","alternate_suppliers":{"count":n,"results":[row]}}` |

**Correction to the first spec:** the wrapper key holds the ERP page *as is*, so the rows sit one level deeper (`purchase_orders.results[]`, not top-level `results[]`). The ERP row shapes are unchanged (CONTRACTS s5, `mock-erp/app/main.py`): PO = `{po_id, tenant_id, supplier_id, order_date, expected_date, status, amount{amount,currency}, lines[{line_no,item_id,item_name,qty,due_date,unit_price{amount,currency}}]}`; inventory row = `{tenant_id, item_id, item_name, location_id, on_hand, reserved, safety_stock, daily_demand}`; alternate row = `{tenant_id, item_id, supplier_id, qualified, lead_time_days, unit_price{amount,currency}, capacity}`; supplier = `{supplier_id, tenant_id, name, tax_id, category, city, country, status, risk_level, on_time_delivery_pct, quality_score, capacity_per_week, contact_email, disruption_history[]}`.

**Errors come back as a document, not an exception.** Two sources, both with a top-level `error` key and no wrapper key:
1. The sub's own `Tenant valid?` false branch (message `E3 validation error`, then Return Documents): `{"error":{"code":"VALIDATION_ERROR","message":"tenant_id is required and must match TEN-[A-Z0-9]+","details":{"field":"tenant_id"},"correlation_id":".."}}`.
2. The ERP's own error body, returned unchanged when `meta.base.applicationstatuscode` is not 200 (the `ERP status 200?` decision's false branch goes straight to Return Documents): `{"error":{"code","message","details","correlation_id"}}`, `code` e.g. `NOT_FOUND` (unknown supplier), `VALIDATION_ERROR`, `DOWNSTREAM_ERROR`, `DOWNSTREAM_TIMEOUT`. **Caveat (mock ERP `store.py`):** an unknown *tenant* also answers `NOT_FOUND` (`unknown tenant ...`), so N-08 must not read every `NOT_FOUND` on the supplier read as "supplier missing": check that `error.details.supplier_id` is present (the supplier miss sets it, the tenant miss does not); otherwise treat it as path A. The error branch returns the raw ERP body, unwrapped, so an ERP reply with an empty or non-JSON body would come back as an empty or invalid document: Groovy must tolerate that and classify it as DOWNSTREAM.

The HTTP status is **not** visible to the caller (a sub-process returns documents only; the old "error key with HTTP 200" of the listener version is now simply "an error document"). **N-08 must test every returned document for a top-level `error` key.** An unknown item gives `count: 0`, not an error. A refused connection inside a sub (ERP down) may instead throw an exception, which the outer Try/Catch handles **(verify: with `returnErrors="true"` on the HTTP operations, as exported, 4xx/5xx bodies come back as documents)**.

### 1b. The change Uday makes in `SG_Subscribe_Disruption` (component `80da30cd-6367-42b7-8798-e81392a69bac`, v2)

Today: `shape1` Start (Event Streams Listen, operation `SG_ES_Listen_Disruption`, profile `SG_JSON_Event_Disruption`) -> `shape2` Notify ("... hand-off to the correlation process is a placeholder ...") -> `shape3` Stop (continue=true).

Change (Uday, UI):
1. Between `shape2` and `shape3` add a **Process Call** shape, label "Correlate". Process = `SupplyGuard/Correlation/SG_Disruption_Correlate`. Settings **(verify)**: *Wait for process to complete* ON; *Abort if process fails* ON (so a failed correlation fails the listener execution and the message is not acknowledged, see section 6 path D); return documents irrelevant (the subscriber ends in Stop). Input = the event document as received (no Message/Map in between). No parameters.
2. Edit the Notify text: replace "hand-off to the correlation process is a placeholder until the N-08 decision" with "handed to SG_Disruption_Correlate". Keep `cid=` first.
3. Deploy order: N-08 (`SG_Disruption_Correlate` plus everything it references: the four `SG_Sub_Get_*` and `SG_HTTP_Django`, attached to `BIMBA-OPCUA-Test`) **first**, then redeploy `SG_Subscribe_Disruption`. (Superseded: N-08 is packaged inside the subscriber, see section 12, item 4.)

**Does N-08 need its own start profile?** No. A Data Passthrough start carries no profile; downstream shapes (Notify, Set Properties, Decision) reference the event fields through Uday's existing **`SG_JSON_Event_Disruption`** profile (id `8db744eb-e05c-4706-bdca-77174386914e`; fields `event_id, tenant_id, supplier_id, event_type, severity, event_time, expected_duration_hours, description, source_system, correlation_id`), in the same account: reuse it, create no copy. Same for requests: reuse `SG_JSON_Get_Request`.

### 1c. Verification against Uday's exports (2026-12-01)

Source: `origin/uday/U-10-execution` (commit `8d35251`), `boomi/processes/export/`. Method: every shape and dragpoint of the four `SG_Sub_Get_*.process.xml` read, plus `SG_HTTP_GET_*.connector-action.xml`, `SG_JSON_Get_Request.profile.json.xml`, `SG_HTTP_MockERP.connector-settings.xml`. Each sub has the same ten shapes: `shape1` Start -> `shape2` Init -> `shape3` Tenant valid? (true -> `shape6` ERP call, false -> `shape4` E3 message -> `shape5` Return Documents) -> `shape7` ERP status 200? (true -> `shape8` Wrap -> `shape9` Return Documents, false -> `shape10` Return Documents).

| # | Question | Verdict | Evidence |
|---|---|---|---|
| 1a | Data Passthrough start | **CONFIRMED** | all four: `shape1` is `<passthroughaction/>` |
| 1b | Return Documents at every end | **CONFIRMED** | all four: three ends (`shape5` validation error, `shape9` success, `shape10` ERP error), all `returndocuments`, none a Stop |
| 1c | Same documents as section 1 | **CONFIRMED** | Wrap messages: `{"correlation_id":"{1}","supplier":{2}}`, `..."purchase_orders":{2}`, `..."inventory":{2}`, `..."alternate_suppliers":{2}` (`{2}` = the ERP page as is); E3 message identical in all four. ERP calls: `erp/suppliers/<supplier>`, `erp/purchase-orders?status=OPEN&supplier_id=<supplier>`, `erp/inventory?item_id=<item>`, `erp/alternate-suppliers?qualified=true&item_id=<item>`; headers `X-Tenant-ID` (document `tenant_id`), `X-Correlation-ID` (`dpp_cid`) |
| 1d | Deployed and tested | **NOT PROVEN by the export** | the XML shows built components (v2, modified 2026-12-01 06:49-06:52 UTC), not a deployment or a test run. Ask Uday for a one-line "deployed to `BIMBA-OPCUA-Test` and ran once" before the UI build |
| 2a | ERP error body passed through for non-200 | **CONFIRMED** | `shape7` `ERP status 200?` (`meta.base.applicationstatuscode` equals 200): false goes straight to `shape10` Return Documents with the raw ERP body; the HTTP operations have `returnErrors="true"` and response profile `NONE`, so 4xx/5xx bodies reach the decision as documents |
| 2b | Supplier miss gives `error.code = NOT_FOUND` | **CONFIRMED, with a caveat** | `mock-erp/app/store.py:87` raises `NOT_FOUND` with `details.supplier_id`; but `store.py:77` raises `NOT_FOUND` for an unknown tenant too (no `supplier_id` in `details`). See the caveat in section 1 |
| 3 | Subs read `correlation_id` from the document, not an inherited DPP (D7) | **CONFIRMED** | `shape2` `Init` sets `dpp_cid` from profile element 3 `correlation_id` of `SG_JSON_Get_Request` (`61e6f3a3-...`); no inheritance and no fallback (empty in, empty out) |
| 4 | `shipments` not covered | **CONFIRMED** | no sub-process and no HTTP operation for `erp/shipments` in the export (only shipment *event* components); N-08 omits `snapshot.shipments` |
| 5 | Django reachable from his runtime PC | **OPEN** | not visible in any export; settle with Uday (section 8, README open question 3) |
| 6 | Connection reuse of `SG_HTTP_MockERP` | **CONFIRMED** | all four `connectoraction` shapes use `connectionId="b7da0424-b5b9-41ef-8950-23648c510874"` = `SG_HTTP_MockERP` (`http://localhost:8081`, auth `NONE`, no credentials) |

No item DIFFERS from the spec. Two spec details were added because reality is stricter than the spec said (unknown-tenant `NOT_FOUND`, no `correlation_id` fallback).

**What the UI build must know (beyond the table):**
- Always put `correlation_id` in every request document (the section 3 messages do); an empty one silently breaks the end-to-end id.
- The sub decision tests status 200 only; the ERP returns 200 for reads, so any other code is an error document.
- Error and success documents are told apart only by the top-level key (`error` vs the wrapper key).
- The Process Call picker needs the four component ids listed in section 1; the subs sit in `SupplyGuard`, N-08's own components in `SupplyGuard/Correlation`.

## 2. Components to create (account folder `SupplyGuard/Correlation`, names start `SG_`)

| # | Kind | Name | Notes |
|---|---|---|---|
| 1 | Connection | `SG_HTTP_Django` | HTTP Client. URL see section 8. Auth: None. **The only new connection (uses the single free Standard/Test slot).** |
| 2 | Profile (JSON) | `SG_JSON_Snapshot_Request` | request of the Django POST (sample in 4.3) |
| 3 | Profile (JSON) | `SG_JSON_Case_Response` | response of Django (sample = 201 body in 4.5) |
| 4 | HTTP operation | `SG_HTTP_POST_RiskCase_v2` | POST `/api/v1/internal/risk-cases`, request `SG_JSON_Snapshot_Request`, response `SG_JSON_Case_Response`; request headers `X-Api-Key` (replacement variable; value from `SG_PP_Django`, see 4.4), `X-Correlation-ID` (variable), `Idempotency-Key` (variable), `Content-Type`, `Accept`; Return HTTP errors ON. The older `SG_HTTP_POST_RiskCase` is not used by the process |
| 5 | Process | `SG_Disruption_Correlate` | Start = Data Passthrough. Groovy lives inside Data Process shapes; no separate script components |
| 6 | Process (optional) | `SG_Disruption_Correlate_Entry` | WSS listener `SG_WSS_createCorrelation` -> Process Call to #5; returns `{correlation_id, risk_case_id, case_status, outcome}`. Tests and the Direct fallback. Needs no connection. |

Reused, not created: `SG_JSON_Event_Disruption`, `SG_JSON_Get_Request`, the four `SG_Sub_Get_*` (and through them `SG_HTTP_MockERP`). Dropped from the first spec: `SG_HTTP_ERPRead`, the four `SG_HTTP_POST_Get*` operations, the four read-response profiles (Uday's export has none; Groovy parses the JSON), `SG_JSON_Error` (the error documents are inspected by Groovy), Document Cache, the `SG_PP_Correlate` process property (environment extensions are blocked, section 8).

## 3. Shape by shape: trigger and reads

Dynamic Process Properties (DPPs, execution-scoped variables): `dpp_cid`, `dpp_tenant_id`, `dpp_event_id`, `dpp_supplier_id`, `dpp_t0` (start epoch ms), `dpp_supplier_json`, `dpp_pos_json`, `dpp_inv_json` (default `[]`), `dpp_alt_json` (default `[]`), `dpp_item_count`, `dpp_outcome`, `dpp_err_class`, `dpp_err_code`. Values that cross a sub-process boundary travel **inside the request document** (D7), never as DPPs.

| # | Shape | Configuration |
|---|---|---|
| 1 | **Start** (Data Passthrough) | Input = the event JSON (CONTRACTS s3), as published on topic `supplier.disruption`. |
| 2 | **Set Properties "Init"** | `dpp_cid` = event `correlation_id` (empty: keep an inherited `dpp_cid` if any; still empty: Unique Id and log a WARN; only the publisher may invent one). `dpp_tenant_id`, `dpp_event_id`, `dpp_supplier_id` from the event (profile `SG_JSON_Event_Disruption`). `dpp_t0` = now in ms. |
| 3 | **Notify** INFO | `SG_Disruption_Correlate start cid=<dpp_cid> tenant=<dpp_tenant_id> event=<dpp_event_id>`. Never the body or a key. |
| 4 | **Decision "Event valid?"** (comparison *regex*, as Uday's `Tenant valid?`) | three checks (use a Data Process Groovy step if one Decision per field is too clumsy): `event_id ^EVT-[0-9]+$`, `tenant_id ^TEN-[A-Z0-9]+$`, `supplier_id ^SUP-[0-9]+$`. False -> error E3 (section 6), no outbound call. **As built (revision 38):** a missing or invalid body, `event_id`, `tenant_id` or `supplier_id` is ignored with the log text `SG_EVENT_INVALID`; no E3 error is returned. |
| 5 | **Try/Catch** (outer) | wraps shapes 6-23. Catch -> section 6 path C. |
| 6 | **Message "read request: supplier"** | `{"correlation_id":"{1}","tenant_id":"{2}","supplier_id":"{3}"}`, `{1}`=`dpp_cid`, `{2}`=`dpp_tenant_id`, `{3}`=`dpp_supplier_id` (this is `SG_JSON_Get_Request` without `item_id`). Literal braces are written `'{'` in Boomi Messages. |
| 7 | **Process Call** -> `SG_Sub_Get_Supplier` | *Wait for process to complete* ON, *Abort if process fails* ON **(verify the checkbox labels)**; returned documents continue down the line. Output: 1 document. |
| 8 | **Data Process (Groovy) "Classify" + Decision "Has error key?"** | top-level `error` present -> `dpp_err_code` = `error.code`. True and `NOT_FOUND` -> **supplier-missing branch**: `dpp_supplier_json` = `null`, `dpp_pos_json` = `[]`, jump to shape 17 (Django flags the event and returns `{risk_case_id:null, flagged:true}`). True and any other code -> path A. False -> continue. **As built (revision 38):** a failed supplier read, including `NOT_FOUND`, goes to the Exception `SG_ERP_READ_FAILED`; there is no supplier-missing branch. |
| 9 | **Set Properties** | `dpp_supplier_json` = the `supplier` object only (Groovy extracts `.supplier`; ~1 KB, fine in a DPP). |
| 10 | **Message "read request: POs"** | same body as shape 6. |
| 11 | **Process Call** -> `SG_Sub_Get_Open_POs_By_Supplier` | same settings as shape 7. |
| 12 | **Classify + Decision "Has error key?"** | any error -> path A. **As built (revision 38):** Exception `SG_ERP_READ_FAILED`. |
| 13 | **Decision "count = 0?"** | on `purchase_orders.count`. True: `dpp_pos_json` = `[]`, `dpp_item_count` = 0, jump to shape 17 (Django answers `{risk_case_id:null, no_impact:true}`: a normal end). False: continue. |
| 14 | **Set Properties** | `dpp_pos_json` = the `purchase_orders.results` array (Groovy). Demo (3 POs) and TC-03 (6 POs, ~6-10 KB) are fine in a DPP. |
| 15 | **Data Process (Groovy) "Item ids"** | from `results[].lines[].item_id` emit **one document per distinct `item_id`**, body `{"correlation_id":"<cid>","tenant_id":"<tenant>","item_id":"<id>"}` (values from the DPPs); set `dpp_item_count`; if the count exceeds 25 raise error class VALIDATION. Use all open-PO lines, not only those Django will call "affected": Django decides that from the outage window, N-08 does not duplicate the logic. |
| 16 | **Branch** (3 paths; Boomi runs path 1 over the whole batch, then path 2, then path 3) | path 1 inventory, path 2 alternates, path 3 snapshot + Django call. DPPs set in paths 1-2 are visible in path 3 (same execution). |
| 16a | Path 1: **Process Call** `SG_Sub_Get_Inventory` (all item documents in ONE call; the HTTP shape inside runs once per document **(verify)**) -> **Data Process (Groovy) "Collect inventory"** -> **Stop** | Groovy reads ALL returned documents: any top-level `error` -> `dpp_err_class`/`dpp_err_code`, path A; else concatenate every `inventory.results[]` into ONE JSON array -> `dpp_inv_json`, emit one document. |
| 16b | Path 2: **Process Call** `SG_Sub_Get_Alternate_Suppliers` -> **Collect alternates** (same pattern, key `alternate_suppliers`) -> `dpp_alt_json` -> **Stop** | `capacity: null` must stay null (no coercion). |
| 16c | Path 3 = shape 17 onward (section 4.1). Shapes 8 and 13 jump to the first shape of path 3 (the "resume" Message), skipping paths 1-2: their DPPs keep the default `[]`. | |

Why no Document Cache any more: the first spec joined many small per-item documents through a cache. With Process Call each call returns its documents to the caller and one Groovy step collapses them into an array, so there is no cache component. If the script cannot see the whole batch **(verify: a Data Process script runs once per batch and can read every document)**, put a Combine Documents shape (JSON array) before it.

**Parallel option.** To cut wall time replace paths 1 and 2 of the Branch by a **Flow Control** shape (2 threads) **(verify)**. Do this only if the section 7 measurement misses the budget.

## 4. Shape by shape: snapshot and case

### 4.1 Assemble (path 3 of the Branch)

| # | Shape | Configuration |
|---|---|---|
| 17 | **Message "resume"** (starts path 3; gives exactly one document) | `{"correlation_id":"{1}"}` |
| 18 | **Data Process** `Build snapshot` (Groovy) | Reads `dpp_supplier_json`, `dpp_pos_json`, `dpp_inv_json`, `dpp_alt_json`, `dpp_event_id`; emits ONE document = the POST body (4.3). Rules: emit **only** the allowed keys (4.2), Django rejects unknown snapshot keys with 400; drop the `correlation_id` and `count` envelope fields; copy values **as received** (money stays `{"amount":"..","currency":".."}` strings, dates stay strings, `capacity` null stays null, integers stay numbers); `captured_at` = now, UTC, `yyyy-MM-dd'T'HH:mm:ss'Z'`. |
| 19 | **Notify** | `snapshot cid=.. event=.. pos=<n> inv=<n> alt=<n>` (counts only). |

### 4.2 What Django accepts (read from `backend/apps/integrations/callback_serializers.py` and `snapshot_checks.py`)

`POST /api/v1/internal/risk-cases`, SYSTEM role only. Body `{event_id, snapshot}`. Allowed snapshot keys: `captured_at` (required, timezone-aware ISO), `supplier` (object or null), `purchase_orders[]`, `inventory[]`, `alternate_suppliers[]`, `shipments[]`, `supplier_history[]` (lists optional, max 5000 rows, rows are objects). Unknown key -> 400. Duplicate `po_id` -> 400. Tenant ids inside rows must equal the key's tenant. Text over the DB limits (ids 40, item name 200) and numbers or money out of range -> 400 (nothing is written).

### 4.3 Field-by-field mapping (sub-process output -> snapshot)

Source column = path inside the document the Process Call returns (section 1).

| Snapshot field | Source | Rule |
|---|---|---|
| `event_id` (body, outside the snapshot) | event `event_id` (`dpp_event_id`) | exact |
| `snapshot.captured_at` | clock | UTC ISO-8601 with `Z` |
| `snapshot.supplier` | `SG_Sub_Get_Supplier` -> `.supplier` | whole object 1:1 (`supplier_id, tenant_id, name, tax_id, category, city, country, status, risk_level, on_time_delivery_pct, quality_score, capacity_per_week, contact_email, disruption_history[]`); `null` when the ERP answered `NOT_FOUND` |
| `snapshot.purchase_orders[]` | `SG_Sub_Get_Open_POs_By_Supplier` -> `.purchase_orders.results[]` | each PO 1:1 incl. `lines[]` and money objects (`po_id, tenant_id, supplier_id, order_date, expected_date, status, amount{amount,currency}, lines[{line_no,item_id,item_name,qty,due_date,unit_price{amount,currency}}]`) |
| `snapshot.inventory[]` | union over all item calls of `SG_Sub_Get_Inventory` -> `.inventory.results[]` | rows 1:1 (`tenant_id, item_id, item_name, location_id, on_hand, reserved, safety_stock, daily_demand`); do not compute available stock; one item may yield several rows (locations) |
| `snapshot.alternate_suppliers[]` | union over all item calls of `SG_Sub_Get_Alternate_Suppliers` -> `.alternate_suppliers.results[]` | rows 1:1 (`tenant_id, item_id, supplier_id, qualified, lead_time_days, unit_price{amount,currency}, capacity`); `capacity` null stays null; `qualified=true` is fixed inside the sub |
| `snapshot.shipments` | not fetched | omit the key |
| `snapshot.supplier_history` | not fetched | omit the key (history is inside `supplier.disruption_history`) |
| dropped | top-level `correlation_id`, wrapper key envelope, `count` | not part of the snapshot |

Body sample (illustrative values; the real ones come from the ERP at run time, the demo must produce exposure `491400.00 INR` and 2 affected POs, **PO-1001 and PO-1002**):

```json
{
  "event_id": "EVT-000123",
  "snapshot": {
    "captured_at": "2026-12-02T10:15:02Z",
    "supplier": {"supplier_id": "SUP-1008", "tenant_id": "TEN-ACME", "name": "...", "capacity_per_week": null, "disruption_history": []},
    "purchase_orders": [{"po_id": "PO-1001", "tenant_id": "TEN-ACME", "supplier_id": "SUP-1008", "status": "OPEN",
      "expected_date": "2026-12-03", "amount": {"amount": "420000.00", "currency": "INR"},
      "lines": [{"line_no": 1, "item_id": "ITM-501", "item_name": "...", "qty": 500, "due_date": "2026-12-03",
                 "unit_price": {"amount": "84.00", "currency": "INR"}}]}],
    "inventory": [{"tenant_id": "TEN-ACME", "item_id": "ITM-501", "location_id": "LOC-01", "on_hand": 120,
                   "reserved": 20, "safety_stock": 50, "daily_demand": 40}],
    "alternate_suppliers": [{"tenant_id": "TEN-ACME", "item_id": "ITM-501", "supplier_id": "SUP-2001", "qualified": true,
                   "lead_time_days": 2, "unit_price": {"amount": "84.00", "currency": "INR"}, "capacity": 400}]
  }
}
```

### 4.4 The Django call

| # | Shape | Configuration |
|---|---|---|
| 20 | **Set Properties "Set POST headers"** | Request headers of `SG_HTTP_POST_RiskCase_v2`, set as dynamic document properties: `X-Api-Key` = the SYSTEM key of `TEN-ACME`, copied at run time from property `django_api_key` of the Process Property component `SG_PP_Django` (see the note below); `X-Correlation-ID` = `dpp_cid`; `Idempotency-Key` = `<dpp_tenant_id>:<dpp_event_id>` (Django ignores it today, harmless, kept for symmetry with U-06); `Content-Type`, `Accept` = `application/json`. **No tenant is sent**: Django takes it from the key (the only accepted auth for SYSTEM callers is the `X-Api-Key` header, `ApiKeyAuthentication`). An event of another tenant than the key's gets 404. |
| 21 | **Connector** `SG_HTTP_Django` + `SG_HTTP_POST_RiskCase_v2` | connect 3 s, read 8 s. **Retry** (Try/Catch Retry Count 2, All Errors) on this call only, when `dpp_post_status` matches `^(-1\|429\|502\|503\|504)$`: the endpoint is idempotent per `event_id` (a repeat returns 200 with the same case). Never retry other 4xx. The waits are fixed by Boomi (retry 1 immediate, retry 2 after about 10 s); see *As built* below. |
| 22 | **Decision on HTTP status** (track property *Base - Application Status Code* `meta.base.applicationstatuscode`, as Uday's `ERP status 200?`, kept in `dpp_post_status`; `-1` = no answer) | table 4.5; wiring in *As built* below |
| 23 | **Notify**, then end | `SG_Disruption_Correlate done cid=.. tenant=.. event=.. http=<code> case=<id|none> outcome=<..> ms=<now-dpp_t0>`. The optional entry wrapper returns `{correlation_id, risk_case_id, case_status, outcome}`. |

**As built and measured (2026-12-23), shapes 20-22.**

- Flow: Set POST headers -> **Branch** (1 Send, 2 Check).
- Branch 1 (Send): **Try/Catch** (Retry Count 2, All Errors) -> POST (`SG_HTTP_Django` / `SG_HTTP_POST_RiskCase_v2`) -> Notify status -> Set `dpp_post_status` -> **Decision "Temporary error?"** `^(-1|429|502|503|504)$`. True: **Exception** (title `SG_DJANGO_TEMPORARY`), which triggers the retry. False: End. Catch: Notify `SG_POST_GAVE_UP: 3 tries failed` -> End.
- Branch 2 (Check): **Decision "Django accepted?"** `^(200|201|409)$`. True: End. False: **Exception** `SG_DJANGO_POST_FAILED`, which stops the process.
- **No answer is not a connector error.** With nothing listening on Django's port the HTTP Client connector does not raise an error: it returns application status code `-1`. The retry pattern must include `-1`; without it there is only one try.
- **Waits are fixed by Boomi's Try/Catch.** Retry 1 is immediate, retry 2 comes after about 10 s (measured about 11 s). They cannot be set to 1 s and 2 s; this is an accepted deviation. A run with Django down takes 13 s in total.
- **Test mode does not perform Try/Catch retries**; only a deployed run shows them.

**Clean version (revision 38, not packaged or deployed).**

- A missing or invalid body, `event_id`, `tenant_id` or `supplier_id` is ignored with the log text `SG_EVENT_INVALID`.
- A failed read of supplier, POs, inventory or alternates goes to an Exception titled `SG_ERP_READ_FAILED`, which stops the whole process; nothing is sent to Django.
- The gave-up text is `SG_POST_GAVE_UP: 3 tries failed (no answer from Django, or status 429/502/503/504). {1}`.
- The test-only event EVT-900002 is removed.

**Where the key goes (settled, as built). The key is stored in the shared Process Property component `SG_PP_Django` (property `django_api_key`), not as a fixed value in the operation. The step "Set POST headers" copies it at run time into dynamic document properties, and `SG_HTTP_POST_RiskCase_v2` only has a replacement variable for `X-Api-Key`. **Never export, commit or paste `SG_PP_Django` with the key filled in; leave that component out of any export.** Uday's U-10 spec uses the same component, so do not change it without Uday.

### 4.5 Django responses and what N-08 does (re-checked 2026-12-01 against merged `risk_cases.py` and `views.py`: 201 new case, 200 existing / `no_impact` / `flagged`, 400 range or snapshot, 409 flagged event, 404 unknown or foreign event, all unchanged)

| HTTP | Body | Meaning | N-08 action | `outcome` |
|---|---|---|---|---|
| 201 | `{risk_case_id, status:"ANALYZING", risk_level, risk_score, exposure{amount,currency}, affected_po_count, data_quality_flags[], correlation_id}` | new case, already moved RECEIVED -> ANALYZING | success, log, end | `CASE_CREATED` |
| 200 | same body, existing case (a case still in RECEIVED is moved to ANALYZING and its analysis scheduled first) | duplicate or redelivered event (U-08: "treat 200 as already started") | success, log `duplicate`, end | `CASE_EXISTS` |
| 200 | `{risk_case_id:null, no_impact:true}` | valid event, no affected PO line | success, **no case**, end | `NO_IMPACT` |
| 200 | `{risk_case_id:null, flagged:true}` | supplier missing in the snapshot, event flagged for data correction | success, no case, end | `FLAGGED` |
| 400 | error body `VALIDATION_ERROR` | snapshot rejected (unknown key, range, duplicate PO) | no retry, path B, class VALIDATION | `FAILED_VALIDATION` |
| 401 / 403 | `UNAUTHENTICATED` / `FORBIDDEN` | key wrong, disabled, or wrong role | no retry, path B, class AUTH, alert (config error) | `FAILED_AUTH` |
| 404 | `NOT_FOUND` | event unknown or of another tenant | **final, no retry**, path B, class NOT_FOUND; typical cause: event published to the topic without Django intake, or the key of the wrong tenant | `FAILED_NOT_FOUND` |
| 409 | `CONFLICT` "event is flagged for data correction" | event already flagged (e.g. TC-02) | final, no retry, log only, **not** an alert | `EVENT_FLAGGED` |
| 429 | `RATE_LIMITED` | throttled | transient, retried (shape 21); if all 3 tries fail the process stops with an error | - |
| 502, 503, 504, `-1` (no answer) | - | Django down | retried (retry 1 immediate, retry 2 after about 10 s), then `SG_POST_GAVE_UP` and the process stops with an error (planned class: DOWNSTREAM, timeout: TRANSIENT). Other 5xx are not retried | `FAILED_DOWNSTREAM` |



## 5. Agent invocation (the hand-off to N-09)

### The two options

| | (a) Boomi Agent Steps in N-08, then post to `/analysis` | (b) Django runs the agents via N-09 `AnalysisTrigger` (`AGENT_BACKEND=boomi\|claude\|mock`); Boomi only creates the case |
|---|---|---|
| Where the agents run | Boomi calls Agent Garden: `SG Supplier Risk Analyst` (id `fa1f773c-b314-4cf5-ab69-44b999467cd3`, prompt v1.3.0, **not deployed**, draft) and `SG Recovery Planner` (id `b5f2f51a-0b4e-41e6-998d-e04031f2a9d0`, deployment `1142f95b-7b4a-466f-a895-89a2140068ac`, Agent Garden Production) | Django calls the same agents through the Agent Garden API for `AGENT_BACKEND=boomi`; Claude API for `claude`; fixtures for `mock` |
| Prerequisite | Agent Control Tower account + Agent Step in Integration (note in `boomi/agents/recovery_planner/README.md`: not done yet); agents reachable from the account that runs N-08 (both live in Uday's account) | Agent Garden API credentials in Django `.env`, only for `boomi` |
| Input the agents need | `agent_input.schema.json`: event, snapshot, **`impact`**, `data_quality_flags`. `impact` is computed by Django (N-04) and is **not** in the 201 body, so Boomi would need a new internal read endpoint | Django already has case, impact and snapshot ("N-09 must feed the agents the case's own impact", N-07 note) |
| Round / re-analysis | Boomi must send `round` = the case's `analysis_round` (not in the 201 body). A REJECTED -> ANALYZING re-run starts inside Django, so a second trigger path from Django to Boomi is needed anyway | the same `AnalysisTrigger` serves the first run and every re-analysis round |
| Persistence | Boomi POSTs the Risk Analyst output, then the Recovery Planner output to `POST /api/v1/internal/risk-cases/{id}/analysis` (`{kind, payload, round}`; 201 done, 422 invalid -> re-ask once, 409 final) | Django calls `record_analysis()` in-process |
| Demo timing | two LLM calls (5-20 s each) inside the Boomi process; the < 10 s acceptance would have to be measured before them | not in the N-08 path; case exists ~2 s after the event, the analysis lands later and the UI shows ANALYZING |
| Offline / quota | no fallback if Agent Control Tower or the model is down | `claude` and `mock` fallbacks, same schemas (CONTRACTS s8) |
| Who | Uday's account + ACT + backend endpoint | N-09 backend session; no extra Boomi work |

### Recommendation: (b)

Reasons: (1) the agents' input needs Django's `impact` and `analysis_round`, which only Django holds, and (a) forces a new internal endpoint plus a second trigger for re-analysis; (2) the 5 s and 10 s budgets stay measurable because the LLM is outside the path; (3) `AGENT_BACKEND` already gives the offline fallback; (4) Agent Control Tower is not set up and is a hard prerequisite of (a). Boomi Agentstudio is still shown: with `AGENT_BACKEND=boomi` the N-05/N-06 agents answer.

Consequences:
- N-08 ends at the Django 201/200. No Agent Step, no `/analysis` call in this process. The spec for (a) is kept in the appendix.
- **No backend dependency left (checked against merged `collaboration`):** N-09 already wired the trigger. `move_to_analyzing()` in `backend/apps/integrations/risk_cases.py` calls `schedule_analysis(case)` right after the RECEIVED -> ANALYZING transition, and `/internal/risk-cases` runs it for a new case and for a healed one (a case still in RECEIVED). Which agents run is decided by Django's `AGENT_BACKEND` (`mock` / `claude` / `boomi`); the default `none` does nothing (log + audit only), so a case then sits in ANALYZING without agents. Set `AGENT_BACKEND` before the demo.



## 6. Error handling and correlation

Correlation id: `dpp_cid` comes from the event and goes on every outbound call: in the body `correlation_id` to the four sub-process reads (inside the request document, D7; the subs forward it as `X-Correlation-ID` to the ERP) and in header `X-Correlation-ID` to Django. Django's 201/200 body returns `correlation_id`; N-08 compares it with `dpp_cid` (mismatch: WARN, keep Django's). Every Notify line starts `cid=`. Never log keys, headers or bodies.

| Path | Trigger | Action |
|---|---|---|
| E3 (validation) | shape 4 false | Message `{"error":{"code":"VALIDATION_ERROR","message":"event invalid","details":{"field":"<f>"},"correlation_id":"{1}"}}`; Notify; end. No retry and no dead letter (it can never succeed), only a log row. **As built:** ignored with log text `SG_EVENT_INVALID` (4.4). |
| A (ERP read failed) | an `error` document from any `SG_Sub_Get_*` (section 1), or an exception on a Process Call | `dpp_err_class` from the code: `VALIDATION_ERROR` -> VALIDATION, `DOWNSTREAM_ERROR` -> DOWNSTREAM, `DOWNSTREAM_TIMEOUT` -> TRANSIENT; build E1/E2 (Uday's `boomi/processes/README.md`); go to D. **As built:** Exception `SG_ERP_READ_FAILED` stops the process, nothing is sent to Django; the classes and D are planned. |
| B (Django rejected) | failures in table 4.5 | error document with Django's `error.code`; go to D. As built for the POST (4.4): temporary answers (`-1`, 429, 502, 503, 504) are retried first; any status other than 200, 201 or 409 then raises `SG_DJANGO_POST_FAILED`, which stops the process. |
| C (Catch) | outer Try/Catch: any other exception (script bug, runtime) | `dpp_err_class` = DOWNSTREAM; message sanitised (first 200 chars, never the body); go to D. |
| D (dead letter, U-11) | A, B, C | Route the **original event document**, `dpp_err_class`, `dpp_cid`, `dpp_tenant_id`, `dpp_event_id` to U-11's error process (name from U-11, **(verify)** with Uday; extension `dead_letter_process`). Until U-11 exists: **Throw Exception** carrying `cid` and class, so the U-08 subscriber's Catch does not acknowledge the message and Event Streams redelivers; this is safe because `/internal/risk-cases` is idempotent. Retryable classes: TRANSIENT, DOWNSTREAM. Non-retryable (VALIDATION, AUTH, NOT_FOUND): dead letter at once, no redelivery loop. |

Class vocabulary = `Execution.error_class` of U-06 (`VALIDATION | AUTH | BUSINESS | TRANSIENT | DOWNSTREAM`, plus NOT_FOUND here, mapped to VALIDATION if U-11 wants the five). The 409 `EVENT_FLAGGED` and the outcomes `FLAGGED` and `NO_IMPACT` are not errors.



## 7. Timing budget

Targets: **< 10 s** from N-08 start to a RiskCase with AffectedPOs (N-08 acceptance) and **< 5 s** from the simulate click to a new case (Roop's demo). Every figure is an **estimate** for a local runtime, local mock ERP and local Django, except the Event Streams hop, which is **measured** (U-08: publish to subscriber 2-3 s). Replace with measured values in `boomi/TEST_LOG.md` (section 9).

What changed against the first spec: the four reads are Process Calls inside one runtime (no HTTP hop to a listener, no basic-auth handshake), so each read costs only the ERP call (~0.1-0.25 s) plus sub-process start (~0.05 s). Inventory and alternates run **once per path for the whole batch of items**, but the ERP call inside still runs once per item.

| Step | Demo (SUP-1008, 3 POs, 1 item) | TC-03 (SUP-1020, 6 POs, 4-5 items) |
|---|---|---|
| Django simulate -> intake -> publish to the listener | 0.3-0.5 s | same |
| `SG_Publish_Event` -> topic -> subscriber starts (**measured 2-3 s**) | 2-3 s | same |
| Subscriber -> Process Call N-08, init, validate | 0.1-0.2 s | same |
| `SG_Sub_Get_Supplier` + `SG_Sub_Get_Open_POs_By_Supplier` (2 sub-process calls, ~0.2-0.3 s each) | 0.4-0.6 s | 0.4-0.7 s |
| Per item: inventory + alternates (2 ERP GETs each; paths run one after the other) | 0.4-0.5 s | 4-5 items x 0.4-0.5 = 1.6-2.5 s (about half with Flow Control, 2 threads) |
| Collect + Groovy assemble | 0.1-0.2 s | 0.2-0.3 s |
| `POST /internal/risk-cases` (engine, DB, transition) | 0.2-0.4 s | 0.3-0.6 s |
| **N-08 only** | **~1.2-1.9 s** | **~2.8-4.3 s** |
| **Total including the Event Streams hop** | **~3.6-5.6 s** | **~5.2-7.9 s** |

Reading: N-08 alone is far inside 10 s in both cases. The **5 s simulate path is at risk only because of the Event Streams hop** (2-3 s measured). Levers, in order: (1) use `SG_Disruption_Direct` (U-08 fallback: the listener starts the correlation, no topic) for the live demo if the measured total misses 5 s; the cost is that Event Streams is labelled fallback on the slide; (2) Flow Control threads (section 3); (3) ask Uday for batch reads by `item_ids[]`; (4) warm the connections with one dummy simulate before the demo (the first call after idle is the slow one; also the first Process Call after a redeploy). Decision rule: if the demo total exceeds 4.5 s on 3 consecutive runs, use lever 1. The demo scenario (1 item) is the one that has to fit 5 s; TC-03 only needs 10 s.

## 8. Connection settings (no environment extensions)

Environment extensions are **blocked** in `BIMBA-OPCUA-Test`, so nothing below is an extension: values go straight into the component, and no secret goes into git or this spec. The consequence: changing a URL later means editing the connection (or redeploying), and the connection is attached to the environment by Uday.

| Setting | Where | Value |
|---|---|---|
| Django base URL | connection `SG_HTTP_Django` > URL | `http://localhost:8000` when Django (the Docker compose backend, `BACKEND_PORT` default 8000) runs **on Uday's PC ESI-PC28**, or `http://localhost:8010` if that PC publishes the backend on 8010 (`BACKEND_PORT=8010`). **Django must run on Uday's PC, or be reachable from it** (a teammate's Django needs a URL his runtime can reach, e.g. a tunnel or LAN host; `host.docker.internal` is for the other direction, container -> runtime, and is not used here). Decide the port with Uday before the connection is typed in. |
| Django path | operation `SG_HTTP_POST_RiskCase_v2` | `/api/v1/internal/risk-cases` |
| Django timeouts | connection `SG_HTTP_Django` | connect 3000 ms, read 8000 ms |
| Django SYSTEM API key | Process Property `SG_PP_Django` > `django_api_key`, see 4.4 | key of tenant `TEN-ACME`, typed by the user |
| Item loop cap | Groovy constant in shape 15 | 25 |
| Retries | Try/Catch around shape 21 | Retry Count 2; waits fixed by Boomi: immediate, then about 10 s (measured about 11 s; 13 s in total with Django down) |
| Dead-letter process | Process Call in path D | U-11 process name, open (section 6) |

One API key = one tenant, so the key serves `TEN-ACME` only. A second demo tenant needs a Decision on `dpp_tenant_id` that selects a second `X-Api-Key` value, or a second operation. A key of the wrong tenant gives 404 (final).

Not in N-08: the read credentials (the subs reuse `SG_HTTP_MockERP`, `http://localhost:8081`, auth none). Uday attaches `SG_HTTP_Django` to the environment and deploys N-08 as one package (section 1b, item 3).

## 9. Test plan and `boomi/TEST_LOG.md` entries

Prerequisites: the four `SG_Sub_Get_*` deployed and tested by Uday; the subscriber hand-off done (or the entry listener used); Django and mock ERP seeded and running where section 8 says; a `TEN-ACME` API key typed into the connection or operation; the `DisruptionEvent` exists in Django first (`POST /api/v1/demo/simulate-disruption`), because `/internal/risk-cases` requires it.

Add these rows to `boomi/TEST_LOG.md` (columns: date, who, process, scenario, result, note), all `NOT RUN` at first:

| Process | Scenario | Input | Expected |
|---|---|---|---|
| SG_Disruption_Correlate | **DEMO**: factory outage creates the case | `data/scenarios/demo.json` (EVT-000123, or a fresh `EVT-9xxxxx` from simulate), SUP-1008 | HTTP 201, `ANALYZING`, `affected_po_count` 2 = **PO-1001 and PO-1002** (PO-1003 evaluated, not affected), exposure `491400.00 INR`, in **< 10 s** from N-08 start |
| SG_Disruption_Correlate | **TC-03**: all open POs evaluated | `tc03_multiple_open_pos.json` (SUP-1020) | all 6 open POs fetched (the `purchase_orders.count` and the snapshot counts in the Notify line agree, PO-1007..PO-1012 evaluated), 5 affected, exposure `537649.00 INR`; one Process Call per path carrying one document per distinct item |
| SG_Disruption_Correlate | Simulate -> case < 5 s | simulate click or `POST /demo/simulate-disruption` | case visible in `/risk-cases` within 5 s (section 7 decision rule); record the three timings (publish, subscriber start, case created). **2026-12-28: FAIL, about 6 s on the demo scenario (publish start to 201); N-08's own acceptance limit is 10 s** |
| SG_Disruption_Correlate | Subscriber hand-off | publish an event on the topic | `SG_Subscribe_Disruption` Notify line followed by the N-08 `start`/`done` lines with the same `cid=` |
| SG_Disruption_Correlate | Duplicate event | same event twice (`tc09_duplicate_event`) | 2nd run HTTP 200, same `risk_case_id`, `CASE_EXISTS`, one case |
| SG_Disruption_Correlate | Unknown supplier (TC-02) | `tc02_unknown_supplier.json` | Django does not publish (no Boomi call); if sent straight to the entry listener: supplier read returns `error.code NOT_FOUND` -> `supplier:null` -> `{risk_case_id:null, flagged:true}`, a repeat gives 409; no case **As built (revision 38):** the run stops with `SG_ERP_READ_FAILED` and nothing is sent to Django |
| SG_Disruption_Correlate | No impact | event whose POs are all outside the window | 200 `no_impact:true`, `NO_IMPACT`, no case |
| SG_Disruption_Correlate | No alternates (input side of TC-05) | `tc05_no_alternates.json` | `alternate_suppliers` empty in the snapshot, case created, data-quality flag present |
| SG_Disruption_Correlate | Inventory sufficient (input side of TC-04) | `tc04_inventory_sufficient.json` | case created, shortage false per engine |
| SG_Disruption_Correlate | ERP down / timeout (TC-08 side) | stop the mock ERP | a sub-process returns an `error` document or throws: path A, class DOWNSTREAM or TRANSIENT, no Django call, message not acknowledged or dead-letter row, correct `cid` in the log (as built: Exception `SG_ERP_READ_FAILED`; only the supplier read failure has been exercised) |
| SG_Disruption_Correlate | Django down / 5xx | stop Django (deployed run; test mode does not retry) | 3 tries (retry 1 immediate, retry 2 after about 10 s), each `-1`, then `SG_POST_GAVE_UP: 3 tries failed` and the process stops with an error after about 13 s; after Django returns, redelivery yields exactly one case (redelivery not tested yet) |
| SG_Disruption_Correlate | Wrong or missing API key | bad `X-Api-Key` | 401, no retry, class AUTH, no key in any log line |
| SG_Disruption_Correlate | Key of another tenant | key of `TEN-OTHER` | 404, no retry, NOT_FOUND, nothing created (`tenant_isolation.json`) |
| SG_Disruption_Correlate | Snapshot invalid | doctored sub-process reply with a duplicate PO | 400 VALIDATION, no retry, dead letter |
| SG_Disruption_Correlate | correlation id end to end | any run | same `cid` in the event, the four `SG_Sub_Get_*` log lines, N-08 lines, Django `X-Correlation-ID` and audit rows |
| SG_Disruption_Correlate | Malformed event | `tenant_id` = `acme` | E3, no outbound call (as built: ignored, log text `SG_EVENT_INVALID`) |
| SG_Disruption_Correlate_Entry | Entry listener round trip (optional) | POST the `demo.json` event | `{correlation_id, risk_case_id, case_status:"ANALYZING", outcome:"CASE_CREATED"}` |

Tick the N-08 acceptance boxes from the first two rows only.

## 10. Build order for the day the four `SG_Sub_Get_*` land (about 3 h)

1. Ask Uday for the one-line deployed-and-ran-once confirmation (1d in section 1c); the rest of section 1c is verified.
2. Follow the checklist in section 11: connection, profiles, operation, then the process.
3. Build the happy path first (shapes 1-3, 6-19, 20-23) and run the DEMO row.
4. Add classification, paths A-D, the retry (as built, 4.4), the optional entry wrapper; run the remaining rows. The retry can only be checked on a deployed process, not in test mode.
5. Export the components to `boomi/processes/correlation/export/` leaving out `SG_PP_Django` (check `grep -ri "sgk_\|password\|api-key" export` is clean, see 4.4), tell Uday that `SG_Disruption_Correlate` is deployable, he makes the subscriber edit (1b), update TEST_LOG.

## 11. Build checklist for the person clicking in the Boomi UI

Who: Claude in the browser pane with the user signed in to Uday's training account. Rules: work only in folder **`SupplyGuard/Correlation`** (create it under `SupplyGuard` if missing); never open, save or edit a component outside it; only **one** new connection; stop and ask if Boomi says the connection quota is exhausted; the user types the API key, Claude never sees it. Stop and ask before every Deploy. Do each numbered item completely before the next.

Before starting: confirm Uday's ping (the four `SG_Sub_Get_*` are deployed). Check **Settings > Account > Connection quota** that one Standard (Test) slot is free **(verify the page name)**.

Components, in this order:
1. **Folder** `SupplyGuard/Correlation`.
2. **Profile** `SG_JSON_Snapshot_Request` (JSON): import the sample in 4.3 (object: `event_id` string; `snapshot` object with `captured_at`, `supplier` object, `purchase_orders[]`, `inventory[]`, `alternate_suppliers[]`). Because Groovy builds the body the profile is documentation only; keep it loose (array elements as objects).
3. **Profile** `SG_JSON_Case_Response` (JSON): import the 201 body of 4.5.
4. **Connection** `SG_HTTP_Django` (HTTP Client): URL per section 8 (ask the user which port), authentication None, connect timeout 3000 ms, read timeout 8000 ms.
5. **Operation** `SG_HTTP_POST_RiskCase_v2` (HTTP Client, connection #4): method POST, path `/api/v1/internal/risk-cases`, request profile #2, response profile #3, Return HTTP errors **on**, request headers `Content-Type`, `Accept`, `X-Correlation-ID` (variable), `Idempotency-Key` (variable), `X-Api-Key` (replacement variable only, no value in the operation; the user types the key into `SG_PP_Django` > `django_api_key`, see 4.4).
6. **Process** `SG_Disruption_Correlate`. Add the shapes in this order and wire them as in sections 3-4:
   1. Start: Data Passthrough.
   2. Set Properties "Init" (`dpp_cid`, `dpp_tenant_id`, `dpp_event_id`, `dpp_supplier_id`, `dpp_t0`).
   3. Notify INFO (start line).
   4. Decision "Event valid?" -> False: E3 Message + Return Documents. (as built: invalid events are ignored with `SG_EVENT_INVALID`, 4.4)
   5. Try/Catch (outer; not the POST retry, see 6.11) -> Try path continues; Catch path: Message (path C error) + Stop for now.
   6. Message "read request: supplier" -> Process Call `SG_Sub_Get_Supplier` (Wait ON, Abort on fail ON) -> Data Process "Classify" -> Decision "Has error key?" -> Set Properties `dpp_supplier_json`.
   7. Message "read request: POs" -> Process Call `SG_Sub_Get_Open_POs_By_Supplier` -> Classify -> Decision "Has error key?" -> Decision "count = 0?" -> Set Properties `dpp_pos_json`.
   8. Data Process "Item ids" -> Branch (3 paths).
   9. Path 1: Process Call `SG_Sub_Get_Inventory` -> Data Process "Collect inventory" -> Stop.
   10. Path 2: Process Call `SG_Sub_Get_Alternate_Suppliers` -> Data Process "Collect alternates" -> Stop.
   11. Path 3: Message "resume" -> Data Process "Build snapshot" -> Notify (counts) -> Set Properties "Set POST headers" -> POST with retry and status check as in 4.4 *As built* (Branch; Try/Catch Retry Count 2 around `SG_HTTP_Django` / `SG_HTTP_POST_RiskCase_v2`; Decision "Temporary error?"; Decision "Django accepted?").
   12. Wire the jumps: supplier `NOT_FOUND` and `count = 0` go to the "resume" Message; errors go to path A (E1/E2 Message then dead-letter / Throw Exception, section 6). As built (revision 38) every failed ERP read, supplier `NOT_FOUND` included, goes to the `SG_ERP_READ_FAILED` Exception instead (4.4).
7. **Test run** (Test Mode) with the `demo.json` event as the input document: expect the Notify lines, one Process Call per read, `http=201` and `outcome=CASE_CREATED` (Django must be running and the event must already exist in Django).
8. **Optional**: Process `SG_Disruption_Correlate_Entry` (WSS listener, Process Call to #6, Return Documents).
9. **Ask Uday** to attach `SG_HTTP_Django` to `BIMBA-OPCUA-Test`, create a package of `SG_Disruption_Correlate`, deploy it, then edit and redeploy `SG_Subscribe_Disruption` (section 1b).
10. **Export** the N-08 components' XML to `boomi/processes/correlation/export/`; leave out `SG_PP_Django` (4.4). Update `boomi/TEST_LOG.md`.



## 12. Before the real deployment

1. Done in revision 38: the test-only event (EVT-900002) is removed. Packages 1.0 and 2.0 both contain it and must not be used for the real deployment.
2. Done in revision 38: the gave-up text now says "no answer from Django, or status 429/502/503/504".
3. Done in revision 38: a failed ERP read stops the run (`SG_ERP_READ_FAILED`).
4. Done (seen 2026-12-28): Uday moved `SG_Subscribe_Disruption` to `SG-Gateway-Test`. Subscriber version 3 calls N-08 (wait for completion, abort on error) and N-08 runs as a sub-process packaged inside it; it is not listed on its own. Uday reports package `m1228.122145`, bundling N-08 revision 38 and the four `SG_Sub_Get_*`: **if N-08 or any `SG_Sub_Get_*` changes, the subscriber must be redeployed.** The standalone package 2.0 is no longer deployed.
5. Connection slots: on 2026-12-23 package 2.0 ran on `SG-Gateway-Test` next to `SG_Execute_Approved_Action` (U-10) and the Licensing page stayed at 3 used / 0 free. Processes in the same environment that use the same connection share the slot, so N-08 and U-10 can be deployed together on `SG-Gateway-Test`. On 2026-12-28 the Standard (Test) licences were 2 used, 1 available.

Checks of revision 38: Test mode on the `BIMBA-OPCUA-Test` runtime (2026-12-23), then deployed inside the subscriber (2026-12-28: 201, redelivery 200, invalid event ignored). See `boomi/TEST_LOG.md`.

Known limits:

- An unknown supplier stops the run with an error instead of sending `supplier:null`, so Django does not get to flag the event.
- Only the supplier read failure was exercised; the PO, inventory and alternates failure paths were checked in the component XML only.
- Publish start to 201 on 2026-12-28: about 6 s (demo) and 7 s (TC-03), 9 s in an earlier run. That is over the "< 5 s" simulate target; N-08's acceptance limit is 10 s.
- Still not tested: real 401/403/422/500 answers from Django on the POST (400 and 404 were seen in Test mode), real 429/502/503/504 answers, timeouts on N-08's POST, another tenant's key, redelivery after a failed run, a no-impact event.

## Appendix: option (a), in case the team chooses it later

After shape 22 returns 201: (1) read the case: needs a **new** internal read endpoint returning `impact`, `analysis_round`, `data_quality_flags` (not present, backend change); (2) Message `agent_input` per `ai/schemas/agent_input.schema.json` (`agent: RISK_ANALYST`), **Agent Step** -> Risk Analyst (needs the Agent Control Tower account and a deployed v1.3.0); (3) POST `/api/v1/internal/risk-cases/{id}/analysis` with `{kind:"RISK_ANALYSIS", payload, round}` and `X-Api-Key`: 201 continue, 422 re-ask once then dead-letter, 409 stop; (4) Message `agent_input` for `RECOVERY_PLANNER` including `risk_analysis`, Agent Step -> Recovery Planner, POST with `kind:"RECOVERY_PLAN"`. Timeout per agent 30 s. The case moves to PENDING_APPROVAL inside Django when the plan is recorded (CLOSED for TC-05). Re-analysis after a rejection would still need Django to call Boomi, so (a) never removes the Django-side trigger.
