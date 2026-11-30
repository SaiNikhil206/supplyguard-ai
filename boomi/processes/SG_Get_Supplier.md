# SG_Get_Supplier

Purpose: return one supplier master record from the mock ERP as canonical JSON. First process to build; the others clone it. Build lessons and listener URLs: `README.md`.

## Trigger and callers
Start: Web Services Server listener (see Listener below). Same JSON for N-08 (HTTP Client), Agentstudio Integration tools and the U-09 API proxy.

## Input (profile: `profiles/SG_Get_Supplier.request.json`)
| Field | Required | Notes |
|---|---|---|
| `tenant_id` | yes | `TEN-ACME`; set by the trusted caller, sent to the ERP as `X-Tenant-ID` |
| `supplier_id` | yes | `SUP-1001` |
| `correlation_id` | no | returned unchanged in every answer (the listener cannot read the header variant) |

## Listener
POST `/ws/simple/createSupplier` on the local Boomi runtime (Basic auth `<name>@<accountId>` + token; never written to files). JSON body `{correlation_id, tenant_id, supplier_id}`. **Every answer is HTTP 200**: the Web Services Server listener cannot set an HTTP status or read headers, so errors are JSON error bodies (`profiles/SG_Error.response.json`). Mapping to 400/404/502/504 is DESCOPED to the U-09 gateway / Django.

## Shapes in order (as built and deployed, tested 2026-11-30)
1. **Start**: Web Services Server listener (operation `createSupplier`, request profile `SG_JSON_Get_Request`).
2. **Set Properties "Init"**: dynamic process property `dpp_cid` = `correlation_id`.
3. **Decision "Tenant valid?"**: `tenant_id` matches `^TEN-[A-Z0-9]+$`.
   - False -> **Message** E3 `VALIDATION_ERROR` body (with `correlation_id` = `dpp_cid`) -> **Return Documents**. No ERP call.
   - True -> next.
4. **HTTP Client connector** `SG_HTTP_MockERP` + operation `SG_HTTP_GET_Supplier` (GET, Return HTTP Errors ticked). Resource Path: ONE static element `erp/suppliers/` followed by a replacement-variable element `supplier`. Parameters: `X-Tenant-ID` <- `tenant_id`, `X-Correlation-ID` <- `dpp_cid`, `supplier` <- `supplier_id`.
5. **Decision "ERP status 200?"**: Meta Data > Base > Application Status Code = 200.
   - True -> **Message** wrapper `{"correlation_id":"{1}","supplier":{2}}` (`{1}` = `dpp_cid`, `{2}` = the ERP body; literal `{` written as `'{'`) -> **Return Documents**.
   - False -> **Return Documents** with the ERP error body unchanged.

No Try/Catch, maps or Set-Properties status step: the HTTP op returns HTTP errors as documents and the listener status is fixed.

## Output (profile `profiles/SG_Get_Supplier.response.json`)
- 200 success: `{"correlation_id":"..","supplier":{<ERP supplier record>}}`. The ERP body (`samples/get_*.200.json`) is placed under the `supplier` key because Boomi's Message step cannot merge JSON.
- Unknown supplier, or a supplier of another tenant: the ERP 404 body is returned unchanged as an error body (`NOT_FOUND`, `samples/get_supplier.404.json`), HTTP 200 from the listener.
- Missing or malformed `tenant_id`: `VALIDATION_ERROR` body with `correlation_id`, no ERP call.
- Other ERP errors: the ERP error body, unchanged.
