# R-31 screen evidence

## Refresh, history and login redirect (close-out)

Tree: `roop/R-34-visual-excellence--closeout` (collaboration with R-24 merged; R-25 not in it). Mock build unless a line says real backend, admin user, installed Microsoft Edge (headless), 28 Dec 2026. Script-driven checks; no screen reader, no manual pointer testing.

| Check | Result |
|---|---|
| Signed out, open `/#/audit?entity_type=RiskCase` | goes to login, after sign-in lands on the same address with the query |
| Refresh on `/#/risk?severity=HIGH` | same address, filter still pressed |
| Back, back, forward across risk, suppliers, lifecycle | each page and query restored |
| Old paths `/risk?severity=LOW`, `/suppliers/SUP-1008`, `/audit` | redirected to the matching `/#/` address |
| `/agents/supplier-safeguard/risk?case=RC-000045` | `/#/risk/RC-000045` |
| `/agents` and unknown agent paths | `/#/` |

After a refresh the console shows one 401 on `/me` before the session is renewed; the page stays signed in.
