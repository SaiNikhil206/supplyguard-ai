# Boomi API Management - as built (U-09)

Verified in Boomi on 2026-11-30. This file describes what was actually built; the first spec (listener `/ws/simple/...` URLs behind one gateway key) was replaced. Machine-readable spec: [supplyguard-boomi-api.yaml](supplyguard-boomi-api.yaml).
No secrets here: key values live only in `.env` / the Boomi UI. Only env var names appear below.

## 1. Architecture

```
Django (docker)                    ESI-PC28.easystepin.com (one PC, two runtimes)
BoomiClient                        +------------------------------------------------------+
 X-Api-Key: <events key>           |  Boomi API Gateway  http://localhost:8077            |
   |                               |   API Key Controlled, plan SG_Standard_Plan (60/min) |
   | host.docker.internal:8077     |            |  forwards to 127.0.0.1:9091             |
   +------------------------------>|            v                                         |
                                   |  Runtime 2  env SG-Gateway-Test  (C:\Boomi\SGGatewayRuntime)
                                   |   API Type Advanced, port 9091, auth type Gateway    |
                                   |   /ws/rest-sg/supplyguard/v1/<api>/<Object>/         |
                                   |   -> 5 processes (SG_Publish_Event pkg 5.0, SG_Get_*)|
                                   |                                                      |
                                   |  Runtime 1  env BIMBA-OPCUA-Test (original)          |
                                   |   API Type Intermediate, port 9090, Basic auth       |
                                   |   /ws/simple/...  (U-06/U-07/U-08, unchanged,        |
                                   |   runs SG_Subscribe_Disruption; not on the gateway)  |
                                   +------------------------------------------------------+
```

Why two runtimes: API Type **Advanced** (needed for gateway auth) removes the `/ws/simple` paths (HTTP 404), so the gateway cannot share the original runtime, which must keep serving the old listener URLs.

## 2. Endpoints

All `POST`, JSON body, header `X-API-KEY`, base `http://localhost:8077`.

| API component | Process | Base API Path | Full path through gateway |
|---|---|---|---|
| SG_API_Supplier | SG_Get_Supplier | `supplyguard/v1/supplier` | `/ws/rest-sg/supplyguard/v1/supplier/Supplier/` |
| SG_API_Events | SG_Publish_Event | `supplyguard/v1/events` | `/ws/rest-sg/supplyguard/v1/events/DisruptionEvent/` |
| SG_API_OpenPOs | SG_Get_Open_POs_By_Supplier | `supplyguard/v1/open-pos` | `/ws/rest-sg/supplyguard/v1/open-pos/OpenPOsBySupplier/` |
| SG_API_Inventory | SG_Get_Inventory | `supplyguard/v1/inventory` | `/ws/rest-sg/supplyguard/v1/inventory/Inventory/` |
| SG_API_AlternateSuppliers | SG_Get_Alternate_Suppliers | `supplyguard/v1/alternate-suppliers` | `/ws/rest-sg/supplyguard/v1/alternate-suppliers/AlternateSuppliers/` |

Request/response shapes: `boomi/processes/profiles/` and `boomi/processes/event_streams/profiles/`.

## 3. Build steps (as built)

1. **Install the gateway.** Boomi API Gateway installed locally on ESI-PC28 (name `ESI-PC28.easystepin.com`), URL `http://localhost:8077`.
2. **Second runtime.** Install a new Atom/runtime in `C:\Boomi\SGGatewayRuntime`, attach it to a new environment **SG-Gateway-Test**. (Same host name as runtime 1; that is fine.)
3. **Web server settings of runtime 2** (Manage > Runtime Management > Shared Web Server):
   - API Type: **Advanced**; one port **9091**; Authentication Type: **Gateway**.
   - **External Host: `127.0.0.1`**. The host name resolved to a stale IP, so the gateway got connection timeouts / HTTP 503.
4. **Migrate the environment to the gateway** (API Management > Gateways > ESI-PC28 > migrate SG-Gateway-Test). Set the environment endpoint paths to unique values because BIMBA-OPCUA-Test holds the defaults: `ws/rest-sg`, `ws/soap-sg`, `ws/soap12-sg`, `ws/odata2-sg`, `ws/graphql-sg`.
5. **Create the five API Service components** with **Create API from process** (Base API Path and object name give the endpoint, see table; method POST, JSON body, header `X-API-KEY`).
6. **Package and deploy** each API (package version 1.0) to SG-Gateway-Test, together with its process. `SG_Publish_Event` must be deployed as **package 5.0**, not 6.0 (a rolled-back header-validation version). Do **not** deploy `SG_Subscribe_Disruption` to SG-Gateway-Test.
7. **Plan.** `SG_Standard_Plan`: 60 calls per minute, no message-size limit, no quota. Attach it to each API deployment. Auth source = **API Key Controlled**.
8. **Application + subscriptions.** One Application `supplyguard-django` (gateway ESI-PC28) with **one subscription per API**, each with its own key. Copy each key into `.env` immediately (never into git).
   Enable date: type it or leave today's date. The calendar picker produced a future date and the subscription stayed **Disabled**.

## 4. Django env mapping (names only)

| Variable | Value / meaning |
|---|---|
| `BOOMI_BASE_URL` | `http://host.docker.internal:8077` (from the container; `http://localhost:8077` on the host) |
| `BOOMI_AUTH_MODE` | `apikey` |
| `BOOMI_EVENT_PATH` | `/ws/rest-sg/supplyguard/v1/events/DisruptionEvent/` |
| `BOOMI_API_KEY` | the key of the **events** subscription (secret, `.env` only) |

`BoomiClient` sends header `X-Api-Key` (header names are case-insensitive, equal to `X-API-KEY`). Verified: `integrations/status` = REACHABLE and a simulated disruption ended PUBLISHED. The four read APIs have their own keys; add per-API variables when Django starts calling them.

## 5. Test checklist

Replace `<KEY>` with the subscription key of that API (never paste it into notes). Bodies come from the `*.request.json` profiles.

| # | API | Check | Expected |
|---|---|---|---|
| 1 | any | no `X-API-KEY` header | 401 `{"message":"Unauthorized","http_status_code":401}` |
| 2 | any | wrong key | 401 |
| 3 | Supplier | valid key, `SUP-1001` | 200, wrapped JSON with `supplier` |
| 4 | OpenPOs | valid key, `SUP-1001` | 200, `purchase_orders.count` = 3 |
| 5 | Inventory | valid key, `ITM-501` | 200, `inventory.count` = 2 |
| 6 | AlternateSuppliers | valid key, `ITM-501` | 200, `alternate_suppliers.count` = 2 |
| 7 | Events | valid key, body of `SG_Event_Disruption.json` (new `event_id`) | 200, empty body (package 5.0) |
| 8 | any | 61st call within one minute | 429 |
| 9 | Django | container with the env above, status endpoint + simulated disruption | REACHABLE, case ends PUBLISHED |

```powershell
curl.exe -s -i -X POST http://localhost:8077/ws/rest-sg/supplyguard/v1/supplier/Supplier/ `
  -H "Content-Type: application/json" -H "X-API-KEY: $env:SUPPLIER_KEY" `
  -d '{"tenant_id":"TEN-ACME","supplier_id":"SUP-1001"}'
```

## 6. Lessons and pitfalls

- API Type Advanced kills `/ws/simple`: use a second runtime instead of switching the original.
- External Host `127.0.0.1`, not the host name (stale IP gave timeouts and 503).
- Unique environment endpoint paths (`ws/rest-sg` ...) are required because the original environment owns the defaults.
- Subscription Enable date: type it or keep today's date; the calendar picker set a future date and the subscription stayed Disabled.
- `SG_Publish_Event` package 5.0 only; 6.0 was rolled back. `SG_Subscribe_Disruption` stays off the gateway runtime.
- One subscription, one key per API (five keys to keep in `.env`).
- The runtime-side process validates nothing about headers; Django validates the tenant and dedupes.
- Known limit: process-level errors are still HTTP 200 with a JSON `error` body. Only the gateway answers 401 / 429 / 503. Callers must check the body.

## 7. Fallback

The original listener path is untouched: runtime 1 (BIMBA-OPCUA-Test), port 9090, Basic auth, `/ws/simple/...`. U-06 / U-07 / U-08 keep working unchanged; set `BOOMI_AUTH_MODE` back to the Basic mode and the old base URL and event path to fall back.
