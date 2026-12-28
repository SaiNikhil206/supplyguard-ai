# boomi/processes/correlation/ - N-08 correlation process (Nikhil)

Task N-08: Boomi process `SG_Disruption_Correlate`. Event (from Uday's `SG_Subscribe_Disruption` via a Process Call) -> 4 ERP reads (Process Calls to Uday's `SG_Sub_Get_*` Data Passthrough sub-processes) -> assemble the ERP snapshot -> `POST /api/v1/internal/risk-cases` -> done. Django then creates the case, computes impact and runs the agents.

**Status 2026-12-28: N-08 (revision 38) is deployed on `SG-Gateway-Test` inside `SG_Subscribe_Disruption` and ran there (201, redelivery 200, invalid event ignored). Changing N-08 or any `SG_Sub_Get_*` needs a subscriber redeploy. The SUP-1008 demo (about 6 s from publish to 201) and TC-03 (about 7 s) passed, inside N-08's 10 s acceptance limit but over the 5 s simulate target (spec section 12).** History: on 2026-12-01 the spec was verified against Uday's four `SG_Sub_Get_*` exports (spec section 1c), before the N-08 build.

| File | What |
|---|---|
| `SG_Disruption_Correlate.BUILD_SPEC.md` | the full build spec: contracts of the sub-processes, subscriber hand-off, shapes, snapshot mapping, Django responses, agents decision, errors, timing, connection settings, test plan, UI build checklist (section 11) |
| `export/` | (after building) exported component XML. The API key is in `SG_PP_Django` (settled, spec 4.4): never export, commit or paste `SG_PP_Django` with the key filled in; leave that component out of any export. Uday's U-10 spec uses the same component, so do not change it without Uday |

## Decisions (details in the spec)
- **Option (c) + connection option B, agreed with Uday 2026-12-01:** N-08 is built in Uday's account, folder `SupplyGuard/Correlation` only, on his runtime ESI-PC28 (env `BIMBA-OPCUA-Test`). Never edit his `SG_*` components. Plan of 2026-12-23: Uday moves the subscriber, with the clean N-08 embedded, to `SG-Gateway-Test`; done, seen 2026-12-28 (N-08 now runs on `SG-Gateway-Test`).
- **One connection slot:** the single free Standard (Test) slot goes to `SG_HTTP_Django` (POST `/api/v1/internal/risk-cases`, SYSTEM `X-Api-Key` of TEN-ACME, typed by the user into `SG_PP_Django`, never in chat, git or spec). No `SG_HTTP_ERPRead`. Processes in the same environment that use the same connection share the slot, so N-08 and Uday's U-10 can be deployed together on `SG-Gateway-Test` (spec section 12, item 5).
- **ERP reads = Process Calls** to `SG_Sub_Get_Supplier`, `SG_Sub_Get_Open_POs_By_Supplier`, `SG_Sub_Get_Inventory`, `SG_Sub_Get_Alternate_Suppliers` (reuse `SG_HTTP_MockERP`, no slot). Inventory and alternates once per distinct item. Errors are `error` documents; the real wrapper is `{correlation_id, <key>:{count,results}}`.
- **Hand-off:** Uday adds a Process Call "Correlate" to `SG_Subscribe_Disruption`; N-08 uses Data Passthrough start and reuses `SG_JSON_Event_Disruption` (no own start profile). Uday's gateway (8077) is not used.
- **Agents:** Django runs them and already queues them when `/internal/risk-cases` creates a case. `AGENT_BACKEND` decides which agents run (`mock` / `claude` / `boomi`); the default `none` does nothing. Boomi only creates the case.
- **No environment extensions** (blocked): values typed straight into the connection / operation, except the API key, which is in `SG_PP_Django`.
- **Timing:** N-08 itself ~1.2-1.9 s (demo), ~2.8-4.3 s (TC-03). The 5 s simulate path depends on the Event Streams hop (2-3 s measured); fallback `SG_Disruption_Direct`. Measured 2026-12-28 (deployed): publish start to 201 about 6 s (demo) and 7 s (TC-03); 2 s subscriber run for a redelivery.

## Closed questions (2026-12-01)
1. Listener URLs, Basic credential, Data Passthrough variants: closed, reads are Process Calls to the `SG_Sub_Get_*` sub-processes.
2. U-08 hand-off and connection-slot budget: closed, option (c) + B, one slot for Django.
3. Trigger the analysis on case creation: already done by N-09 (`schedule_analysis(case)` in `risk_cases.py`); nothing for N-08 to do.

## Open questions
1. **U-11:** name of the dead-letter process and its input (spec section 6 path D; until then Throw Exception so Event Streams redelivers).
2. Closed 2026-12-28: the `SG_Sub_Get_*` subs run inside the deployed subscriber package (Uday's report) and the reads returned data in the N-08 runs.
3. Django on Uday's PC: port 8000 or 8010, and who runs it (section 8).
4. Settled: where the `X-Api-Key` value is kept. It is in the shared Process Property component `SG_PP_Django` (property `django_api_key`), copied into the request header at run time (spec 4.4); never export, commit or paste `SG_PP_Django` with the key filled in; leave that component out of any export. Uday's U-10 spec uses the same component, so do not change it without Uday.
5. One API key = one tenant: a second demo tenant needs a second key value.
