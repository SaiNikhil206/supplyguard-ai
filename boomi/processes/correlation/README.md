# boomi/processes/correlation/ - N-08 correlation process (Nikhil)

Task N-08: Boomi process `SG_Disruption_Correlate`. Event (from Uday's `SG_Subscribe_Disruption` via a Process Call) -> 4 ERP reads (Process Calls to Uday's `SG_Sub_Get_*` Data Passthrough sub-processes) -> assemble the ERP snapshot -> `POST /api/v1/internal/risk-cases` -> done. Django then creates the case, computes impact and runs the agents.

**Status 2026-12-01: spec revised (spec-b), nothing built in Boomi.** Waiting for Uday's four `SG_Sub_Get_*` sub-processes (he will ping).

| File | What |
|---|---|
| `SG_Disruption_Correlate.BUILD_SPEC.md` | the full build spec: contracts of the sub-processes, subscriber hand-off, shapes, snapshot mapping, Django responses, agents decision, errors, timing, connection settings, test plan, UI build checklist (section 11) |
| `export/` | (after building) exported component XML, never with the API key filled in |

## Decisions (details in the spec)
- **Option (c) + connection option B, agreed with Uday 2026-12-01:** N-08 is built in Uday's account, folder `SupplyGuard/Correlation` only, on his runtime ESI-PC28 (env `BIMBA-OPCUA-Test`). Never edit his `SG_*` components.
- **One connection slot:** the single free Standard (Test) slot goes to `SG_HTTP_Django` (POST `/api/v1/internal/risk-cases`, SYSTEM `X-Api-Key` of TEN-ACME, typed by the user, never in chat, git or spec). No `SG_HTTP_ERPRead`.
- **ERP reads = Process Calls** to `SG_Sub_Get_Supplier`, `SG_Sub_Get_Open_POs_By_Supplier`, `SG_Sub_Get_Inventory`, `SG_Sub_Get_Alternate_Suppliers` (reuse `SG_HTTP_MockERP`, no slot). Inventory and alternates once per distinct item. Errors are `error` documents; the real wrapper is `{correlation_id, <key>:{count,results}}`.
- **Hand-off:** Uday adds a Process Call "Correlate" to `SG_Subscribe_Disruption`; N-08 uses Data Passthrough start and reuses `SG_JSON_Event_Disruption` (no own start profile). Uday's gateway (8077) is not used.
- **Agents:** Django runs them (`AGENT_BACKEND=boomi|claude|mock`, N-09); Boomi only creates the case.
- **No environment extensions** (blocked): values typed straight into the connection / operation.
- **Timing:** N-08 itself ~1.2-1.9 s (demo), ~2.8-4.3 s (TC-03). The 5 s simulate path depends on the Event Streams hop (2-3 s measured); fallback `SG_Disruption_Direct`.

## Closed questions (2026-12-01)
1. Listener URLs, Basic credential, Data Passthrough variants: closed, reads are Process Calls to the `SG_Sub_Get_*` sub-processes.
2. U-08 hand-off and connection-slot budget: closed, option (c) + B, one slot for Django.
3. Trigger the analysis on case creation: moved into the agents decision of the spec (section 5, N-09 dependency); not an N-08 build question any more.

## Open questions
1. **U-11:** name of the dead-letter process and its input (spec section 6 path D; until then Throw Exception so Event Streams redelivers).
2. Uday: confirm the points of spec section 1c once the subs are deployed (error pass-through, `NOT_FOUND`, document-carried `correlation_id`).
3. Django on Uday's PC: port 8000 or 8010, and who runs it (section 8).
4. Where exactly the `X-Api-Key` value is typed (connection has no header field with auth None; plan: operation header, blanked before any export; spec 4.4).
5. N-09 / Uday: fire the AnalysisTrigger on case creation (edit in `integrations/risk_cases.py` or `workflow.transition()`), see spec section 5.
6. One API key = one tenant: a second demo tenant needs a second key value.
