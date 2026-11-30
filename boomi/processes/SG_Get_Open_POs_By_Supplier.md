# SG_Get_Open_POs_By_Supplier

Purpose: return every OPEN purchase order (with lines) of one supplier. Used by correlation (N-08) to find affected POs. Build lessons and listener URLs: `README.md` (section "U-07 build lessons").

## Trigger and callers
Start: Web Services Server listener (see Listener below). Same JSON for N-08 (HTTP Client), Agentstudio Integration tools and the U-09 API proxy.

## Input (`profiles/SG_Get_Open_POs_By_Supplier.request.json`)
| Field | Required | Notes |
|---|---|---|
| `tenant_id` | yes | sent as `X-Tenant-ID` |
| `supplier_id` | yes | must match `SUP-<digits>`, else the ERP returns 400 `VALIDATION_ERROR` (passed through) |
| `correlation_id` | no | returned unchanged in every answer |

The status filter is fixed to `OPEN` in the operation (CONTRACTS s5); it is not an input.

## Listener
POST `/ws/simple/createOpenPOsBySupplier` on the local Boomi runtime (Basic auth `<name>@<accountId>` + token; never written to files). JSON body `{correlation_id, tenant_id, supplier_id}`. **Every answer is HTTP 200**: the Web Services Server listener cannot set an HTTP status or read headers, so errors are JSON error bodies (`profiles/SG_Error.response.json`). Mapping to 400/404/502/504 is DESCOPED to the U-09 gateway / Django.

## Shapes in order (as built and deployed, tested 2026-11-30)
1. **Start**: Web Services Server listener (operation `createOpenPOsBySupplier`, request profile `SG_JSON_Get_Request`).
2. **Set Properties "Init"**: dynamic process property `dpp_cid` = `correlation_id`.
3. **Decision "Tenant valid?"**: `tenant_id` matches `^TEN-[A-Z0-9]+$`.
   - False -> **Message** E3 `VALIDATION_ERROR` body (with `correlation_id` = `dpp_cid`) -> **Return Documents**. No ERP call.
   - True -> next.
4. **HTTP Client connector** `SG_HTTP_MockERP` + operation `SG_HTTP_GET_PurchaseOrders` (GET, Return HTTP Errors ticked). Resource Path: ONE static element `erp/purchase-orders?status=OPEN&supplier_id=` followed by a replacement-variable element `supplier`. Parameters: `X-Tenant-ID` <- `tenant_id`, `X-Correlation-ID` <- `dpp_cid`, `supplier` <- `supplier_id`.
5. **Decision "ERP status 200?"**: Meta Data > Base > Application Status Code = 200.
   - True -> **Message** wrapper `{"correlation_id":"{1}","purchase_orders":{2}}` (`{1}` = `dpp_cid`, `{2}` = the ERP body; literal `{` written as `'{'`) -> **Return Documents**.
   - False -> **Return Documents** with the ERP error body unchanged.

No Try/Catch, maps or Set-Properties status step: the HTTP op returns HTTP errors as documents and the listener status is fixed.

## Output (profile `profiles/SG_Get_Open_POs_By_Supplier.response.json`)
- 200 success: `{"correlation_id":"..","purchase_orders":{"count":N,"results":[..]}}`. The ERP body (`samples/get_*.200.json`) is placed under the `purchase_orders` key because Boomi's Message step cannot merge JSON.
- No open POs or unknown supplier with a valid id: `purchase_orders` = `{"count":0,"results":[]}` (not an error). Callers who must know the supplier exists call `SG_Get_Supplier`.
- Missing or malformed `tenant_id`: `VALIDATION_ERROR` body with `correlation_id`, no ERP call.
- Other ERP errors: the ERP error body, unchanged.
