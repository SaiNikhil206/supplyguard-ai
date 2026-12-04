# 02 Capacity and delivery analysis (as of 2026-12-03, deadline 2026-12-31, 28 days)

Sources: `tasks/{ROOP,NIKHIL,UDAY,SHARED}.md` and `PROGRESS.md` at 325a7f3; `scripts/progress.py all` (no --write); `origin/roop/R-22-contracts-draft:tasks/proposals/S-06-split.md`; `origin/roop/R-20-calm-a11y:tasks/ROOP.md`; `docs/BOOMI_ENV.md`; `boomi/TEST_LOG.md`; `docs/PROJECT_PLAN.md`. Uday's Handoff block in the snapshot is dated 2026-11-19 (stale); his branch commits run to 2026-12-03. progress.py: roop 89%, nikhil 79%, uday 8% (but 8 of his 12 tasks are `review`, which CLAUDE.md section 7 treats as satisfied for dependencies), shared 0%.

## 1. Open work per member (not `done`)

"Overdue" = sprint end before 2026-12-03 and status not done. A `review` task is already merged to collaboration and waits only on sign-off or a named open acceptance box.

### Roop
| ID | Title | Status | Est | Depends | Sprint | Overdue |
|---|---|---|---|---|---|---|
| R-16 | AI Usage and Controls page | review (4/5; open: S-06 contract match) | 1.5d | R-08, R-13 | S4 15-20 Dec | no |
| R-18 | ERP indicator + sync status | review (4/5; open: S-06 a/h contract) | 1d | R-05, R-08 | S4-S5 15-26 Dec | no |
| R-20 | Calm color + keyboard a11y | in-progress (`roop/R-20-calm-a11y`, tests added) | 1d | R-14 | S5 1-7 Dec | no |
| R-22 | CONTRACTS additions (S-06 h) | in-progress, 3 review rounds done | 0.5d | - | S4 3-6 Dec | due 6 Dec |
| R-21 | Read APIs billing + ERP status (`apps/portal`) | todo (proposed) | 1d | R-22, N-15, U-14 | S4 8-14 Dec | - |
| R-23 | Impact chain view + portal read API (proposed) | todo | ~3d | R-22, N-04 data | - | - |
| R-24 | "My work" inbox, saved views, empty states (proposed) | todo | ~2.5d | R-22, R-23 shell | - | - |

### Nikhil
| ID | Title | Status | Est | Depends | Sprint | Overdue |
|---|---|---|---|---|---|---|
| N-08 | Boomi correlation + impact orchestration | todo | 2d | U-07, U-08, N-04 | S2 3-7 Dec | not yet; blocked by U-07 (1/3) and U-08 (1/2) open boxes plus cross-account decision |
| N-12 | Data Hub golden record (OPTIONAL) | todo | 1.5d | U-01 | S4 15-20 Dec | no |
| N-14 | End-to-end integration tests | todo | 1.5d | U-10, U-11, N-10 | S5 22-26 Dec | no |
| N-15 | AI governance backend (S-06 c/d/e/b) | todo (proposed) | 2.5d | R-22, N-09 | S4 8-16 Dec | - |
| N-16 | Supplier Lifecycle backend (S-06 g) | todo (proposed) | 2d | R-22 | S4 10-18 Dec | - |
| N-17 | Supplier 5-factor risk score, early warnings, single-source flag | todo (proposed) | ~3d | N-04, N-16 seed | - | - |
| N-18 | Recommendation outcome tracking + accuracy KPI | todo (proposed) | ~2d | N-10, U-10 | - | - |

### Uday
| ID | Title | Status | Est | Depends | Sprint | Overdue |
|---|---|---|---|---|---|---|
| U-01 | Boomi env verification | review 3/3 | 1d | - | S0 19-20 Nov | OVERDUE (sign-off; account expiry still OPEN) |
| U-03 | Core data model + seed | review 4/4 | 2d | U-02, S-01 | S0 21-23 Nov | OVERDUE (sign-off) |
| U-04 | Auth, tenancy, RBAC | review 3/3 | 2d | U-03 | S1 24-27 Nov | OVERDUE (sign-off) |
| U-05 | Audit + correlation id | review 2/2 | 1d | U-03 | S1 24-26 Nov | OVERDUE (sign-off) |
| U-06 | Event intake + BoomiClient | review 5/5 | 2d | U-04, U-05 | S1 26-30 Nov | OVERDUE (sign-off) |
| U-07 | Boomi ERP read processes | review 1/3 (env-extension gap accepted; status mapping descoped to U-09) | 3d | U-01, N-03 | S1 25-30 Nov | OVERDUE, real open boxes |
| U-08 | Event Streams + subscriber | review 1/2 (subscriber does not start N-08; failure path not run) | 2d | U-01, U-07 | S2 1-3 Dec | due today |
| U-09 | API Management | review 2/2 | 1.5d | U-07, U-08 | S2 3-7 Dec | no |
| U-10 | Approved-action execution | todo; code + spec approved 3 Dec, Boomi build pending | 2.5d | U-07, N-10 | S3 9-14 Dec | no (ahead) |
| U-11 | Error handling, retry, dead-letter (+ retry endpoint, agent rate limit per S-06) | todo | 2d (+0.5d) | U-06, U-10 | S3-S4 12-17 Dec | no |
| U-12 | Local + hosted deployment | todo; `deploy/` does not exist; tunnel milestone (28 Nov) missed | 2d | U-02, N-03 | tunnel by 28 Nov, hosted 15-20 Dec | tunnel part OVERDUE |
| U-13 | `PATCH /me` (proposed) | todo | 0.5d | R-22 | S4 8-10 Dec | - |
| U-14 | Canonical ERP layer + adapter (proposed) | todo | 2d | U-10, U-11, R-22 | S4-S5 | - |

### Shared
| ID | Title | Status | Est | Depends | Sprint |
|---|---|---|---|---|---|
| S-01 | Freeze contracts v1 | in-progress, OVERDUE (0/3; driver Uday) | 0.5d | - | S0 19-20 Nov |
| S-02 | Sprint-end demos | todo; 4 left (7, 14, 20, 26 Dec) | 1h each | - | all |
| S-03 | E2E dry run | todo | 0.5d | U-10, R-05, R-06 | 24 Dec |
| S-04 | Security review | todo | 0.5d | U-04, U-11 | 22-23 Dec |
| S-05 | Submission package | todo | 1d | R-12, R-11, R-10 (all done) | 27-31 Dec |
| S-06 | CEO feedback split | todo 0/9 | 3d coordination | S-01 | 1-20 Dec; replaced by N-15, N-16, U-13, U-14, R-21, R-22 |

Observation: S-01 (contracts v1) is still not frozen although 8 tasks were built on v0.1 plus mocks; R-22 is the de facto freeze for the new surface.

## 2. Capacity model

Assumptions:
- 6 productive h/day/member; Est days x 6 = required hours (Est read as Claude-assisted days).
- Window 4 Dec - 31 Dec = 28 days, minus 25 Dec = 27 days = 162 h per member. The sprint plan itself schedules weekends (S0 21-23 Nov), so a 7-day week is the base case.
- Sensitivity "weekdays only": 19 weekdays (after removing Fri 25 Dec) = 114 h.
- Remaining effort for `review`/in-progress tasks is my judgement: R-16, R-18, R-20, R-22 about 0.25d each (Roop); U-01..U-09 sign-off plus real open boxes 1.0d total, U-10 1.5d left (Uday).
- Shared overhead: S-02 demos 4h split 3 ways, S-03/S-04/S-05 (2.5d) split 3 ways, so about 7h per member; Uday +3h to close S-01.
- N-12 (optional) excluded from the base. R-23/R-24/N-17/N-18 use the BRD figures; no contingency inside the table.

| Member | Open + proposed work (d) | Hours | Overhead | Need | Available (27d) | Surplus | Weekdays-only (114h) |
|---|---|---|---|---|---|---|---|
| Roop | 1.0 left on R-16/18/20/22 + R-21 1 + R-23 3 + R-24 2.5 = 7.5 | 45 | 7 | 52 | 162 | +110 h | +62 h |
| Nikhil | N-08 2 + N-14 1.5 + N-15 2.5 + N-16 2 + N-17 3 + N-18 2 = 13 | 78 | 7 | 85 | 162 | +77 h (+68 with N-12) | +29 h (+20 with N-12) |
| Uday | sign-offs 1.0 + U-10 1.5 + U-11 2.5 + U-12 2 + U-13 0.5 + U-14 2 = 9.5 | 57 | 10 | 67 | 162 | +95 h | +47 h |

Team need 204 h of 486 h (42%). On raw hours nobody is in deficit, even weekdays-only. The risk is (a) the serial wall-clock chain through Uday's Boomi UI work and one local runtime, (b) external access (section 6), (c) integration and debug time that Est does not include (section 8). If every Est is 50% optimistic, Nikhil weekdays-only goes to about -14 h (tight); Roop and Uday stay positive.

## 3. Dependency matrix (X = depends on)

Columns are the gating prerequisites; N-04, N-09, N-10, R-05, R-06, R-08, R-13 are done and omitted unless named.

| Task | R-22 | N-15 | N-16 | U-10 | U-11 | U-14 | U-07/08 residuals | N-08 | Other |
|---|---|---|---|---|---|---|---|---|---|
| R-16 close | X | X | | | | | | | S-06 e/h |
| R-18 close | X | | | | | X | | | S-06 a/h |
| R-20 | | | | | | | | | R-14 done |
| R-21 | X | X | | | | X | | | derive from Boomi data until U-14 |
| R-22 | | | | | | | | | none |
| R-23 | X | | | | | | | | N-04 |
| R-24 | X | | | | | | | | R-23 shell |
| N-08 | | | | | | | X | | cross-account decision |
| N-12 | | | | | | | | | U-01, Data Hub enabled |
| N-14 | | | | X | X | | | | N-10 |
| N-15 | X | | | | | | | | N-09; migrations in `apps/core` (Uday) |
| N-16 | X | | | | | | | | `ROLE_MATRIX` (Uday) |
| N-17 | | | X (seed) | | | | | | N-04 |
| N-18 | | | | X | | | | | N-10 |
| U-10 | | | | | | | X | | N-10 |
| U-11 | | | | X | | | | | U-06 |
| U-12 | | | | | | | | | U-02, N-03 |
| U-13 | X | | | | | | | | |
| U-14 | X | | | X | X | | | | |
| S-03 | | | | X | | | | | R-05, R-06 |
| S-04 | | | | | X | | | | U-04 |
| S-05 | | | | | | | | | R-10/11/12 done |

R-22 gates seven tasks (R-21, R-23, R-24, N-15, N-16, U-13, U-14). R-21 real data lands late because U-14 follows U-10/U-11.

## 4. Critical path to "demo on real backends + submission"

Chain: R-22 (due 6 Dec) -> U-10 Boomi build (about 1.5d left) -> U-11 (+ retry endpoint) -> U-12 hosted backend + mock ERP + Postgres, with hosted Django able to reach Boomi -> Roop flips `VITE_API_MOCK=false` -> N-14 e2e on the hosted stack -> S-04 -> S-03 -> S-05.

Dates (7-day week, no slip): U-10 about 10 Dec; U-11 about 14 Dec; U-12 hosted about 17 Dec (it depends only on U-02/N-03, so it can start now); live switch + N-14 about 20 Dec; S-04 22 Dec; S-03 24 Dec; S-05 by 28-29 Dec.

**Critical-path end: about 20 Dec for a real-backend demo, 24 Dec dry run, submission ready about 29 Dec (float 5-7 days).** Weekdays only: real-backend demo about 24 Dec and almost no float. N-08 is a second chain (blocked on U-07/U-08 residuals and the cross-account decision) but is not demo-critical: the Django orchestrator (`AGENT_BACKEND=claude|mock`, N-09 done) already runs both agents.

## 5. Parallel execution opportunities

- Roop (largest slack): R-22 -> R-23 and R-24 start now on existing seed data; R-21 last. None touch Uday's chain.
- Nikhil: N-15, N-16, N-17, N-18 are Django/Python and independent of Boomi UI work; N-17 has no R-22 dependency and can start before it merges. Only N-08 and N-14 need Uday.
- Uday: U-12 hosting setup (accounts, Dockerfiles, `deploy/`) can run beside U-10. U-13 (0.5d) could be handed to Nikhil or Roop, but CLAUDE.md folder ownership requires an explicit handoff written in the task Notes and agreed by the team.
- Inside each task, nested sessions run serializers/views/tests pieces concurrently (CLAUDE.md section 4). Boomi UI builds (U-10, N-08) cannot be parallelised.
- Clearing the 6 OVERDUE `review` tasks and S-01 needs only reviewer-lite plus a sign-off; Roop or Nikhil can do the review passes now.

## 6. External access needed

| Item | Status | Evidence |
|---|---|---|
| Boomi Integration (local runtime) | CONFIRMED | `docs/BOOMI_ENV.md` s2: runtime `ESI-PC28` online in `BIMBA-OPCUA-Test`; `boomi/TEST_LOG.md` 2026-11-30 SG_Get_* PASS (0.44-1.2 s). It is Uday's PC and must stay on; listener exposes no headers or HTTP status. |
| Event Streams | CONFIRMED (Starter) | U-08 notes in `tasks/UDAY.md`: topics, subscription, publisher to subscriber end to end, 2-3 s latency; 120k msgs/year, 2 routes/env; token expires 2027-01-31. Failure path not run. |
| API Management | CONFIRMED, local only | BOOMI_ENV s7 2026-11-30: no key 401, valid key 200 for 5 APIs, 429 over 60/min; gateway `localhost:8077`, second runtime in `SG-Gateway-Test`. |
| Agentstudio | CONFIRMED (Nikhil's account) | `boomi/TEST_LOG.md`: SG Risk Analyst and SG Recovery Planner run live; N-07 notes record 26 live runs passing. BOOMI_ENV s9 Nikhil row is still TODO. |
| Flow | BLOCKED in Uday's account; unknown in Roop's | BOOMI_ENV headline 1: not available. Roop row TODO. R-06 delivered as spec/test plan under `boomi/flow/`; UI-only approval is the documented fallback (CONTRACTS s8). |
| Data Hub | Accessible, nothing created | BOOMI_ENV s3; N-12 optional. |
| Boomi account expiry | UNKNOWN (risk) | BOOMI_ENV headline 4: "OPEN: confirm it outlives 31 Dec 2026". Roop and Nikhil accounts not recorded. |
| Cross-account sharing | OPEN decision | BOOMI_ENV s9: processes, topics, gateway are per account; N-08 reads Uday's `SG_Get_*`. |
| Connection licences | Limited | 3 Standard + 3 Test, 2 Test left (BOOMI_ENV s8). |
| Anthropic API key | NOT CONFIRMED | No evidence in tasks or docs (`.env` is gitignored). Needed only for `AGENT_BACKEND=claude`; Agentstudio works without it. Ask Nikhil. |
| Hosting (Render/Neon or other) | NOT STARTED | `deploy/` and `docs/INSTALL.md` do not exist at 325a7f3; U-12 0/3; no hosting account named. |
| Vercel | Config ready, deployment unverified | R-19 done (`frontend/vercel.json`, README), but Roop's 1 Dec Handoff still lists "import the repo in Vercel" as next step. Demo mode (`VITE_API_MOCK=true`) works standalone. |
| Tunnel | MISSING | BOOMI_ENV s2: localhost works for Uday only; U-12 tunnel milestone (28 Nov) not delivered; nothing lets hosted Django or teammates reach `ESI-PC28`. |

## 7. Integration blockers

1. Hosted Django cannot reach Uday's PC (`ESI-PC28:9090` or gateway 8077) without a stable tunnel or a Boomi cloud runtime; neither exists. Until then "real backend" means only Uday's machine.
2. Per-member Boomi accounts vs N-08/N-05/N-06 assuming one account; decision pending (BOOMI_ENV s9).
3. U-08 subscriber is a placeholder for N-08; U-07 env-extension gap and descoped status mapping leave error contracts to U-09 and Django.
4. S-01 not frozen; S-06 shapes exist only as MSW mocks until R-22 merges and all three sign.
5. MSW-only endpoints today (Roop Handoff): `/lifecycle/*`, `/admin/ai-usage|billing|ai-limits|ai-capabilities*`, `PATCH /me`, `POST /executions/{id}/retry`, `/integrations/erp-status`, `/agents`.
6. Single local runtime: Event Streams latency 2-3 s, 120k message cap, online only while the PC is on.
7. Stale Handoff blocks (Uday 19 Nov, Nikhil 27 Nov) hide true state.

## 8. Testing and deployment effort estimate

| Item | Effort | Owner |
|---|---|---|
| Hosted deployment (backend, mock ERP, Postgres, env, CORS, tunnel or cloud runtime) | 2d (U-12) + 1d risk buffer | Uday |
| U-10 Boomi build (spec exists) | 1-1.5d | Uday |
| N-08 Boomi build, if kept | 2d + 1d debug | Nikhil |
| E2E tests (N-14) | 1.5d | Nikhil |
| Live-mode switch and UI regression on 6 MSW-only areas | 1.5-2d | Roop |
| Security review S-04 | 0.5d | all |
| Dry run S-03 and fixes | 0.5d + 1d buffer | all |
| Unit tests for new tasks | inside each Est | owners |
| Unmodelled integration/debug contingency | 3-4 team-days (about 22 h per member) | - |

With contingency: Roop about 74 h, Nikhil about 107 h, Uday about 92 h; all within 162 h, but Nikhil is at 94% and Uday at 81% of the weekdays-only 114 h.

## 9. Minimum viable scope (ranked cuts)

Keep (the story): disruption -> impact -> AI explanation with evidence -> approval -> ERP write -> audit, on real backends: U-10, U-11, U-12 (hosted, or local plus tunnel), N-14, S-03, S-04, S-05, R-22 sign-off, closing R-16/R-18 on real endpoints.

Cut in this order:
1. N-12 Data Hub (already optional).
2. R-24 "My work" inbox (UI-only nice-to-have).
3. N-18 outcome tracking + accuracy KPI (needs execution history; low demo value).
4. U-14 beyond mock adapter + `erp_type` (SAP stub out); R-18 can derive status from Boomi execution data.
5. N-17: keep only single-source flag + early warnings.
6. R-23: reduce to read API plus one component reusing case-detail data.
7. N-08 Boomi-native orchestration: fall back to the Django orchestrator (N-09) and keep Boomi for ERP reads, Event Streams, API Management and execution.
8. N-16 Lifecycle backend: keep MSW-seeded lifecycle in demo mode (R-15 is done).
9. R-06 native Flow stays spec-only; UI approval is the demo.

Freeze new scope (R-23, R-24, N-17, N-18) on 10 Dec unless U-10 is complete; hard stop on features 20 Dec.

## Summary
- Roop: +110 h (base) / +62 h (weekdays-only); needs 52 of 162 h; best candidate to absorb U-13 or review sign-offs.
- Nikhil: +77 h / +29 h; 85 h needed (+9 h if N-12); tightest if Est slip 50%.
- Uday: +95 h / +47 h on hours, but owns the serial Boomi chain U-10 -> U-11 -> U-12 and the 6 overdue review items.
- Critical-path end: real-backend demo about 20 Dec (about 24 Dec weekdays-only), dry run 24 Dec, submission ready about 29 Dec.
- Blocked or unknown access: hosting account, tunnel to ESI-PC28, Anthropic key, Flow, Boomi account expiry, cross-account decision.
- First cuts: N-12, R-24, N-18, U-14 beyond mock adapter, N-08 (use Django orchestrator).
