# boomi/processes/execution/ - SG_Execute_Approved_Action (Uday, U-10)

Task U-10: one Boomi process that takes an **approved** recovery action from Django, writes it to the (mock) ERP exactly once, re-reads the PO to verify, reports the result to Django and publishes `recovery.status`.
Nothing here was built in Boomi by Claude (no Boomi access). This is the click-by-click spec; Uday builds it, then exports the components into `boomi/processes/execution/export/` (see the end).
No secrets in this folder: only the NAMES of environment extensions / env vars appear.
Revision (U-10 specfix, 2026-12-03): applies the Opus review. Boomi now verifies the approval with a read-only Django GET before any ERP write (hard rule 6), dispatch is synchronous with no retry, secrets have one name each, and one new connection `SG_HTTP_Django` carries both Django calls. Still a spec: no component below has been built.

**Build finding (2026-12-23): the Boomi HTTP Client has no PATCH** (its HTTP Method list is GET, POST, PUT, DELETE), and the operation's Connector Action must be **Send** for a request body to be sent (the default "Get" sends no body, even with Method POST). Decision (Uday): the ERP gets a **POST alias** of the PO update. Contract for Nikhil (mock-erp now, N-20 Django ERP later): `POST /erp/purchase-orders/{po_id}` must behave exactly like `PATCH /erp/purchase-orders/{po_id}` (same body, same `Idempotency-Key`, `X-Tenant-ID`, `X-Correlation-ID` and `X-Api-Key` headers, same status codes and error bodies, same `Idempotent-Replayed` header, same request-log entry in `GET /erp/_requests` with the method recorded as received). Everywhere below, the operation formerly named `SG_HTTP_POST_PurchaseOrderUpdate` is `SG_HTTP_POST_PurchaseOrderUpdate` (Connector Action = Send, Method = POST), and "PATCH" means this POST alias.

Data-pipeline analogy: Django hands over a job row (one approved change). The process is a transactional load step: validate the row, write to the target with an idempotency key (so a re-run never double-loads), re-read the target to prove the write landed (post-load check), then write the audit/result row back to the source system and emit a "job finished" message on a topic.

## Hard rules (every one has a test row in `boomi/TEST_LOG.md`, "U-10 TEST PLAN")
1. **No ERP write without an approval reference.** `approval_id` empty or malformed -> no PATCH (an empty one never equals the verified id, so it already fails S2c).
2. **A rejected option never reaches the ERP (TC-06).** Django only sends an `ExecutionRequest` for an APPROVE decision; the process still refuses a request with no `approval_id`, and the TC-06 check is `GET /erp/_requests` showing no PATCH for the rejected PO.
3. **The case becomes RECOVERED only after the PO is re-read and the change is confirmed (TC-07).** The process sends `verified: true` only after the compare in step V passes. Django also downgrades `SUCCEEDED` without `verified: true` to `FAILED / BUSINESS`.
4. **Never call the ERP without `X-Tenant-ID`** (the mock ERP treats a missing header as all tenants).
5. No secrets in git or logs. The Django key and the ERP key live in environment extensions.
6. **Boomi does not trust the request body.** Before the PATCH, step S2c calls Django `GET /api/v1/internal/executions/{execution_id}/` with the Django SYSTEM key and proceeds only when `approved` is true, the execution is `RUNNING`, and `approval_id`, `attempt`, `tenant_id`, `option_type`, `risk_case_id`, `recommendation_id` and `proposed_action` of the request equal the verified values; the verified values are the ones used everywhere afterwards. `X-Tenant-ID` for the ERP comes from the verified Django answer, never from the request. Any 404, 401/403, non-RUNNING, mismatch or Django unreachable = no PATCH.

## Layout
```
boomi/processes/execution/
  README.md                          this file
  profiles/
    SG_Execute_Approved_Action.request.json    input = Django ExecutionRequest (the process listener body)
    SG_Execute_Approved_Action.response.json   output on success or business/transient failure (HTTP 200)
    SG_ERP_PO_Patch.request.json               body sent to PATCH /erp/purchase-orders/{po_id}
    SG_Django_Execution_Result.request.json    body sent to POST /internal/executions/{id}/result
    (errors: reuse ../profiles/SG_Error.response.json)
  samples/                           request/response examples (success reschedule, supplier switch, split, ERP timeout, mismatch, invalid input) + ERP replies
  export/                            (after building) exported component XML
```

## Naming (Component Locking is OFF; the `SG_` prefix is the lock; folder `SupplyGuard`)
| Kind | Name |
|---|---|
| Process | `SG_Execute_Approved_Action` |
| Reused connections | `SG_HTTP_MockERP` (U-07, ERP at `http://localhost:8081`), `SG_ES_Events` (U-08) |
| ONE new connection (not yet created) | `SG_HTTP_Django` (HTTP Client, base URL = environment extension `URL`; used for the verify GET and the result POST; shared with N-08, see "Connection budget") |
| Process Property components | `SG_PP_MockERP` (existing, `erp_api_key`), NEW `SG_PP_Django` (`django_api_key` = the Django SYSTEM key, Password, extensible) |
| HTTP Client operations | `SG_HTTP_POST_PurchaseOrderUpdate`, `SG_HTTP_GET_PurchaseOrder`, `SG_HTTP_GET_ExecutionVerify`, `SG_HTTP_POST_ExecutionResult` |
| WSS listener operation | `SG_WSS_ExecuteApprovedAction` |
| Event Streams operation | `SG_ES_Publish_RecoveryStatus` (topic `recovery.status`) |
| JSON profiles | `SG_JSON_Execute_Verify` (Django verify answer, new: import a sample with the fields listed in S2c), `SG_JSON_Execute_Request`, `SG_JSON_Execute_Response`, `SG_JSON_ERP_PO_Patch`, `SG_JSON_Django_Result`, `SG_JSON_ERP_PO_Response`, `SG_JSON_Error` (existing) |
| API Service | `SG_API_Execute` |

### Connection budget (check Manage > Licensing before building)
Licence (`docs/BOOMI_ENV.md` sections 3, 8, 9): only **one** free HTTP connection slot remains in the Test class. This process therefore adds exactly ONE connection:
- ERP calls (PATCH, re-read GET): reuse `SG_HTTP_MockERP` (base URL `http://localhost:8081`). No new connection.
- Django calls (verify GET and result POST, both `http://localhost:8000`): ONE new connection `SG_HTTP_Django`. It takes the last free slot, so **Nikhil's N-08 must reuse `SG_HTTP_Django` and must not create a second Django connection** (he was told he has one free slot; tell him this exact name). Whoever builds first creates it; the other picks it in the connector shape.
- Django auth is not stored in the connection: the SYSTEM key is sent as a request header taken from `SG_PP_Django.django_api_key` (an extensible Process Property whose value is set only under Manage > Environments > Extensions; N-08 may use the same property). So the key is **not hard-coded in any exported XML**. Connection components are **never exported** into git from this task (only the process and operation XML), and the export check at the end greps for key names.
Record the slot count actually found (and that `SG_HTTP_Django` took it) in `docs/BOOMI_ENV.md` after the first build. Nothing is built yet.

## Environment extensions (Manage > Environments > Extensions, environment `SG-Gateway-Test`; nothing environment-specific in components)
| Field | Where | Local value | Notes |
|---|---|---|---|
| ERP base URL | connection `SG_HTTP_MockERP` extension `URL` | `http://localhost:8081` | connect 5000 ms, read 30000 ms |
| ERP API key | Process Property `SG_PP_MockERP.erp_api_key` | the value of `MOCK_ERP_API_KEY` the ERP runs with | sent as `X-Api-Key`; never logged |
| Django base URL | connection `SG_HTTP_Django` extension `URL` | `http://localhost:8000` (no path, **no trailing slash**; the runtime is on the host; Django in docker publishes 8000) | connect 5000 ms, read 10000 ms (the same connection serves the verify GET and the result POST) |
| Django SYSTEM key (Boomi -> Django) | Process Property `SG_PP_Django.django_api_key` | a tenant-bound **SYSTEM** API key created in Django for `TEN-ACME`. Secret name in this spec: `DJANGO_SYSTEM_API_KEY_FOR_BOOMI`; the value lives only in the Boomi environment extension, never in git, chat or logs | sent as `X-Api-Key` on the verify GET and the result POST |

**Two different secrets, two names.** `BOOMI_EXECUTE_API_KEY` (+ path `BOOMI_EXECUTE_PATH`) is the Django -> gateway key that `execution_trigger.py`, `settings.py` and `.env.example` already use. `DJANGO_SYSTEM_API_KEY_FOR_BOOMI` is the opposite direction (Boomi -> Django). They must never be the same value.
| Event Streams token | connection `SG_ES_Events` extension | as U-08 | |

Both runtime-2 extension sets are needed because the process is deployed on the gateway runtime (see "Gateway").

## Input contract (the listener body = Django `ExecutionRequest`, `backend/apps/workflow/hooks.py`)
| Field | Type | Rule enforced by the process |
|---|---|---|
| `execution_id` | string | `^EXE-[A-Za-z0-9-]+$` (Django ids are `EXE-000012`); it is the ERP `Idempotency-Key` and the key in the result URL |
| `tenant_id` | string | `^TEN-[A-Z0-9]+$` |
| `risk_case_id` | string | not empty (`RC-000045`); must equal the verified value; the verified value is used in the ERP `reason`, the logs and the `recovery.status` message |
| `approval_id` | string | **not empty**, `^APR-[A-Za-z0-9-]+$` (assumed pk shape; confirm, see Gaps) |
| `recommendation_id` | string | not empty (`REC-000101`); informational |
| `option_type` | enum | `ALTERNATE_SUPPLIER`, `SPLIT_ORDER`, `REVISED_SCHEDULE` are executable. `INVENTORY_TRANSFER` is **not** (no inventory write in the ERP, see Gaps): the process reports FAILED / BUSINESS `option_type not supported by ERP write API` |
| `proposed_action` | object | `{"po_id":"PO-1001","change":{...}}`; `po_id` matches `^PO-[0-9]+$`; `change` fields by option (from `ai/schemas/recovery_plan.schema.json`): REVISED_SCHEDULE `expected_date` (ISO date); ALTERNATE_SUPPLIER `supplier_id` (+ optional `qty`, `item_id`); SPLIT_ORDER `supplier_id`, `qty` (+ optional `item_id`); S3 copies only the four ERP keys (`expected_date`, `supplier_id`, `qty`, `item_id`) from the **verified** `change`; a key that Django's stored `proposed_action` does not have (or lacks) fails S2c as `MISMATCH:proposed_action` |
| `correlation_id` | string (uuid) | else a generated Unique Value |
| `attempt` | integer >= 1 | echoed back to Django unchanged (Django rejects a stale attempt with 409); must equal the verified `attempt` |

The body is **claims, not facts**: `tenant_id`, `approval_id`, `attempt`, `option_type`, `risk_case_id`, `recommendation_id` and `proposed_action` are compared in S2c with what Django itself says about `execution_id`; the verified values win and are the only ones used afterwards.

## Output contract (HTTP 200 always; check for the `error` key first, as for the SG_Get_* processes)
Success or failure after the process ran: `profiles/SG_Execute_Approved_Action.response.json`:
`{"correlation_id","execution_id","status":"SUCCEEDED|FAILED","verified":true|false,"error_class":null|"...","error":null|"...","erp_status":200,"django":{"http_status":200,"case_status":"RECOVERED","retryable":false},"event_published":true}`.
Error body (`SG_Error` shape, `{"error":{code,message,details,correlation_id}}`) when the process could not identify or verify the execution (bad tenant / bad `execution_id` / unparsable body / failed verification), or when the ERP says another run owns the key: nothing is posted to Django, and in the first three cases nothing goes to the ERP.
Codes: `VALIDATION_ERROR` (format problems in S2a/S2b), `EXECUTION_NOT_VERIFIED` (S2c: Django said 404 / 401 / 403 / not RUNNING / not approved / a field differs / unreachable; `details.reason` is one of `NOT_FOUND`, `AUTH`, `NOT_RUNNING`, `NOT_APPROVED`, `MISMATCH:<field>`, `UNREACHABLE`), `ERP_IN_FLIGHT` (ERP 409 IN_FLIGHT: another run owns this execution). All are error bodies (HTTP 200); in none of them is anything posted to Django, and for the first two no ERP write has happened. `EXECUTION_NOT_VERIFIED` and `ERP_IN_FLIGHT` are new `SG_Error` `code` values introduced by this spec. Django-reporting problems after the ERP step show up inside `django.http_status` (`0` = could not reach Django), never as an error body, because the ERP result must not be lost (see error table, row D*).

## Flow
```
Django ExecutionRequest (attempt n)
   |  POST /ws/rest-sg/supplyguard/v1/executions/ApprovedAction/  (gateway key)
   v
[Start: WSS listener SG_WSS_ExecuteApprovedAction]
   v
[S2 Init (claims only): DPP_CLAIM_*, DPP_EXE, DPP_CID]
   v
[S2a Decision tenant valid?]--no--> [E3 error body] -> Return Documents
   v yes
[S2b Decision execution_id valid?]--no--> [E4 error body] -> Return Documents
   v yes
[S2c HTTP GET Django /api/v1/internal/executions/{id}/ (SYSTEM key) -> Data Process compare]
   |--404 / 401 / 403 / non-RUNNING / not approved / mismatch / Django down--> [E5 error body EXECUTION_NOT_VERIFIED, nothing posted] -> Return Documents
   v verified
[S2d Set Properties: replace DPP_TENANT/APR/ATTEMPT/OPT/RC/REC/PO/ACTION from the verified answer, blank the DPP_CLAIM_* (X-Tenant-ID for the ERP = verified tenant_id)]
   v
[S3 Data Process (Groovy, reads only the verified DPPs): validate approval_id, option_type, po_id, change; build PATCH body; set DPP_VALID, DPP_ERR]
   v
[S3a Decision DPP_VALID=true?]--no--> [R1 set FAILED / VALIDATION or BUSINESS] ----------------------+
   v yes  (NO ERP CALL BEFORE THIS POINT PASSES)                                                       |
[S4 Try/Catch (Retry Count 0)] [Set Properties ERP headers] [HTTP PATCH /erp/purchase-orders/{po}] |
   |catch: timeout / refused -> [map via error table] -------------------------------------------------+
   v
[S5 Decision on application status code]
   200 -> [S6 HTTP GET /erp/purchase-orders/{po}] -> [V Data Process verify] -> verified? --no--> [R2 FAILED / BUSINESS "verification mismatch"]
   409 IN_FLIGHT -> [E6 error body ERP_IN_FLIGHT, nothing posted] -> Return Documents
   other 4xx/5xx -> [map ERP error body -> error_class]                                                       |
   v yes                                                                                                |
[R0 status=SUCCEEDED, verified=true] <------------------------------------------------------------------+ (all branches merge at R)
   v
[R Message: Django result body] -> [S7 Try/Catch (retry 2)] [HTTP POST /api/v1/internal/executions/{id}/result, X-Api-Key]
   v
[S8 Decision Django answered 200/409?]  (409 = stale/not running, logged, not retried)
   v
[S9 Try/Catch] [Event Streams publish recovery.status]   (publish failure never changes the result)
   v
[S10 Message response] -> [Notify INFO log] -> Return Documents
```

## Build steps (click by click; shared lessons from `boomi/processes/README.md` apply)

Lessons applied (all from U-07/U-08/U-09):
- **HTTP Client resource path elements are concatenated with NO slashes.** One static element `erp/purchase-orders/` followed by one replacement-variable element `po`. For Django: static `/api/v1/internal/executions/`, variable `exe`, then `/` (verify GET) or `/result` (result POST).
- **Django path-joining rule.** Extension `URL` = `http://localhost:8000` with no trailing slash and no path. Every Django resource path starts with one `/` and includes the `/api/v1/` prefix, so there is no double or missing slash between host and path. The final URLs must be exactly `http://localhost:8000/api/v1/internal/executions/EXE-000012/` (GET, trailing slash) and `http://localhost:8000/api/v1/internal/executions/EXE-000012/result` (POST, no trailing slash). If Boomi inserts or drops a slash between base URL and path, read the URL from the Django access log on the first live run and adjust the leading `/` of the first path element.
- The listener answers **HTTP 200 with a JSON body**; errors are JSON bodies with an `error.code`; it cannot read request headers, so `DPP_CID` = body `correlation_id`, else a Unique Value.
- The HTTP Client connector exposes no document properties: read the status from **Decision > Meta Data > Application Status Code**, and the response body from the Current Data.
- Message shape: write a literal `{` as `'{'`.
- A Message shape cannot merge JSON; build the PATCH body and the result body with a **Data Process (Groovy) step** (a small script) or with one Message per fixed shape. Variables only for fixed shapes.
- Copy a process with "Copy Component Dependents" unticked, then re-pick listener and connector operations.

**S0 Components first**
1. JSON profiles: import each file from `profiles/` (Create > Profile > JSON > Import). Names as in the table. Raw ERP PO reply: import `samples/erp_get_po.200.json` as `SG_JSON_ERP_PO_Response`.
2. Connection `SG_HTTP_Django` (HTTP Client, URL default `http://localhost:8000`, auth None; skip if N-08 already created it, never create a second one) and Process Property component `SG_PP_Django` with `django_api_key` (Password, extensible; if a Password property cannot be an extension use a Text property marked sensitive).
3. HTTP Client operations (all use connection `SG_HTTP_MockERP` except the third; Return HTTP Errors **ON** if offered, else see "Two behaviours" in `../README.md`; request profile type for PATCH/POST = JSON, response profile type JSON):
   - `SG_HTTP_POST_PurchaseOrderUpdate`: PATCH, Resource Path elements: static `erp/purchase-orders/` + variable `po`. Request headers defined: `Idempotency-Key`, `X-Tenant-ID`, `X-Correlation-ID`, `X-Api-Key`, `Content-Type: application/json`, `Accept: application/json`. Request profile `SG_JSON_ERP_PO_Patch`.
   - `SG_HTTP_GET_PurchaseOrder`: GET, same path elements, headers `X-Tenant-ID`, `X-Correlation-ID`, `X-Api-Key`, `Accept`; no `Idempotency-Key` on GET. Response profile `SG_JSON_ERP_PO_Response`.
   - `SG_HTTP_GET_ExecutionVerify`: GET, connection `SG_HTTP_Django`, path elements static `/api/v1/internal/executions/` + variable `exe` + static `/`. Request headers: `X-Api-Key`, `X-Correlation-ID`, `Accept`. Response profile `SG_JSON_Execute_Verify` (fields `execution_id`, `tenant_id`, `status`, `attempt`, `risk_case_id`, `recommendation_id`, `option_type`, `approval_id`, `approval_decision`, `proposed_action`, `approved`). The endpoint exists (`GET /api/v1/internal/executions/<id>/`, trailing slash, `backend/apps/integrations/executions.py` `execution_verification`); import the profile from `samples/django_verify.200.json`. Its `proposed_action` is the stored request payload. `approved` is true only when the execution is RUNNING and the decision is APPROVE; 404 covers unknown, malformed and other-tenant ids.
   - `SG_HTTP_POST_ExecutionResult`: POST, connection `SG_HTTP_Django`, path elements static `/api/v1/internal/executions/` + variable `exe` + static `/result` (the Django route is `.../<id>/result` with NO trailing slash, so send none). Request headers: `X-Api-Key`, `X-Correlation-ID`, `Content-Type: application/json`, `Accept`. Request profile `SG_JSON_Django_Result`.
4. WSS listener operation `SG_WSS_ExecuteApprovedAction`: Create (POST), request profile `SG_JSON_Execute_Request`, response profile `SG_JSON_Execute_Response`, Return Application Error Responses ON.
5. Event Streams operation `SG_ES_Publish_RecoveryStatus` on connection `SG_ES_Events`: Produce, topic `recovery.status` (created in U-08), message properties `correlation_id`, `tenant_id`, `execution_id`, `idempotency_key` (= execution_id).

**S1 Start** = connector shape, operation `SG_WSS_ExecuteApprovedAction`.

**S2 Set Properties "Init" (claims only).** Everything read from the inbound body is an unverified **claim** and is stored under claim names: `DPP_CLAIM_TENANT` = `tenant_id`; `DPP_CLAIM_APR` = `approval_id`; `DPP_CLAIM_ATTEMPT` = `attempt`; `DPP_CLAIM_OPT` = `option_type`; `DPP_CLAIM_RC` = `risk_case_id`; `DPP_CLAIM_REC` = `recommendation_id`; `DPP_CLAIM_ACTION` = the whole `proposed_action` object as JSON text, produced by a **Groovy Data Process step that reads the RAW inbound document text with JsonSlurper and serialises `proposed_action` from that**. Never read it through a JSON profile element or Set Properties > Current Data of a profile: Boomi drops keys the request profile does not define (e.g. an extra `change.supplier_id`), so check 7 would pass and the extra-key test row could never show `MISMATCH`. `DPP_EXE` = `execution_id` (it is the URL key, so it is the one value used both as claim and as key; S2c proves Django knows it) and `DPP_CID` = `correlation_id`. Add a Decision "DPP_CID empty?" -> true: Set Properties `DPP_CID` = Unique Value. **The inbound document is not kept**: there is no `DPP_REQUEST`, and no later step may read `proposed_action`, `change`, `option_type`, `risk_case_id` or `recommendation_id` from the inbound body. The only DPPs the claims feed are the comparisons in S2c; after S2c passes they are never read again.

**S2a Decision "Tenant valid?"** (mandatory, no ERP and no Django call on false): `DPP_CLAIM_TENANT` starts with `TEN-` AND matches `^TEN-[A-Z0-9]+$` (the regex is checked in a small Groovy step and written into `DPP_TENANT_OK`; a Decision on `DPP_TENANT_OK = true`). This only checks the format of the claim; the tenant actually used afterwards is the verified one from S2c. Run both format checks in one script if you prefer; the two Decisions must exist anyway. False -> Message E3:
```
E3: {"error":{"code":"VALIDATION_ERROR","message":"tenant_id is required and must match TEN-[A-Z0-9]+","details":{"field":"tenant_id"},"correlation_id":"{1}"}}
```
**S2b Decision "execution_id valid?"** (`^EXE-[A-Za-z0-9-]+$`). False -> Message E4:
```
E4: {"error":{"code":"VALIDATION_ERROR","message":"execution_id is required and must match EXE-...","details":{"field":"execution_id"},"correlation_id":"{1}"}}
```
`{1}` = `DPP_CID`. Both error branches -> Notify (INFO) -> Return Documents. Here, and only here, Django is not told (there is no trustworthy id to address).

**S2c Verify the execution with Django (before any ERP call).** Connector `SG_HTTP_GET_ExecutionVerify` (parameter `exe` = `DPP_EXE`; headers `X-Api-Key` = `SG_PP_Django.django_api_key`, `X-Correlation-ID` = `DPP_CID`; **wrap the connector in a Try/Catch with Retry Count 0**: a refused connection or a timeout must land in the catch path and become check 1 `UNREACHABLE` (error body E5), not an uncaught process failure; there is no retry, a failure here is final). Read the Application Status Code (catch path = status 0), keep the verified answer as the Current Data / DPP `DPP_V_DOC` (JSON text), then a Data Process (Groovy) compares it with the claims. Proceed only when **all** hold:
| # | Check | On failure (`details.reason`) |
|---|---|---|
| 1 | Django answered 200 | 404 -> `NOT_FOUND`; 401/403 -> `AUTH`; 5xx / timeout / refused -> `UNREACHABLE` |
| 2 | verified `status` = `RUNNING` | `NOT_RUNNING` |
| 3 | verified `approved` = true | `NOT_APPROVED` |
| 4 | verified `approval_id` = `DPP_CLAIM_APR` | `MISMATCH:approval_id` |
| 5 | verified `attempt` = `DPP_CLAIM_ATTEMPT` (compare as strings, or parse both to integers, so `1` vs `"1"` is not a false mismatch) | `MISMATCH:attempt` |
| 6 | verified `tenant_id` = `DPP_CLAIM_TENANT` | `MISMATCH:tenant_id` |
| 7 | verified `proposed_action` is **exactly, symmetrically equal** to `DPP_CLAIM_ACTION`: parse both as JSON and compare the whole object recursively; any key present on only one side (an extra OR a missing key, at any depth, e.g. an extra `change.supplier_id`), any different value or type = mismatch. Do NOT iterate only the verified keys | `MISMATCH:proposed_action` |
| 8 | verified `option_type` = `DPP_CLAIM_OPT` | `MISMATCH:option_type` |
| 9 | verified `risk_case_id` = `DPP_CLAIM_RC` and verified `recommendation_id` = `DPP_CLAIM_REC` | `MISMATCH:risk_case_id` / `MISMATCH:recommendation_id` |
On any failure: **no ERP call**, error body E5 `EXECUTION_NOT_VERIFIED` with the reason, log ERROR (no key, no body), Return Documents.
**Policy for a failed verification: nothing is posted back to Django.** A 404/401/403 has no valid target; for a non-RUNNING or mismatching execution, posting would let a forged or stale request flip a real execution (and Django would answer 409 anyway). A legitimate execution that fails here stays `RUNNING` and is picked up by the reconciliation sweep (U-11). Only after S2c passes does the process post FAILED/VALIDATION (S3 and later).
**After S2c passes: replace, then discard the claims.** A Set Properties step (reading only `DPP_V_DOC`) sets `DPP_TENANT` = verified `tenant_id`, `DPP_APR` = verified `approval_id`, `DPP_ATTEMPT` = verified `attempt`, `DPP_OPT` = verified `option_type`, `DPP_RC` = verified `risk_case_id`, `DPP_REC` = verified `recommendation_id`, `DPP_PO` = verified `proposed_action/po_id`, and `DPP_ACTION` = verified `proposed_action` (the document S3 reads). Set every `DPP_CLAIM_*` to empty so a later step cannot pick them up by mistake. Everything downstream (the ERP `X-Tenant-ID`, the PATCH body, the ERP `reason`, the Django result body, the `recovery.status` event, the logs) uses only these verified DPPs, so a forged `risk_case_id` or `option_type` can never reach the ERP text or the event. Because checks 7-9 are exact, the claims and the verified values are identical on the success path anyway; the replacement is the second line of defence. The old self-comparison is removed.

**S3 Data Process "Validate + build PATCH body"** (Custom Scripting, Groovy; output document = the PATCH body, DPPs set by the script). **Input = `DPP_ACTION` and the verified DPPs from S2c only; never the inbound body.** Rules, in this order, first failure wins (`DPP_VALID=false`, `DPP_ERR_CLASS`, `DPP_ERR_MSG`):
| # | Check | On failure |
|---|---|---|
| 1 | `approval_id` present and matches `^APR-[A-Za-z0-9-]+$` | `VALIDATION`, `approval_id missing or malformed; no ERP write without an approval` |
| 2 | `option_type` in {ALTERNATE_SUPPLIER, SPLIT_ORDER, REVISED_SCHEDULE} | INVENTORY_TRANSFER -> `BUSINESS`, `option_type INVENTORY_TRANSFER is not supported by the ERP write API`; any other value -> `VALIDATION`, `unknown option_type` |
| 3 | `po_id` matches `^PO-[0-9]+$` | `VALIDATION` |
| 4 | change fields for the option present and well-formed: REVISED_SCHEDULE `expected_date` ISO; ALTERNATE_SUPPLIER `supplier_id` `^SUP-[0-9]+$`; SPLIT_ORDER `supplier_id` and `qty` (integer > 0) | `VALIDATION` |
| 5 | build body: copy `expected_date`, `supplier_id`, `qty`, `item_id` only if present in the **verified** `change` (`DPP_ACTION`); add `approval_id` = `DPP_APR` and `reason` = `SupplyGuard <DPP_RC> <DPP_OPT>` (verified values); no other keys (ERP rejects unknown keys with 400) | - |
Never log or store the body outside the DPPs. Keep a copy of the expected values in DPPs for the verify step: `DPP_EXP_DATE`, `DPP_EXP_SUPPLIER`, `DPP_EXP_QTY`, `DPP_EXP_ITEM`.

**S3a Decision "DPP_VALID = true?"** false -> go to R1 (set `DPP_STATUS=FAILED`, `DPP_VERIFIED=false`, `DPP_ERP_STATUS=0` and the error DPPs, skip ERP). This is the guard for hard rules 1/2.

**S4 ERP write.** Try/Catch around the PATCH with **Retry Count 0**. Boomi's Try/Catch retries on any error, including a read timeout, and a retry after a timeout would hit the ERP's IN_FLIGHT lock and add another 30 s. Configure: Try/Catch shape > Retry Count = 0 (no retry for timeout, 5xx or refused); Django's reconciliation re-dispatch covers retries instead. Inside: Set Properties "ERP headers" (`Idempotency-Key` = `DPP_EXE`, `X-Tenant-ID` = `DPP_TENANT` (the verified value from S2c, never the request body), `X-Correlation-ID` = `DPP_CID`, `X-Api-Key` = `SG_PP_MockERP.erp_api_key`), then Connector `SG_HTTP_POST_PurchaseOrderUpdate` (parameter `po` = `DPP_PO`, body = output of S3). Catch path -> S4c.
**S5 Decision "Application Status Code"** (compare as number; save it to `DPP_ERP_STATUS`):
- `200` -> store the PATCH response in DPP `DPP_PATCH_RESP` (needed for `change_type` and `created_po.po_id`), go to S6.
- `409` with `details.reason` = `IN_FLIGHT` -> **do not report to Django and do not publish**: another run owns this execution and will report. Return error body E6 `{"error":{"code":"ERP_IN_FLIGHT","message":"another run of this execution is in progress; not reported","details":{"reason":"IN_FLIGHT"},"correlation_id":"{1}"}}` and Return Documents.
- anything else -> read `error.code` of the ERP body (Groovy or profile element) and map with the table below -> R.
**S4c Catch path:** error message contains `timed out` -> `DPP_ERP_STATUS=0`, class `TRANSIENT`, message `ERP did not answer in time (timeout); the write may have been applied`; otherwise (refused, DNS, SSL) -> class `DOWNSTREAM`, message `ERP unreachable`. -> R.

**S6 Verify (step V).** Connector `SG_HTTP_GET_PurchaseOrder` (same `po`, headers as GET). For a SPLIT the verifier also GETs the new PO (`created_po.po_id` from `DPP_PATCH_RESP`, `DPP_PO2`). Data Process (Groovy) compares **only the fields this action changed**:
| option / `change_type` | pass when |
|---|---|
| REVISED_SCHEDULE (RESCHEDULE) | PO `status` = `OPEN` and every line `due_date` = `expected_date` (and header `expected_date` = it; confirm the ERP recomputes the header in the first live run) |
| ALTERNATE_SUPPLIER, whole PO (REASSIGN) | PO `supplier_id` = `supplier_id` |
| ALTERNATE_SUPPLIER with `qty` or SPLIT_ORDER (SPLIT) | the new PO (`DPP_PO2`) exists with `supplier_id` = `supplier_id`, `split_from_po_id` = `po_id`, line `qty` = `qty`; the original PO line is reduced by `qty` (or removed when `qty` equals the line) |
| all | `last_change.approval_id` on the PO = `DPP_APR` (proof the ERP stored our approval) |
Pass -> `DPP_VERIFIED=true`, `DPP_STATUS=SUCCEEDED`. Any difference, or the GET itself fails (non-200 or exception) -> `DPP_VERIFIED=false`, `DPP_STATUS=FAILED`, class `BUSINESS`, message `ERP change not verified: <field> expected <x>, found <y>` (no secrets, no full bodies). Django agrees with this mapping: `SUCCEEDED` without `verified=true` = `FAILED / BUSINESS`. A failed verification is NOT retried by Boomi (the change may be in the ERP; a human must look).

**R Build the Django result body.** Message shape `SG_JSON_Django_Result`:
```
'{'"status":"{1}","attempt":{2},"verified":{3},"response_status":{4},"response_payload":{5},"error_class":{6},"error":{7}'}'
```
`{1}` `DPP_STATUS`; `{2}` `DPP_ATTEMPT` (number, not quoted); `{3}` `DPP_VERIFIED`; `{4}` `DPP_ERP_STATUS` (or `null` when 0); `{5}` JSON object with the **ERP-confirmed** facts only: `{"change_type":..,"po_id":..,"created_po_id":..,"verified_fields":[..]}` (no tokens, no full PO; Django redacts and caps at 20 KB anyway), or `null`; `{6}` quoted `error_class` or `null`; `{7}` quoted `error` or `null` (escape quotes in the message; keep it under 2000 chars). For FAILED, Django requires both `error_class` and `error`; for SUCCEEDED set both to `null`.

**S7 POST to Django.** Try/Catch **Retry Count 2** (safe: Django treats the identical result again as a no-op 200). Set Properties headers `X-Api-Key` = `SG_PP_Django.django_api_key` (secret `DJANGO_SYSTEM_API_KEY_FOR_BOOMI`), `X-Correlation-ID` = `DPP_CID`; Connector `SG_HTTP_POST_ExecutionResult` (parameter `exe` = `DPP_EXE`). Read the Application Status Code into `DPP_DJ_STATUS`, response body `case_status` / `retryable` into `DPP_DJ_CASE` / `DPP_DJ_RETRY`.
**S8 Decision on `DPP_DJ_STATUS`:** `200` -> normal. `409` (stale attempt or execution not running) -> log WARN `stale result, Django kept its own state`, no retry, continue. `404` -> the key is not bound to this tenant or the execution is unknown: log ERROR, continue. `401/403` -> ERROR (key wrong). Catch/5xx after the retries -> `DPP_DJ_STATUS=0`. Whatever happens, the process continues to S9/S10 and the response shows `django.http_status`. A result that Django could not store is **not** retried by Django on its own: the execution stays `RUNNING` and only the process log (cid, execution_id, status) has the outcome. The reconciliation sweep that belongs to task U-11 (not built yet) re-dispatches `RUNNING` executions older than N minutes with the same `execution_id` and attempt; S2c passes again and the ERP replays the stored answer by idempotency key, so the PO is not written twice. Until U-11 exists a lost callback needs a manual re-dispatch.

**S9 Publish `recovery.status`.** Message `SG_Event_RecoveryStatus`: `{"risk_case_id":"{1}","execution_id":"{2}","status":"{3}","correlation_id":"{4}","time":"{5}"}` with `{5}` = current time ISO-8601 UTC (Set Properties > Date `DPP_TIME`, format `yyyy-MM-dd'T'HH:mm:ss'Z'`). Try/Catch around `SG_ES_Publish_RecoveryStatus`; on failure set `DPP_PUB=false`, log WARN, **do not change the result**. The status published is the status that was reported to Django (so a verification mismatch publishes `FAILED`).

**S10 Response + Notify.** Message from `profiles/SG_Execute_Approved_Action.response.json`; Notify INFO: `SG_Execute cid=<DPP_CID> tenant=<DPP_TENANT> exe=<DPP_EXE> po=<DPP_PO> opt=<DPP_OPT> erp_status=<DPP_ERP_STATUS> status=<DPP_STATUS> verified=<DPP_VERIFIED> django=<DPP_DJ_STATUS>`. Never log the keys, the headers or response bodies. Connector request/response logging off. Return Documents.

## Error handling table
`error_class` values are the Django ones. "Boomi retry" = retried inside the process (same `Idempotency-Key`); "Django retry" = the user's `POST /executions/{id}/retry` (re-sends the same `execution_id`; only when `retryable`: TRANSIENT or DOWNSTREAM and `retry_count` < `EXECUTION_MAX_RETRIES`). Django never re-sends a lost result by itself (see S8); a lost callback is U-11's sweep. Django waits up to 40 s for this synchronous process with zero retries.

| # | Situation | ERP status | Django `status` / `error_class` | Boomi retry | Django retry | Message to Django |
|---|---|---|---|---|---|---|
| X1 | S2c: Django 404 / 401 / 403 / unreachable | no call | **no report** (error body `EXECUTION_NOT_VERIFIED`) | none | n/a; U-11 sweep if legitimate | reason in `details` |
| X2 | S2c: non-RUNNING, not approved, or a mismatch (`approval_id`, `attempt`, `tenant_id`, `option_type`, `risk_case_id`, `recommendation_id`, `proposed_action`) | no call | **no report** | none | n/a | `EXECUTION_NOT_VERIFIED` + reason |
| V1 | verified, but `approval_id` does not match `APR-...` | no call | FAILED / VALIDATION | none | no (not retryable) | `approval_id missing or malformed; no ERP write without an approval` (an empty request `approval_id` never gets here: it fails X2) |
| V2 | bad `option_type`, `po_id`, change fields | no call | FAILED / VALIDATION | none | no | what field failed |
| V3 | `INVENTORY_TRANSFER` | no call | FAILED / BUSINESS | none | no | `not supported by the ERP write API` |
| V4 | tenant / `execution_id` invalid | no call | **no report** (error body, HTTP 200) | none | n/a | `VALIDATION_ERROR` body |
| E1 | ERP 400 `VALIDATION_ERROR` (e.g. missing Idempotency-Key, qty without supplier, bad body) | 400 | FAILED / VALIDATION | none | no | ERP `error.message` |
| E2 | ERP 401 (our ERP key wrong) | 401 | FAILED / AUTH | none | no | `ERP rejected the integration credential` (never the key) |
| E3 | ERP 404 `NOT_FOUND` (PO unknown or other tenant's) | 404 | FAILED / BUSINESS | none | no | ERP message |
| E4 | ERP 422 `BUSINESS_RULE` (PO not OPEN, date before order date, supplier not qualified, qty too big, already with that supplier) | 422 | FAILED / BUSINESS | none | no | ERP message |
| E5 | ERP 409 `CONFLICT`, `details.reason = IN_FLIGHT` (same key still running) | 409 | **no report to Django** (another run owns this execution; error body `ERP_IN_FLIGHT`, nothing published) | none | n/a | - |
| E6 | ERP 409 `CONFLICT`, `reason = RESET_DURING_REQUEST` | 409 | FAILED / TRANSIENT | none | yes | ERP message |
| E7 | ERP 409 `CONFLICT`, `reason = KEY_REUSED` (same execution_id with a different body) | 409 | FAILED / BUSINESS | none | no (needs a human) | ERP message |
| E8 | ERP 5xx (chaos `500`: nothing written; the key is released) | 500/502 | FAILED / DOWNSTREAM | none (Try/Catch Retry Count 0) | yes | `ERP error <code>` |
| E9 | ERP timeout (read 30 s; chaos `timeout` hangs 35 s then APPLIES the write) | none | FAILED / TRANSIENT | **none**: Try/Catch Retry Count 0 (a retry would hit the ERP's IN_FLIGHT lock and burn another 30 s; see S4) | yes: a re-send replays the stored answer, the PO is **not** updated twice | `ERP timed out; the write may have been applied` |
| E10 | ERP refused / DNS / TLS | none | FAILED / DOWNSTREAM | none (see S4) | yes | `ERP unreachable` |
| E11 | PATCH 200, GET not 200 or throws | 200 + x | FAILED / BUSINESS | none | no | `ERP change not verified: re-read failed` |
| E12 | PATCH 200, re-read differs from the change | 200 | FAILED / BUSINESS | none | no | `ERP change not verified: <field> expected .. found ..` |
| E13 | PATCH 200, replay (`Idempotent-Replayed: true`) | 200 | normal path; verify as usual | - | - | - |
| D1 | Django answers 200 | - | recorded | - | - | - |
| D2 | Django 409 (stale `attempt` / not RUNNING) | - | no change | none | n/a | logged WARN, response shows `django.http_status: 409` |
| D3 | Django 5xx / unreachable at result time | - | not recorded; execution stays RUNNING | 2 (same body) | U-11 sweep re-dispatches; ERP replays by key (no automatic Django re-send exists today) | response `django.http_status: 0` or the 5xx |
| D4 | Django 401/403/404 | - | not recorded | none | fix key / tenant | ERROR log |
| P1 | Event Streams publish fails | - | unaffected | none | none | `event_published: false` |

**Dispatch and timeouts.** Django calls the gateway synchronously and waits up to **40 s** with **zero retries**. If Django's client times out, the execution stays `RUNNING` and the Boomi callback (result POST) decides; Django must not re-dispatch by itself. A typical run is a few seconds; a worst case (verify read 10 s + ERP PATCH 30 s + re-read + result POST) can exceed 40 s, which is accepted for exactly that reason.

**Idempotency of a re-send:** `execution_id` is the ERP `Idempotency-Key`. The mock ERP stores the answer of the first PATCH per key (and the body fingerprint): a second call with the same key and same body returns the stored answer with header `Idempotent-Replayed: true` and writes nothing, so a retry after a timeout, a Boomi retry, or a Django retry cannot update the PO twice. The verify step then re-reads the PO, so a replay that finds the change in place passes verification.

## Gateway (API Management)
Same pattern as the five existing APIs (`boomi/api/README.md`).
| Item | Value |
|---|---|
| API Service component | `SG_API_Execute` (Create API from process, process `SG_Execute_Approved_Action`) |
| Base API Path | `supplyguard/v1/executions` |
| Object / endpoint | `ApprovedAction` -> `POST /ws/rest-sg/supplyguard/v1/executions/ApprovedAction/`, JSON body, header `X-API-KEY` |
| Through the gateway | `http://localhost:8077/ws/rest-sg/supplyguard/v1/executions/ApprovedAction/` |
| Environment | **SG-Gateway-Test** (runtime 2, port 9091, Advanced, auth Gateway). Deploy the process `SG_Execute_Approved_Action` **together with** `SG_API_Execute` (package version 1.0), plus its components. **Do not deploy it to BIMBA-OPCUA-Test** (no `/ws/simple` route for this process; it must not run twice) |
| Plan | `SG_Standard_Plan` (60/min), auth source API Key Controlled |
| Subscription | add subscription number six on Application `supplyguard-django`, own key, copied into `.env` as the gateway key (names only: `BOOMI_EXECUTE_API_KEY`; path var `BOOMI_EXECUTE_PATH=/ws/rest-sg/supplyguard/v1/executions/ApprovedAction/`) |
| Extensions | the environment extensions above must be set on **SG-Gateway-Test** (it is a different environment from the one the SG_Get_* processes were first built in) |
| Update | add the row to `boomi/api/README.md` section 2 and `supplyguard-boomi-api.yaml` after the build (not part of this spec piece) |
| Timing | synchronous: it answers after verify GET + PATCH + re-read GET + result POST + publish. Django waits up to 40 s, zero retries; on a client timeout the execution stays RUNNING and the Boomi callback decides |

**Decision: synchronous.** Django's `execution_trigger.py` waits for the answer (40 s, no retry); the fire-and-forget WSS option is not used. If the UI cannot hold the answer that long, record it in `docs/BOOMI_ENV.md` and revisit.

## Contract gaps found while writing this spec (for Uday / Nikhil / Django owner; CONTRACTS is not edited here)
1. **INVENTORY_TRANSFER has no ERP write.** `option_type` allows it (`proposed_action.change` = `item_id, from_location_id, to_location_id, qty`), but `PATCH /erp/purchase-orders/{id}` takes only `expected_date`, `supplier_id`, `qty`, `item_id`, `approval_id`, `reason` (`extra=forbid`) and there is no inventory endpoint. This spec fails such an execution as `FAILED / BUSINESS`. Needs: either an ERP inventory transfer endpoint (Nikhil, mock-erp) or the workflow must not offer it for approval.
2. **`approval_id` format is assumed `APR-...`.** `ExecutionRequest.approval_id` is a string; the validation regex must match the real Django pk. Check `apps.core.models.Approval` id format before building the Decision.
3. **Per-tenant callback key.** `POST /internal/executions/{id}/result` takes the tenant only from the credential (foreign tenant = 404). The process holds ONE `django_api_key`, so this works for one tenant (TEN-ACME). Multi-tenant needs a key per tenant (e.g. `SG_PP_Django.django_api_key_<tenant>` chosen by a Decision) or a different SYSTEM-key model. Not needed for the demo.
4. **Trigger shape.** Django uses `BOOMI_EXECUTE_PATH` / `BOOMI_EXECUTE_API_KEY` (already in `.env.example` and `settings.py`), synchronous, 40 s, no retry. 409 from Django on a re-sent result is expected, not an error.
5. **`recovery.status` `status` values** are not listed in CONTRACTS (sample uses `SUCCEEDED`). This process publishes exactly `SUCCEEDED` or `FAILED`, same as the Django execution outcomes.
6. **ERP PO header `expected_date` after a RESCHEDULE** (mock ERP recomputes via `_recalc`? only lines are touched in the visible code). The verify rule checks line `due_date`; confirm whether the header follows on the first live run and tighten the rule.
7. **Split semantics:** `ALTERNATE_SUPPLIER` with `qty` < line qty makes the ERP SPLIT (new PO `PO-xxxx` with `split_from_po_id`), with `qty` = line qty on a single-line PO a REASSIGN. `item_id` is required by the ERP on a multi-line PO, but the recommendation schema makes it optional: an execution on a multi-line PO without `item_id` fails as `VALIDATION` (the ERP answers 400).
8. **Verify endpoint exists now** (`execution_verification` in `backend/apps/integrations/executions.py`); the field names above match its code (re-read 2026-12-03). Build-time check only: confirm the live response for `proposed_action` equals what Django dispatched (exact equality in S2c depends on it).
9. **`SG_HTTP_Django` licence slot** is assumed to be the last free Test-class HTTP slot, shared with N-08; confirm in Manage > Licensing and tell Nikhil the exact name.
10. **U-11 reconciliation sweep** does not exist yet: until it does, a lost result callback, a failed verification of a legitimate execution, or an unresolved client timeout leaves the execution RUNNING. `EXECUTION_NOT_VERIFIED` and `ERP_IN_FLIGHT` are new `SG_Error` codes (CONTRACTS not edited here).
11. **Retry Count 0** must be confirmed in Test Mode: a forced ERP timeout must show exactly one PATCH entry in `GET /erp/_requests`.
12. **Single SYSTEM key** serves the verify GET and the result POST for TEN-ACME only (gap 3).

## Export the components back into git (after building)
1. For each component in the `SupplyGuard` folder open View XML (or Platform API `GET /Component/<id>` with your own credentials) and save `boomi/processes/execution/export/<ComponentName>.xml`.
2. Check `grep -ri -E "api[-_ ]?key|password" boomi/processes/execution/export` shows only header and property NAMES; the extension values never go into the XML.
3. Record each run in `boomi/TEST_LOG.md` (U-10 TEST PLAN: replace `NOT RUN`) and add the `SG_API_Execute` row to `boomi/api/README.md`.

## Manual checklist (Uday, about 90 min)
1. Check licensing (connection budget) and that Event Streams has topic `recovery.status` (U-08).
2. Create `SG_PP_Django`, `SG_HTTP_Django` (or reuse N-08's), the four HTTP operations, the WSS operation, the ES operation, the profiles (S0).
3. Build the process S1..S10 (including S2c); test each step in Test Mode against `samples/`.
4. Create `SG_API_Execute`, package, deploy to SG-Gateway-Test together with the process; set the extensions there.
5. Start the mock ERP (`MOCK_ERP_ENABLE_TEST_ENDPOINTS=true`) and Django; create the tenant SYSTEM key; add subscription six.
6. Run the TEST PLAN rows, `POST /erp/_reset` between TC-06, TC-07 and the chaos rows.
