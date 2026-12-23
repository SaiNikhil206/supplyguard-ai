# Delivery Feasibility (28 days to 31 Dec 2026)

Status: PROPOSED - review only, not approved
Updated 2026-12-04 for BRD V2 (added Must effort of about 42 h; hours re-validated; ERP execution stubbed)
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f (2026-12-01 07:08 UTC)
Date: 2026-12-03 (deadline 2026-12-31, fixed)
Supersedes / revises: proposed revision to `docs/PROJECT_PLAN.md` sections 2-3 (work split, sprints, risks) and the S-06 split in `tasks/proposals/S-06-split.md`. Nothing here is agreed; Nikhil and Uday must confirm their rows.

Sources: capacity analysis (02), repo inventory (01), `docs/BOOMI_ENV.md`, `boomi/TEST_LOG.md`, `tasks/*.md` at the baseline. Estimates are the task files' Est values read as Claude-assisted days.

## 1. Verdict

**FEASIBLE WITH CUTS.**

| Reason | Detail |
|---|---|
| Hours are still sufficient | After the BRD V2 additions the team needs about 246 h (204 h base + 42 h added Must work) of 486 h available (51%) in the 7-day case; 246 of 342 h (72%) weekdays-only. Advisor estimate, owners confirm by 6 Dec. |
| ERP execution is STUBBED at baseline | Default `StubExecutionTrigger` only logs (`workflow/hooks.py:73-90`, `config/settings.py:209-211`); no Boomi execution process exists, retry has no route, no VERIFIED/MISMATCH state. U-10 and U-11 are `todo`. This is the top schedule risk (RK-20). |
| Schedule risk is not hours | FR-21 adds about 16 h to Uday's serial lane. The demo chain is serial through one person (Uday) and one local Boomi runtime (U-10 -> U-11 -> U-12), and hosted Django cannot yet reach that runtime. |
| Access gaps are unresolved | Hosting account, tunnel to `ESI-PC28`, Anthropic key, Flow, Boomi account expiry are blocked or unknown (section 3). |
| Weekdays-only has little float | Real-backend demo moves from about 20-22 Dec to about 24 Dec (weekdays-only case); Nikhil goes negative if estimates slip 50%. |
| Cuts restore float | Cuts 1-5 (section 8) free about 39 h versus the base plan and protect the story: disruption, impact, AI explanation, approval, ERP write, audit. |

Proposed priority change: the scope sheet marked FR-03 (R-23), FR-04 (N-17) and FR-07 (N-18) as Must. BRD V2 keeps R-23 and N-17 Must in reduced form and sets FR-07 (N-18) to Should, cut candidate, aligned with FR-10 (R-24); the team decides at the 10 Dec scope freeze. FR-21, FR-09 minimal, NFR-10 and the WCAG 2.2 delta are Must and not on the cut list.

## 2. Person-hours by member

### Assumptions
- 6 productive h/day/member. Window 4 Dec - 31 Dec = 28 days minus 25 Dec = 27 days = 162 h (7-day week; the plan already schedules weekends, e.g. S0 21-23 Nov).
- Weekdays-only: 19 weekdays after removing Fri 25 Dec = 114 h.
- Remaining effort on `review`/in-progress tasks is judgement: R-16/18/20/22 about 0.25 d each (Roop); U-01..U-09 sign-off plus real open boxes 1.0 d total and U-10 1.5 d left (Uday).
- Shared overhead per member about 7 h (S-02 demos, S-03/04/05 split three ways); Uday +3 h to close S-01.
- N-12 (optional Data Hub) excluded. R-23/R-24/N-17/N-18 use BRD figures. Contingency shown separately.

### Required hours, split by source
| Member | Existing open work | S-06 split work | New proposals | Total required |
|---|---|---|---|---|
| Roop | 13 h (6 h R-16/18/20/22 left + 7 shared) | 6 h (R-21) | 33 h (R-23 18, R-24 15) | **52 h** |
| Nikhil | 28 h (N-08 12, N-14 9, 7 shared) | 27 h (N-15 15, N-16 12) | 30 h (N-17 18, N-18 12) | **85 h** |
| Uday | 49 h (sign-offs 6, U-10 9, U-11 base 12, U-12 12, 10 shared) | 18 h (retry route + rate limit 3, U-13 3, U-14 12) | 0 h | **67 h** |
| Team | 90 h | 51 h | 63 h | **204 h** |

### Available vs required
| Member | Required | 7-day (162 h) surplus | Weekdays-only (114 h) surplus | With +22 h contingency, weekdays-only | Est slip 50%, weekdays-only |
|---|---|---|---|---|---|
| Roop | 52 h | +110 h | +62 h | +40 h (need 74 h) | +36 h (need 78 h) |
| Nikhil | 85 h | +77 h (+68 with N-12) | +29 h (+20 with N-12) | +7 h (need 107 h, 94% used) | -14 h (need 128 h) |
| Uday | 67 h | +95 h | +47 h | +22 h (need 92 h, 81% used) | +14 h (need 101 h) |

Nobody is in deficit on raw hours except Nikhil in weekdays-only plus 50% slip. Contingency is unmodelled integration and debug time (3-4 team-days, about 22 h per member).

### Added effort from BRD V2 (advisor estimate; owners confirm by 6 Dec)

| Item | Uday h | Nikhil h | Roop h |
|---|---|---|---|
| FR-21 verify + reconciliation (Must) | 10 | - | 4 |
| FR-09 minimal (Must) | - | 6 | 3 |
| FR-04 weights + coverage (Must, beyond the N-17 reduced form) | - | 5 | 2 |
| NFR-10 demo protection (Must) | 6 | - | 2 |
| NFR-05 WCAG 2.2 delta (Must) | - | - | 4 |
| **Must subtotal (42 h)** | **16** | **11** | **15** |
| FR-22 Supplier 360 (Should, R-25) | - | - | 8 |
| NFR-09 visual regression (Should, R-25) | - | - | 6 |

### Re-validated hours (Must only; keeping R-25 adds 14 h to Roop)

| Member | Base | Added Must | New total | 7-day surplus (162 h) | Weekdays-only surplus (114 h) | With +22 h contingency, weekdays-only |
|---|---|---|---|---|---|---|
| Roop | 52 h | 15 h | 67 h | +95 h | +47 h | +25 h (need 89 h; 103 h with R-25) |
| Nikhil | 85 h | 11 h | 96 h | +66 h | +18 h | -4 h (need 118 h, over capacity) |
| Uday | 67 h | 16 h | 83 h | +79 h | +31 h | +9 h (need 105 h, 92% used) |
| Team | 204 h | 42 h | 246 h | +240 h | +96 h | - |

Reading: raw hours still fit, but Nikhil has no float on weekdays-only with contingency and Uday has the least slack on the critical chain. This confirms FEASIBLE WITH CUTS: if estimates slip, Should work goes first (R-25 first), then the ranked cuts in section 8. Mitigation proposals (need Nikhil and Uday approval): move the Django-side verification and reconciliation logic to Nikhil's workflow app; start U-12 setup on 4 Dec.

## 3. External access and Boomi licensing

| Item | Status | Evidence |
|---|---|---|
| Boomi Integration (local runtime) | confirmed | `docs/BOOMI_ENV.md` s2: runtime `ESI-PC28` online in `BIMBA-OPCUA-Test`; `boomi/TEST_LOG.md` 2026-11-30 `SG_Get_*` PASS (0.44-1.2 s). Uday's PC must stay on; listener exposes no headers or HTTP status. |
| Event Streams | confirmed (Starter) | U-08 notes: publisher to subscriber end to end, 2-3 s latency; 120k msgs/year, 2 routes/env; token expires 2027-01-31. Failure path not run. |
| API Management | confirmed, local only | BOOMI_ENV s7 (2026-11-30): 401 without key, 200 with key for 5 APIs, 429 over 60/min; gateway `localhost:8077` on a second runtime. |
| Agentstudio | confirmed (Nikhil's account) | TEST_LOG: SG Risk Analyst and SG Recovery Planner live; N-07 notes 26 live runs passing. BOOMI_ENV s9 Nikhil row still TODO. |
| Flow | blocked (Uday), unknown (Roop) | BOOMI_ENV headline 1: not available; Roop row TODO. R-06 is spec only; UI-only approval is the documented fallback (CONTRACTS s8). |
| Data Hub | unknown value | Accessible, nothing created; N-12 optional. |
| Boomi account expiry | unknown | BOOMI_ENV headline 4 "OPEN: confirm it outlives 31 Dec 2026"; Roop and Nikhil accounts not recorded. |
| Cross-account sharing | unknown (decision open) | BOOMI_ENV s9: processes, topics, gateway are per account; N-08 reads Uday's `SG_Get_*`. |
| Connection licences | confirmed, limited | 3 Standard + 3 Test, 2 Test left (BOOMI_ENV s8). |
| Anthropic API key | unknown | No evidence in tasks or docs (`.env` gitignored). Only needed for `AGENT_BACKEND=claude`; Agentstudio works without it. Ask Nikhil. |
| Hosting account (Render/Neon or other) | blocked | `deploy/` and `docs/INSTALL.md` absent at baseline; U-12 0/3; no account named. |
| Vercel | unknown | R-19 done (`frontend/vercel.json`) but Roop's 1 Dec Handoff still lists "import the repo in Vercel". Demo mode (`VITE_API_MOCK=true`) works standalone. |
| Tunnel to `ESI-PC28` | blocked | U-12 tunnel milestone (28 Nov) not delivered; nothing lets hosted Django or teammates reach the runtime. |

## 4. Integration blockers

| # | Blocker | Affects | Needed to clear |
|---|---|---|---|
| B1 | Hosted Django cannot reach Uday's PC (`:9090`, gateway `:8077`) | U-10, U-12, N-14, S-03 | Stable tunnel or Boomi cloud runtime; decide by 6 Dec |
| B2 | Per-account Boomi assets vs N-05/N-06/N-08 assuming one account | N-08 | Decision in BOOMI_ENV s9 |
| B3 | U-08 subscriber is a placeholder for N-08; U-07 env-extension gap; status mapping descoped to U-09 | N-08, U-10 | Close residual boxes or drop N-08 (cut 7) |
| B4 | S-01 contracts v1 not frozen; S-06 shapes exist only as MSW mocks | R-16, R-18, R-21, N-15, N-16 | R-22 sign-off by 6 Dec |
| B5 | MSW-only endpoints: `/lifecycle/*`, `/admin/ai-*`, `/admin/billing`, `PATCH /me`, `POST /executions/{id}/retry`, `/integrations/erp-status` | Live-mode switch | N-15, N-16, U-11, U-13, R-21 |
| B6 | Single local runtime: 2-3 s Event Streams latency, 120k cap, online only while PC is on | Demo reliability | Rehearse on the final runtime; keep mock fallback |
| B7 | Stale Handoff blocks (Uday 19 Nov, Nikhil 27 Nov) hide true state | Planning accuracy | Refresh in next `/handoff` |

## 5. Testing and deployment effort

| Item | Effort | Owner |
|---|---|---|
| Hosted deployment (backend, mock ERP, Postgres, env, CORS, tunnel or cloud runtime) | 2 d (U-12) + 1 d buffer | Uday |
| U-10 Boomi build (spec exists) | 1-1.5 d | Uday |
| N-08 Boomi build, if kept | 2 d + 1 d debug | Nikhil |
| E2E tests (N-14) | 1.5 d | Nikhil |
| Live-mode switch and UI regression on the 6 MSW-only areas | 1.5-2 d | Roop |
| Security review S-04 | 0.5 d | all |
| Dry run S-03 and fixes | 0.5 d + 1 d buffer | all |
| Unit tests for new tasks | inside each Est | owners |
| Unmodelled integration/debug contingency | 3-4 team-days (about 22 h per member) | - |

Test baseline: backend 1244 passed / 6 skipped (TEST_REPORT), 39 Vitest files, `tests/e2e` absent. TC-01/02/03/07/08/09 belong to N-14 and are unbuilt.

## 6. Minimum viable hackathon scope (MVHS)

A real-backend demo of: disruption -> impact -> AI explanation with evidence -> approval -> ERP write -> audit.

| Must item | Task | Why in MVHS |
|---|---|---|
| FR-02 execute approved ERP change, retry | U-10 (starts from a stub), U-11 (+ retry route) | The real ERP write and recovery path |
| FR-21 idempotency + write-back verification + reconciliation (Must) | inside U-10 / U-11; R-21 report UI | Proves the write is real and checkable (VERIFIED/MISMATCH) |
| FR-09 minimal qualification + activation with approval (Must) | N-16 minimal; R-15 follow-up | Lifecycle approval, document validity, audit |
| NFR-10 hosted demo protection (Must) | U-12, R-19 | Public URL must not expose admin or burn the AI budget |
| NFR-05 WCAG 2.2 delta (Must) | R-20 follow-up | Accessibility claim |
| FR-14 hosted frontend + backend, seed, reset script | U-12, R-19 | Judges need a live URL |
| FR-01 (minimal) | R-22 sign-off; close R-16/R-18 on real endpoints; N-15 only for usage and limits shown in the demo | Removes MSW-only gaps on the demo path |
| FR-15 rehearsal + video, 4 scenarios | N-14, S-03, S-02 | Proves the chain end to end |
| FR-16 calm palette + keyboard a11y | R-20 merge | Already built, only merge |
| FR-17 Marketplace package | R-12, S-05 | Submission artifact |
| FR-03 reduced | R-23: read API + one component reusing case-detail data | Visible differentiator at low cost |
| FR-04 reduced | N-17: single-source flag + early warnings (FR-05/06) on the existing score | Cheap on top of `impact.py` |
| Security + submission | S-04, S-05 | Required gates |

Not in MVHS: N-12, N-08 (Django orchestrator N-09 covers both agents), R-24, N-18 (FR-07), R-25 (FR-22, NFR-09), SAP stub, native Flow. Only the minimal N-16 slice for FR-09 stays in MVHS; the full N-16 live Lifecycle backend remains cut 8, and cutting all of N-16 would drop FR-09 minimal, which is Must (decide at the 10 Dec freeze).

## 7. Review-only conflicts found (reported, not acted on)

| Item | Why it conflicts with a review session | Note |
|---|---|---|
| SessionStart hook `gitflow.py local-sync` | Updates `collaboration`, pulls and merges into the task branch on session start | Review used a read-only checkout (`D:/hackathon/sg-review`) |
| `auto-merge.yml` | A push to a `roop/**`, `nikhil/**`, `uday/**` branch whose task is `review` or `done` can merge into `collaboration` | Keep review output untracked and uncommitted |
| `branch-sync.yml` | Every push to `collaboration` merges into all open task branches | Parallel branches receive changes without a human step |
| Unapproved teammate-file edits | `origin/roop/R-22-contracts-draft--contracts` adds 103 lines to `tasks/NIKHIL.md` and 48 to `tasks/UDAY.md` (N-15/N-16/U-13/U-14 blocks) that the S-06 document says Roop must not write | Must not be merged before Nikhil and Uday approve; check the task status on that branch so auto-merge does not pick it up |

No change to these safeguards is proposed.

## 8. Recommended scope reductions (ranked, hours saved vs base plan)

| Rank | Cut | Hours saved | Notes |
|---|---|---|---|
| 0 | R-25 Supplier 360 + visual regression (FR-22, NFR-09) | 14 h | First Should to drop; new in V2, UI-only, depends on R-20 |
| 1 | N-12 Data Hub | 0 (9 h vs optional) | Already optional |
| 2 | R-24 inbox, saved views, empty states | 15 h | UI-only; keep empty states if time |
| 3 | N-18 outcome tracking + KPI (FR-07, Should) | 12 h | Needs execution history; low demo value |
| 4 | U-14 beyond mock adapter + `erp_type` (no SAP stub) | about 6 h | R-18 derives status from Boomi execution data |
| 5 | N-17 reduced to single-source flag + early warnings | about 6 h | Drops the five-factor breakdown UI |
| 6 | R-23 reduced to read API + one component | about 6 h | |
| 7 | N-08 Boomi-native orchestration, use Django orchestrator | 18 h (12 build + 6 debug) | Boomi stays for ERP reads, Event Streams, API Mgmt, execution |
| 8 | N-16 live Lifecycle backend (keep MSW demo) | 12 h | R-15 UI is done |
| 9 | R-06 native Flow | 0 h | Already spec-only; UI approval is the demo |

Cumulative: cuts 1-5 about 39 h; cuts 1-8 about 75 h; adding R-25 (cut 0) gives 14 h more. Cuts 0, 2 and 3 (41 h) about offset the 42 h of added Must work. FR-21, FR-09 minimal, NFR-10 and WCAG 2.2 are Must and are not on this list. Freeze new scope (R-23, R-24, N-17, N-18) on 10 Dec unless U-10 is complete; hard feature stop 20 Dec.

## 9. Recommended immediate actions (PROPOSED)
1. Uday: decide tunnel vs Boomi cloud runtime and create the hosting account by 6 Dec.
2. Nikhil and Uday: confirm or reject the S-06 split rows; R-22 needs sign-off by 6 Dec.
3. Each member: record Boomi account expiry in BOOMI_ENV s9; Nikhil: confirm the Anthropic key.
4. Roop or Nikhil: run reviewer-lite on the six overdue `review` tasks so sign-off does not wait on Uday.
