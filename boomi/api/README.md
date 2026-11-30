# Boomi API Management (U-09): build spec

Definition: [`supplyguard-boomi-api.yaml`](supplyguard-boomi-api.yaml) (OpenAPI 3). Spec only: nothing here was built or run, and no secret or real hostname is in git.

## What this is (data-pipeline analogy)
The gateway is the front door of the Boomi pipeline: it checks the caller's key and counts calls per minute, then forwards the call to the listener process. The process behind it is unchanged.

```
Django BoomiClient --X-Api-Key--> [API Management gateway] --> Boomi Atom listener --> process
                                   401 no/bad key, 429 over limit     /ws/simple/create*
```

## Endpoints (all POST, JSON)
| Path | Process | Request profile | Response profile |
|---|---|---|---|
| `/ws/simple/createDisruptionEvent` | `SG_Publish_Event` | `boomi/processes/event_streams/profiles/SG_Event_Disruption.json` | `.../SG_Publish_Event.response.json` |
| `/ws/simple/createSupplier` | `SG_Get_Supplier` | `boomi/processes/profiles/SG_Get_Supplier.request.json` | `SG_Get_Supplier.response.json` |
| `/ws/simple/createOpenPOsBySupplier` | `SG_Get_Open_POs_By_Supplier` | `SG_Get_Open_POs_By_Supplier.request.json` | `.response.json` |
| `/ws/simple/createInventory` | `SG_Get_Inventory` | `SG_Get_Inventory.request.json` | `.response.json` |
| `/ws/simple/createAlternateSuppliers` | `SG_Get_Alternate_Suppliers` | `SG_Get_Alternate_Suppliers.request.json` | `.response.json` |

## Two kinds of error (important for callers)
- **Gateway errors have real status codes:** 401 (no or invalid key), 429 (rate limit). The process is never reached.
- **Process errors are HTTP 200 with an error JSON body** (`{"error":{"code","message","details","correlation_id"}}`, profile `SG_Error.response.json`). The Web Services Server listener cannot read inbound headers or set an HTTP status. Callers must look for a top-level `error` key. Django's `BoomiClient` only needs a 2xx for the event publish; N-08 and the Agentstudio tools must check the body.
- Mapping process error codes to 4xx/5xx at the gateway is not done here (DESCOPED; same as the U-07 note).

## Build steps (Boomi platform > API Management)
Names are suggestions; menu labels may differ slightly in your account.

1. **Prerequisite.** The account needs an API Gateway (a gateway runtime attached to an environment, e.g. the same environment as the Atom) and the API Management role/privileges. If it does not exist, stop: use the fallback in "Fallback" below and record it in `docs/BOOMI_ENV.md`.
2. **Confirm the backend.** Deployed processes `SG_Publish_Event` and the four `SG_Get_*` listeners answer on the Atom (see `boomi/processes/README.md` curl examples). Note the Atom's base URL and its listener Basic auth (the gateway will call the listener with it; never write it to git).
3. **Create the API proxy** (Configure Server/API Management > APIs > New, or Manage > API Management > Create API Proxy). Name `SupplyGuard_Boomi_API`, version `1.0.0`. Add the five POST resources from the table above (path, method POST, JSON in/out). You can import `supplyguard-boomi-api.yaml` as the definition if the UI offers OpenAPI import.
4. **Endpoint (backend).** Point each resource at the Atom listener: base URL `https://<atom-host>:<port>`, same path. Set backend auth to Basic (the existing listener user, supplied via the gateway's credential store). Timeout 8 s (Django total publish budget is 8 s; connect 3 s / read 5 s).
5. **API key auth source.** Create an Authentication Source of type *API Key*, key location **header**, name **`X-API-Key`** (HTTP headers are case-insensitive, so Django's `X-Api-Key` matches). Attach it to the API as the auth source.
6. **Application / key.** Create an Application (e.g. `SupplyGuard_Django`) and generate one API key for it. Copy it once into your local `.env` as `BOOMI_API_KEY`. Create a separate key later for Agentstudio/N-08 if you want per-caller limits.
7. **Rate-limit policy.** Add a Rate Limiting policy: **60 requests per minute per API key** (adjust after load tests; the demo needs far less). Make it return 429 when exceeded. Attach to the whole API.
8. **Package and deploy.** Create a Plan/Package containing the API, then deploy it to the gateway's environment (Deploy > Deploy API). Note the **gateway base URL** shown after deploy (host plus any base path).
9. **Point Django at it** in `.env` (gitignored, never committed):
   ```
   BOOMI_BASE_URL=https://<gateway-host>[/<base-path>]
   BOOMI_AUTH_MODE=apikey
   BOOMI_API_KEY=<the key from step 6>
   BOOMI_EVENT_PATH=/ws/simple/createDisruptionEvent
   ```
   `BoomiClient` sends the key as header `X-Api-Key` and needs no code change. `BOOMI_BASE_URL` must not contain credentials or a query string. If the gateway adds a base path, put it in `BOOMI_BASE_URL` (or prefix `BOOMI_EVENT_PATH`) so the full URL matches the deployed resource.
10. **Update** `docs/BOOMI_ENV.md` (gateway URL host class only, no key) and the U-09 block in `tasks/UDAY.md`.

## Acceptance test checklist
Use a shell variable for the key; do not paste it into files or chat logs.
```
curl -i -X POST "$GW/ws/simple/createSupplier" -H "Content-Type: application/json" -d '{"correlation_id":"c1","tenant_id":"TEN-ACME","supplier_id":"SUP-1001"}'
curl -i -X POST "$GW/ws/simple/createSupplier" -H "X-API-Key: $KEY" -H "Content-Type: application/json" -d '{"correlation_id":"c1","tenant_id":"TEN-ACME","supplier_id":"SUP-1001"}'
```
- [ ] No key -> gateway answers **401**, nothing reaches the Atom (no new Process Reporting entry).
- [ ] Wrong key -> **401**.
- [ ] Valid key, each of the four read paths with a known tenant/supplier/item -> HTTP 200 with the response profile shape and the same `correlation_id`.
- [ ] Valid key, unknown supplier -> HTTP **200** with `error.code` `NOT_FOUND` (process-level error, as documented).
- [ ] Valid key, `POST /ws/simple/createDisruptionEvent` with `boomi/processes/event_streams/samples/disruption.factory_outage.json` -> 200 `PUBLISHED` (or an accepted 2xx), message on `supplier.disruption`.
- [ ] Rate limit: send more than 60 calls in a minute with the valid key (loop of 70 curls) -> later calls return **429**; after the window resets, calls succeed again.
- [ ] Django end to end: with the `.env` of step 9, `POST /api/v1/demo/simulate-disruption` -> event `publish_status` becomes `PUBLISHED`; the key does not appear in Django logs or in `git grep`.
- [ ] `git status` clean of secrets (no key, no gateway host with a key, no `.env`).

## Fallback (if no gateway is available in the account)
CONTRACTS section 8 allows the listener with Basic auth: set `BOOMI_AUTH_MODE=basic`, `BOOMI_API_KEY=user:password` in `.env`, `BOOMI_BASE_URL` = the Atom listener URL. Then the 401/429 acceptance rows cannot be shown; record that in `docs/BOOMI_ENV.md` and the U-09 Notes.
