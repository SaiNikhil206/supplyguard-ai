# SG_Get_Alternate_Suppliers

Purpose: return qualified alternate suppliers for one item with lead time, unit price and capacity. Feeds the Recovery Planner (ALTERNATE_SUPPLIER / SPLIT_ORDER options). Build lessons and listener URLs: `README.md` (section "U-07 build lessons").

## Trigger and callers
Start: Web Services Server listener (see Listener below). Same JSON for N-08 (HTTP Client), Agentstudio Integration tools and the U-09 API proxy.

## Input (`profiles/SG_Get_Alternate_Suppliers.request.json`)
| Field | Required | Notes |
|---|---|---|
| `tenant_id` | yes | sent as `X-Tenant-ID` |
| `item_id` | yes | `ITM-501` |
| `correlation_id` | no | returned unchanged in every answer |

## Listener
POST `/ws/simple/createAlternateSuppliers` on the local Boomi runtime (Basic auth `<name>@<accountId>` + token; never written to files). JSON body `{correlation_id, tenant_id, item_id}`. **Every answer is HTTP 200**: the Web Services Server listener cannot set an HTTP status or read headers, so errors are JSON error bodies (`profiles/SG_Error.response.json`). Mapping to 400/404/502/504 is DESCOPED to the U-09 gateway / Django.

## Shapes in order (as built and deployed, tested 2026-11-30)
1. **Start**: Web Services Server listener (operation `createAlternateSuppliers`, request profile `SG_JSON_Get_Request`).
2. **Set Properties "Init"**: dynamic process property `dpp_cid` = `correlation_id`.
3. **Decision "Tenant valid?"**: `tenant_id` matches `^TEN-[A-Z0-9]+$`.
   - False -> **Message** E3 `VALIDATION_ERROR` body (with `correlation_id` = `dpp_cid`) -> **Return Documents**. No ERP call.
   - True -> next.
4. **HTTP Client connector** `SG_HTTP_MockERP` + operation `SG_HTTP_GET_AlternateSuppliers` (GET, Return HTTP Errors ticked). Resource Path: ONE static element `erp/alternate-suppliers?qualified=true&item_id=` followed by a replacement-variable element `item`. Parameters: `X-Tenant-ID` <- `tenant_id`, `X-Correlation-ID` <- `dpp_cid`, `item` <- `item_id`.
5. **Decision "ERP status 200?"**: Meta Data > Base > Application Status Code = 200.
   - True -> **Message** wrapper `{"correlation_id":"{1}","alternate_suppliers":{2}}` (`{1}` = `dpp_cid`, `{2}` = the ERP body; literal `{` written as `'{'`) -> **Return Documents**.
   - False -> **Return Documents** with the ERP error body unchanged.

No Try/Catch, maps or Set-Properties status step: the HTTP op returns HTTP errors as documents and the listener status is fixed.

## Output (profile `profiles/SG_Get_Alternate_Suppliers.response.json`)
- 200 success: `{"correlation_id":"..","alternate_suppliers":{"count":N,"results":[..]}}`. The ERP body (`samples/get_*.200.json`) is placed under the `alternate_suppliers` key because Boomi's Message step cannot merge JSON.
- Unknown item / no qualified alternates: `alternate_suppliers` = `{"count":0,"results":[]}`. `count: 0` is not "no capacity"; `capacity: null` is UNKNOWN, never 0.
- Missing or malformed `tenant_id`: `VALIDATION_ERROR` body with `correlation_id`, no ERP call.
- Other ERP errors: the ERP error body, unchanged.
