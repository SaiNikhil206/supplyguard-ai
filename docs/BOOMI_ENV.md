# Boomi environment (U-01)

**Owner:** Uday. **Status:** in review. Platform facts filled in on 2026-11-19 by Claude, **read-only**, through the browser pane signed in as Uday; nothing was created, changed or run in Boomi. Decisions recorded 2026-11-23 (no invites, no native Flow app). Items still marked **OPEN** are follow-ups for Uday, Roop or Nikhil; they do not gate U-07.

This file is the single source of truth for "what Boomi do we actually have". Every later Boomi task (U-07..U-11, N-05/N-06/N-08, R-06, R-12) reads it. Never put passwords, API tokens or shared secrets here - only names, IDs and yes/no facts. Credentials go into each member's `.env` (gitignored).

**Headline (read this first):**
1. **Flow is NOT available in this account, and it does not need to be.** Decision (Uday, 2026-11-23): we build **no native Flow app**. The UI is Roop's React/Vite app; it is built into one HTML file (`vite-plugin-singlefile`) and uploaded to Flow, which only hosts it (section 5). Flow access is needed only in the account where Roop does that paste.
2. **Each member works in their own Boomi training account.** This file describes **Uday's** account only. Roop and Nikhil do not need an invite; they record their own account in section 9. Consequence: Boomi components are not shared automatically between accounts (section 9).
3. The only runtime is a **local runtime on Uday's own PC (`ESI-PC28`)**, attached to the only environment, which belongs to the BIMBA project. It can reach `localhost` on that PC, so no tunnel is needed for Uday's own S1 testing.
4. **Account expiry is not shown anywhere readable** (Account Information and Licensing pages). It is a `Training-` account. **OPEN: confirm it outlives 31 Dec 2026.**
5. Integration, Event Streams, Agentstudio, API Management and Data Hub are **accessible**, but nothing was created or run in them yet (see section 3).

---

## 1. Account

| Item | Value |
|---|---|
| Account name | `Training-Visinigiri-UdayKiran` |
| Account ID (Settings > Account Information) | `trainingvisinigiriudaykir-VL9DS4` |
| Account type and expiry date | Training account, Environment Type **Unlimited**. **Expiry: not shown** on Account Information or Licensing - **OPEN**, must be after 31 Dec 2026 (ask Boomi training admin / support) |
| Platform region / base URL | `https://platform.boomi.com` (US; Event Streams environment is in USA East) |
| Account admin (who can add users / enable services) | Uday - the only user, and the Account Information page is editable for him |
| Shared with another project? | **Yes** - the account already holds the BIMBA project (connectors, processes, JSON profiles, an OPC UA environment). Do not edit those components. |

## 2. Environments and runtime

| Item | Value |
|---|---|
| Environments - name + classification | Two (both **Test**): `BIMBA-OPCUA-Test` (1 runtime; belongs to BIMBA, SupplyGuard processes ran here until 2026-12-28; now only `SG_Publish_Event` stays, see section 8) and `SG-Gateway-Test` (created 2026-11-30 for U-09; 1 runtime; hosts only the API Services behind the gateway and the processes they call). |
| Runtime type | **Basic Runtime = local runtime** (not a cloud runtime) |
| Runtime name + attached environment | `ESI-PC28.easystepin.com` in `BIMBA-OPCUA-Test` (online, 26.11.4, installed 18 Nov 2026): Shared Web Server API Type **Intermediate**, port 9090, Basic auth, serves the `/ws/simple/...` listener URLs. A **second** runtime, also named `ESI-PC28.easystepin.com` (installed 2026-11-30 in `C:\Boomi\SGGatewayRuntime`), in `SG-Gateway-Test`: API Type **Advanced**, port 9091 with Authentication Type **Gateway**, External Host `127.0.0.1`. Both run on this PC; tell them apart by the environment in the Runtime Management tree. |
| API Gateway (U-09) | Boomi API Gateway installed locally on this PC (data folder `C:\Boomi\GatewayData`), online at `http://localhost:8077`, name `ESI-PC28.easystepin.com`. Only `SG-Gateway-Test` is attached to it for use. |
| Whose machine? | **Uday's own PC** - `hostname` here is `ESI-PC28`, identical to the runtime host. The runtime is only online while that PC is on. |
| Runtime can reach the public internet over HTTPS (U-12) | **Not verified** (a local runtime normally can; test with an HTTP Client call during U-07) |
| Can we add environment extensions (connection URL, credentials)? | **Not verified.** Advanced Runtime and Environment Extension Access is OFF, so no extra restriction applies; confirm when U-07 sets the first extension. |

What this means:
- A local runtime sits on `ESI-PC28`, so Boomi **can** call `localhost` services on this PC (backend on `8000/8001`, mock ERP) with no tunnel. That helps Uday's S1 work.
- It does **not** help Roop's or Nikhil's machines, and the demo still needs hosted URLs (U-12, S4).
- Calls the other way (Django -> Boomi listener) must reach this PC, e.g. from Docker via `host.docker.internal`, or over the office network for teammates.
- A basic runtime attaches to **one** environment. **Decided (U-09, 2026-11-30):** the original runtime and `BIMBA-OPCUA-Test` stay as they are; a second runtime and the environment `SG-Gateway-Test` were added for the API gateway, because API Type **Advanced** (needed for gateway authentication) removes the `/ws/simple/...` paths (HTTP 404) that U-06/U-07/U-08 use. Never deploy `SG_Subscribe_Disruption` to `SG-Gateway-Test`: both runtimes would process every event.

## 3. Services

"Access-verified" = the service opens for this account and the matching roles exist. "Build-verified" = we created and ran something. **Only access was verified; no service is build-verified yet** - each service's first build task (U-07, U-08, U-09, N-05) confirms it.

| # | Service | Enabled? | How verified | Used by |
|---|---|---|---|---|
| 1 | Integration (processes, connectors, maps) | **Yes** (access) | Build and Runtime Management open; account already contains BIMBA processes and connectors | U-07, U-08, U-10, U-11, N-08 |
| 2 | Event Streams (topics, publish/subscribe) | **Yes** (access) | `EventStreams.html` opens and lists environment `BIMBA-OPCUA-Test` (USA East); roles "Event Streams - Administrator / Access" exist. No topic created. | U-08 |
| 3 | Agentstudio / Agent Garden (AI agents) | **Yes** (access) | Agentstudio home opens; roles "Agent Garden - Administrator / Developer / User" exist. No agent created. | N-05, N-06 |
| 4 | Flow (hosts the exported React HTML; no native Flow app) | **NO** (in this account) | `flow.boomi.com` says "You are not a user in any tenants"; no Flow tile on Home, no Flow role in Account Information | R-06 |
| 5 | API Management (API proxy, key policy, rate limit) | **Yes** (build-verified 2026-11-30, U-09) | Local gateway `http://localhost:8077`; 5 API Services (supplier, events, open POs, inventory, alternate suppliers) on `SG-Gateway-Test`; plan `SG_Standard_Plan` 60 calls/min; one subscription (own key) per API. No key = 401, valid key = 200, over the limit = 429. See `boomi/api/README.md`. | U-09 |
| 6 | Data Hub (optional master data) | **Yes** (access), optional | `MdmSphere.html` ("Boomi Hub") opens; MDM roles exist. No repository checked. | optional |

Other tiles on Home (not used by SupplyGuard): Data Integration, Connect, Metahub, Publisher.

- [x] All 6 services checked and recorded as enabled / not enabled (access level only - see note above)

## 4. Team access

| Member | Boomi account | Role | Can build + test processes? |
|---|---|---|---|
| Uday | This account (`trainingvisinigiriudaykir-VL9DS4`), the only user in it | Administrator | Yes |
| Roop | **His own training account** (per Uday; not checked by Claude) | his own | Per Roop - fill section 9 |
| Nikhil | **His own training account** (per Uday; not checked by Claude) | his own | Per Nikhil - fill section 9 |

**Update 2026-12-01:** Nikhil builds N-08 inside Uday's account (option (c), see `tasks/UDAY.md` U-08), so he needs an invitation to this account with a normal user role (not Administrator, so no API tokens) and works only in the folder `SupplyGuard/Correlation`. Connection licences are the limit: Standard (Test) shows 3 deployed / 0 available (Settings > Licensing), so on 2026-12-01 the BIMBA SNMP listener (v3) was undeployed from BIMBA-OPCUA-Test to free one slot (package kept; redeploy it only if the BIMBA demo needs it again, which will use the slot back). Now 2 deployed / 1 available, so N-08 is limited to one new HTTP connection. For the ERP reads N-08 does not need one: it calls the Data Passthrough processes `SG_Sub_Get_Supplier`, `SG_Sub_Get_Open_POs_By_Supplier`, `SG_Sub_Get_Inventory`, `SG_Sub_Get_Alternate_Suppliers` (package 1.0, deployed to BIMBA-OPCUA-Test) with a Process Call; they reuse `SG_HTTP_MockERP` so they cost no slot (checked in Settings > Licensing after the deploy). Input is the same request JSON the listener versions take (`correlation_id`, `tenant_id`, `supplier_id`, `item_id`); output is the same canonical JSON. Rule when copying a process in the Boomi UI: untick "Copy Component Dependents", otherwise a duplicate connection is created and uses a licence slot. Until the invitation is sent, the earlier line below still describes the state.

No invitations to Uday's account are needed. The criterion is read as "each member has Boomi platform access" and is ticked on Uday's word. Roop and Nikhil should each confirm which services their account has (section 9).

- [x] Roop and Nikhil have Boomi platform access (own accounts, per Uday - services in their accounts not yet recorded)

## 5. Fallback decisions (CONTRACTS section 8)

Contracts (event shape, API, schemas) do not change - only where a step runs.

| Service | Enabled? | Decision | Tasks affected |
|---|---|---|---|
| Event Streams | Yes (access) | None needed. Re-check when U-08 creates the first topic. | U-08, N-08 |
| Agentstudio / Agent Garden | Yes (access) | None needed. Re-check when N-05 creates the first agent. | N-05, N-06 |
| **Flow** | **No, in Uday's account.** Not yet checked in Roop's own account. | **DECIDED (Uday, 2026-11-23): no native Flow app.** Approval stays in the React UI (SaaS Approval Center) and calls Django `POST /recommendations/{id}/decision` as in CONTRACTS section 4. The UI is built into **one self-contained HTML file with the Vite plugin `vite-plugin-singlefile`** (JS/CSS inlined) and uploaded to Flow, which only hosts it; nothing else is created in Flow. All frontend work stays in React/Vite (`frontend/`); none is done inside Flow. Django still triggers the Boomi execution process after the decision. Roop needs Flow in his own account for the paste - he should confirm that (and that the hosted page can reach the Django API: CORS/HTTPS) before the demo. If his account has no Flow, the React UI is shown standalone. | R-06 (scope changes from "Flow app" to "export + host"), U-10 |
| API Management | Yes (access) | None needed. Re-check when U-09 creates the first API. | U-09, U-06 |
| Data Hub | Yes (access) | n/a (optional) | - |

- [x] Fallback decision recorded for every missing service (Flow: no native app, host the exported React HTML - decided 2026-11-23)

**Tell Roop:** `tasks/ROOP.md` R-06 still describes a native Flow app ("approval page... decision calls the endpoint"). That is Roop's file, so it is not edited here; R-06 should be re-scoped to "build a single-file HTML with `vite-plugin-singlefile` and host it in Flow". For Roop to verify (not checked here): how Flow accepts the uploaded file; routing that works from one HTML file (e.g. hash routing); an absolute API base URL baked in at build time; and the Flow page's origin being allowed in Django `CORS_ALLOWED_ORIGINS` (Uday adds it once the origin is known). No contract shape changes, so no CONTRACTS changelog line is needed.

## 6. Credentials checklist (values go to `.env`, never here)

| Variable (`.env`) | What | Needed by |
|---|---|---|
| `BOOMI_BASE_URL` | Gateway / listener base URL Django calls | U-06, U-09 |
| `BOOMI_API_KEY` | API Management key (or listener basic-auth user:password if fallback) | U-06, U-09 |
| `BOOMI_AUTH_MODE` | `basic` (listener basic auth) or `apikey` (API Management key) | U-06, U-08, U-09 |
| `BOOMI_BASE_URL` in Docker | `http://host.docker.internal:9090` (listener, Basic) or `http://host.docker.internal:8077` (gateway, API key) when Django runs in a container and Boomi is on the same PC (the runtime host name does not resolve inside containers) | U-06, U-08, U-09 |
| `BOOMI_EVENT_PATH` | Listener: `/ws/simple/createDisruptionEvent`. Gateway: `/ws/rest-sg/supplyguard/v1/events/DisruptionEvent/` | U-06, U-09 |
| Gateway keys (names only) | **One key per API subscription**, not one per gateway: `BOOMI_EVENTS_API_KEY` (events; copy it into `BOOMI_API_KEY` for Django in `apikey` mode), `BOOMI_GATEWAY_API_KEY` (supplier), `BOOMI_OPENPOS_API_KEY`, `BOOMI_INVENTORY_API_KEY`, `BOOMI_ALTSUPPLIERS_API_KEY`. Header `X-API-KEY`. Values only in `.env` / password manager; a deleted or re-created subscription gets a new key; rotate after demos. | U-09 |
| Boomi platform API user + token | Only if we script deployments via the AtomSphere API | optional |

## 7. Verification log

| Date | Who | What was checked | Result |
|---|---|---|---|
| 2026-11-19 | Claude (read-only, signed in as Uday) | Home service list; Runtime Management; Settings > Account Information, Licensing, Features, User Management; open each service page; `flow.boomi.com` | Section 1-4 above. Not checked: expiry date, internet reachability, extensions. Nothing created or changed. |
| 2026-11-24 | Claude (browser pane, user signed in) | U-08 Event Streams + listeners: topics, subscription, packaged and deployed `SG_Publish_Event` / `SG_Subscribe_Disruption` to BIMBA-OPCUA-Test; Basic auth on the Shared Web Server; Django end to end (simulate -> publisher -> topic -> subscriber); shipment.delay routing (v5.0) | Works; details and test rows in `boomi/TEST_LOG.md` and the U-08 block of `tasks/UDAY.md`. Publish-to-subscriber took 2-3 s, not the 2 s target (see section 8). |
| 2026-11-30 | Claude (browser pane, Uday signed in and running credentialed scripts) | U-09 API Management: local gateway, second runtime + `SG-Gateway-Test`, 5 API Services, plan, application `supplyguard-django` with one subscription per API; Django container switched to the gateway | No key 401; valid key 200 for all five APIs; 429 over 60 calls/min; Django `integrations/status` REACHABLE (apikey) and a simulated disruption PUBLISHED. Details: `boomi/api/README.md`, U-09 block of `tasks/UDAY.md`. |

## 8. Constraints found (affect later tasks)

- **Gateway (U-09, 2026-11-30):** API Type **Advanced** removes the `/ws/simple/...` paths, so the gateway runs on a second runtime in `SG-Gateway-Test`; endpoint paths there are `/ws/rest-sg/...` (unique per environment on one gateway). The gateway reached the runtime at a stale IP behind the shared host name (HTTP 503, `netstat` showed `SYN_SENT`); setting External Host `127.0.0.1` on the second runtime fixed it. Subscriptions need their Enable date **typed** or left at today's date (the calendar picker set future dates and the subscription stayed Disabled). When deploying `SG_Publish_Event` pick package **5.0** explicitly (6.0 is the rolled-back header-validation version and rejects every call).

- **Two runtimes, two Windows services (found 2026-12-01):** installing the gateway runtime (`C:\Boomi\SGGatewayRuntime`) reused the Windows service name `Atom - ESI-PC28.easystepin.com`, so it took the service over and the original runtime (`C:\Program Files\Boomi AtomSphere\Atom - ESI-PC28.easystepin.com`, port 9090, listeners + subscriber) silently went Offline from 30 Nov 16:43 to 1 Dec. Fix: the original got its own service `Atom - SG-Original` (create with `New-Service ... -BinaryPathName '"<original>\bin\atom.exe"' -StartupType Automatic` in an **elevated** PowerShell, then start it). After a reboot both services start automatically: `Atom - SG-Original` (port 9090) and `Atom - ESI-PC28.easystepin.com` (gateway runtime, port 9091). Checks: `netstat -ano | findstr ":9090 :9091"` shows both LISTENING; Runtime Management shows both runtimes Online; Listeners shows `SG_Subscribe_Disruption` + 6 web service listeners green. Never run a Boomi installer for a new runtime without changing its service name.

- **Connection licences are small:** 3 Standard (production) and 3 Standard (Test) available; the BIMBA SNMP connector already uses 1 Test slot (2 left). Budget the SupplyGuard connections (mock ERP HTTP Client, Event Streams, listeners) before U-07 and avoid duplicating the same connection per process.
  **Update 2026-12-23:** Standard (Test) is now at **3 deployed, 0 available** with U-10 live: the slots appear to be counted per connection **per environment** (Nikhil's reading of the Licensing page, consistent with the numbers), so the same `SG_HTTP_Django` in `SG-Gateway-Test` (used by `SG_Execute_Approved_Action`) and in `BIMBA-OPCUA-Test` (used by N-08 `SG_Disruption_Correlate`) takes two slots. Deploying N-08 for Nikhil's retry test failed with "Connector Limit Exceeded ... exceeds your available licenses for the Standard connector class by 1"; it worked after `SG_Execute_Approved_Action` was undeployed from SG-Gateway-Test (undeploy via the Platform API `DELETE /DeployedPackage/{deploymentId}`) and Nikhil's undeploy of N-08 freed the slot again (2 deployed, 1 available). **U-10 and N-08 cannot both be deployed at the same time**; plan the demo accordingly (deploy only what is needed, or undeploy another process that uses a Standard connection). Redeploying a changed version of an already deployed process replaces it and uses no extra slot. Test mode does not need a deployment but skips Try/Catch retries, so retry behaviour needs one deployed run.
  **Update 2026-12-28 (licence layout, decided with Nikhil):** everything SupplyGuard now runs in `SG-Gateway-Test`: the gateway APIs and their `SG_Get_*` / `SG_Publish_Event` processes, U-10 (`SG_Execute_Approved_Action`), and the subscriber `SG_Subscribe_Disruption` (package `m1228.122145`, component version 3), which now has a Process Call to Nikhil's `SG_Disruption_Correlate` (N-08, revision 38; the package carries N-08 and the four `SG_Sub_Get_*` Data Passthrough processes). `BIMBA-OPCUA-Test` keeps only `SG_Publish_Event`, which uses no connection slot. Connections in use in `SG-Gateway-Test`: `SG_HTTP_MockERP` and `SG_HTTP_Django` = 2 of 3 Standard (Test) slots, one spare. Redeploying the subscriber is needed whenever N-08 or a `SG_Sub_Get_*` process changes (the parent package includes them). Never deploy `SG_Subscribe_Disruption` to both environments: both would consume the same subscription. Verified 2026-12-28: one simulated disruption went Django -> gateway -> `SG_Publish_Event` -> Event Streams -> subscriber -> N-08 -> risk case in Django. The ERP connection still points at mock-erp (`:8081`); switching to the Django ERP (N-20) needs `X-Api-Key` on the four ERP read operations first (section 10).
- **Component Locking is OFF and Branching is OFF:** two people editing the same Boomi process can overwrite each other. Agree one editor per process (follows the folder ownership in CLAUDE.md) and keep the `boomi/` exports in git as the backup.
- **Shared account:** keep SupplyGuard components in their own folder (e.g. `SupplyGuard`) away from the BIMBA folders, and prefix names `SG_`.
- **Uday's PC is the runtime:** if `ESI-PC28` is off or asleep, every Boomi test run fails. Keep it awake during demos and sprint-end checks.
- **Event Streams is the Starter edition:** 120,000 messages per year and 2 routes per environment; a subscription has only a name and description; the connection takes only the Environment Token; the produce operation takes static message properties only, so `correlation_id` travels in the message body. Budget messages for load tests.
- **Shared Web Server (the listener):** runs on the runtime PC, port 9090, http. Authentication is Basic and the user name is `<name>@<accountId>` (for example `supplyguard-django@trainingvisinigiriudaykir-VL9DS4`); the password is a token generated under Shared Web Server > User Management. After creating a user or generating a token, save and choose "restart the plugin now", otherwise the call still returns 401. Tokens go only to `.env` and a password manager, never git or chat; rotate after demos.
- **The listener exposes no request headers and no HTTP status to the process:** the Boomi property picker lists no properties for the Web Services Server connector. So an `Idempotency-Key` / `X-Correlation-ID` header cannot be read, and a rejection cannot be a 400 (an Exception shape returns HTTP 500). Header and tenant checks belong at the API Management gateway (U-09) and in Django; the process takes the correlation id from the body.
- **Publish to subscriber latency is 2-3 s, not 2 s:** the Event Streams produce call alone takes about 2-3 s on this setup (Process Reporting elapsed 0:02-0:03), and the subscriber runs about 1 s after. Quote "about 3 s" for the demo, or move the runtime nearer to the Event Streams region if the 2 s target must be met.

## 9. Other team accounts (Roop, Nikhil)

Each member builds in their own training account, so these facts are per account. Roop and Nikhil: copy the table, fill it in from your own account, and commit it here (names/IDs/yes-no only, no secrets).

| Item | Roop | Nikhil |
|---|---|---|
| Account ID | TODO | TODO |
| Account expiry (must be after 31 Dec 2026) | TODO | TODO |
| Runtime (type, host, online?) | TODO | TODO |
| Integration / Event Streams / Agentstudio / Flow / API Management / Data Hub available? | TODO (**Flow matters: needed to host the exported UI**) | TODO (**Agentstudio is the one that matters**) |

**Consequence of separate accounts - OPEN, decide before U-07/N-08:** Boomi processes cannot call processes in another account, and Event Streams topics, API Management gateways and runtimes are per account. The design in the task files assumes one shared account in places:
- **N-08** (Nikhil's correlation process) "reads via Uday's ERP processes" `SG_Get_*` (U-07), and **N-05/N-06** agents use those processes as tools.
- **U-08** topics and the U-09 gateway live in Uday's account.

Options: (a) Nikhil imports Uday's `boomi/processes/` exports into his account and runs them on his runtime against the mock ERP (needs the mock ERP reachable from his runtime); (b) the accounts talk over HTTPS only (Uday's API Management endpoints, Django API) and each side keeps its own process set; (c) one member builds the whole Boomi chain in one account. Exports under `boomi/` in git are the hand-off format in every option.

## 10. ERP inside Django: what changes in Boomi (N-20)

The ERP APIs of `mock-erp` now exist in Django under `/api/v1/erp/` (`docs/CONTRACTS.md` section 5), so the app and Boomi no longer need anything on `:8081`. Boomi only changes the ERP connection settings; no process, map or profile changes (same paths, query parameters, bodies, status codes and error `reason`s).

| Setting | Was (mock-erp) | Now (Django) |
|---|---|---|
| Connection `SG_HTTP_MockERP`, extension `URL` | `http://localhost:8081` | `<django>/api/v1`, e.g. `http://localhost:8000/api/v1` (no trailing slash). The operations keep their `/erp/...` paths. No new connection, so no extra licence slot. |
| `X-Api-Key` (Process Property `SG_PP_MockERP.erp_api_key`) | the mock ERP key | the Django **SYSTEM** key of the tenant, the same kind of key as `DJANGO_SYSTEM_API_KEY_FOR_BOOMI` (`manage.py create_api_key --tenant TEN-...`). A key belongs to one tenant: one key per tenant. |
| `X-Tenant-ID` | optional on reads, required on writes | **required on every call, reads included**, and it must be the tenant of the key (another tenant: 403, missing: 400). |
| `Idempotency-Key` on `PATCH` | required | required, unchanged (the execution id). Stored in Django's database; same key + same request replays with `Idempotent-Replayed: true`, same key + another request is 409 `KEY_REUSED`. |
| `approval_id` in the PATCH body | sent, only stored | **required**: an `APPROVE` approval of that tenant whose recommendation is `APPROVED` and about that PO, and the change must be the approved one; else 422 `details.reason` = `APPROVAL_REQUIRED` / `APPROVAL_NOT_VALID` / `CHANGE_NOT_APPROVED`. Boomi already sends the verified `approval_id`. |
| HTTP method of the PO change | `PATCH` | `PATCH`, or **`POST`** on the same path (`POST <django>/api/v1/erp/purchase-orders/{po_id}`) when the HTTP Client has no PATCH: same body, headers, approval check, replay and errors; the same `Idempotency-Key` as PATCH or POST counts as one change. |
| `/erp/_requests`, `/erp/_reset`, `/erp/_chaos` | test controls | exist as `GET/POST <django>/api/v1/erp/_requests`, `_reset`, `_chaos` **only while Django runs with `ERP_TEST_ENDPOINTS=true`** (404 otherwise, off by default). Same shapes as mock-erp. SYSTEM key + `X-Tenant-ID`, always the key's own tenant: `_reset` restores only that tenant's ERP tables (not cases, approvals, executions, audit); `_chaos` and `_requests` are per tenant; the log never holds keys. Also in Django's audit log: `erp.purchase_order.changed` / `change_refused`. |
| ERP health probe | `GET /health` on the mock ERP | not an ERP call; use `GET /api/health` (Django) or `GET /api/v1/integrations/erp-status`. |

Boomi can keep using mock-erp (`ERP_PROVIDER=http` on the Django side) for tests: nothing else changes.
