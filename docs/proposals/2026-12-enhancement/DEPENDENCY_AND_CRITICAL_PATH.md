# Dependency Matrix and Critical Path

Status: PROPOSED - review only, not approved
Updated 2026-12-04 for BRD V2 (U-10 from a stub, FR-21 in U-10/U-11, NFR-10 in U-12, R-25 added, Uday slack recomputed; gates unchanged)
Baseline: `origin/collaboration` @ 325a7f3ca311e5073ba04010eba6defd7822b10f (2026-12-01 07:08 UTC)
Date: 2026-12-03 (deadline 2026-12-31, fixed)
Supersedes / revises: proposed revision to `docs/PROJECT_PLAN.md` section 3 (sprints, critical path). Dates are a plan for discussion, not commitments; Nikhil and Uday must confirm their lanes.

Assumptions: 7-day week, 6 productive h/day, no slip, 25 Dec off. Calendar: 4 Dec is a Friday, 6 and 13 and 20 Dec are Sundays, 24 Dec is a Thursday. Estimates from `tasks/*.md` and the S-06 split.

## 1. Dependency matrix (X = depends on)

Done prerequisites (N-04, N-09, N-10, R-05, R-06, R-08, R-13) omitted unless named.

| Task | Owner | R-22 | N-15 | N-16 | U-10 | U-11 | U-12 | U-14 | U-07/08 residuals | Other |
|---|---|---|---|---|---|---|---|---|---|---|
| R-20 calm + a11y | Roop | | | | | | | | | merge only |
| R-22 CONTRACTS | Roop | | | | | | | | | sign-off by Nikhil + Uday |
| R-16 close | Roop | X | X | | | | | | | S-06 e/h |
| R-18 close | Roop | X | | | | | | | X | S-06 a/h |
| R-21 billing + ERP status read APIs | Roop | X | X | | | | | X (or derive from Boomi data) | | |
| R-23 impact chain | Roop | X | | | | | | | | N-04 data |
| R-24 inbox, saved views, empty states | Roop | X | | | | | | | | R-23 shell |
| R-25 Supplier 360 + visual regression (Should, first to drop) | Roop | | | | | | | | | R-20 merged; existing APIs |
| N-08 Boomi correlation | Nikhil | | | | | | | | X | cross-account decision |
| N-12 Data Hub (optional) | Nikhil | | | | | | | | | U-01, Data Hub enabled |
| N-15 AI governance | Nikhil | X | | | | | | | | N-09; migrations in `apps/core` (Uday) |
| N-16 Lifecycle backend | Nikhil | X | | | | | | | | `ROLE_MATRIX` (Uday) |
| N-17 risk score, warnings, single-source | Nikhil | | | X (seed only) | | | | | | N-04 |
| N-18 outcome tracking | Nikhil | | | | X | | | | | N-10 |
| N-14 e2e tests | Nikhil | | | | X | X | X (hosted run) | | | N-10 |
| U-10 approved-action execution (starts from a stub; includes FR-21 idempotent write + read-back verify) | Uday | | | | | | | | X | N-10 |
| U-11 errors, retry, dead-letter (+ retry route; FR-21 retry reuses key, reconciliation job + API) | Uday | | | | X | | | | | U-06 |
| U-12 local + hosted deployment (includes NFR-10 demo protection) | Uday | | | | | | | | | U-02, N-03; tunnel or cloud runtime |
| U-13 `PATCH /me` | Uday | X | | | | | | | | |
| U-14 canonical ERP layer | Uday | X | | | X | X | | | | |
| Live-mode switch (Roop) | Roop | | X | X | X | X | X | | | `VITE_API_MOCK=false` |
| S-03 dry run | all | | | | X | X | X | | | R-05, R-06 |
| S-04 security review | all | | | | | X | X | | | U-04 |
| S-05 submission package | Roop | | | | | | | | | R-10/11/12 done; S-03 |

R-22 gates seven tasks (R-21, R-23, R-24, N-15, N-16, U-13, U-14). Sign-off of the six overdue `review` tasks (U-01..U-09 subset) and S-01 is not a dependency of any other task but must close before the S-05 package.

## 2. Critical path

| Step | Task | Start | Finish | Owner |
|---|---|---|---|---|
| 1 | R-22 sign-off (gate) | 4 Dec | 6 Dec | Roop, Nikhil, Uday |
| 2 | U-10 Boomi build + close, **starts from a stub** (no execution process exists; FR-21 verify inside) | 4 Dec | about 11 Dec (Boomi build slot; task-file window ends 14 Dec) | Uday |
| 3 | U-11 + retry route | 11 Dec | 14 Dec | Uday |
| 4 | U-12 hosted backend, mock ERP, Postgres, Boomi reachability | 14 Dec | 17 Dec | Uday |
| 5 | Live switch + UI regression on 6 MSW-only areas | 18 Dec | 20 Dec | Roop |
| 6 | N-14 e2e on hosted stack | 18 Dec | 21 Dec | Nikhil |
| 7 | **Real-backend demo ready** | - | **20 Dec** (target 20-24 Dec) | all |
| 8 | S-04 security review | 22 Dec | 23 Dec | all |
| 9 | S-03 dry run + fixes | 23 Dec | 24 Dec | all |
| 10 | S-02 final demo, video | 26 Dec | 27 Dec | Roop driver |
| 11 | S-05 submission package ready | 27 Dec | 29 Dec | Roop |
| 12 | Buffer, submit | 30 Dec | 31 Dec | all |

- 7-day week: real-backend demo about 20 Dec, dry run 24 Dec, submission ready about 29 Dec, float 5-7 days.
- Weekdays-only: demo about 24 Dec, almost no float; Boomi UI work (U-10, U-11) is the long pole because it cannot be split.
- N-08 is a second chain (blocked by U-07/U-08 residuals and the cross-account decision) but is not demo-critical.
- U-12 depends only on U-02 and N-03, so setup can start now beside U-10; this is the main schedule lever (see section 5).

## 3. Slack per task (7-day case)

Slack = latest finish that still allows demo on 20-24 Dec and the S-04/S-03 gates, minus planned finish.

| Task | Planned finish | Latest finish | Slack (days) | Note |
|---|---|---|---|---|
| R-22 | 6 Dec | 6 Dec | 0 | Gate; blocks 7 tasks |
| U-10 | 10 Dec | 10 Dec | 0 | Critical |
| U-11 | 14 Dec | 14 Dec | 0 | Critical |
| U-12 | 17 Dec | 17 Dec | 0 | Critical; started early it gains 2-3 d |
| Live switch | 20 Dec | 21 Dec | 1 | |
| N-14 | 21 Dec | 22 Dec | 1 | Needs U-12 |
| S-04 | 23 Dec | 23 Dec | 0 | Fixed slot |
| S-03 | 24 Dec | 24 Dec | 0 | Fixed slot |
| S-05 | 29 Dec | 30 Dec | 1-2 | |
| N-15 | 9 Dec | 14 Dec | 5 | R-21 and R-16 close need it |
| R-21 | 14 Dec | 18 Dec | 4 | Falls back to Boomi-derived data |
| N-16 | 11 Dec | 18 Dec | 7 | Cut candidate |
| N-17 | 6 Dec | 20 Dec | 14 | No R-22 dependency |
| N-18 | 14 Dec | 20 Dec | 6 | Needs U-10; cut candidate |
| R-23 | 9 Dec | 18 Dec | 9 | |
| R-24 | 12 Dec | 18 Dec | 6 | Cut candidate |
| U-13 | 8 Dec | 15 Dec | 7 | Could move to Roop with written handoff |
| U-14 | 19 Dec | 22 Dec | 3 | Mock adapter only |
| N-08 | 15 Dec | 17 Dec | 2 | Optional path |
| R-16, R-18 close | 15 Dec | 18 Dec | 3 | After N-15 and U-14 |
| R-20 merge | 5 Dec | 10 Dec | 5 | Merge only |

## 4. Parallel lanes by member (day by day, 7-day case)

Cells show planned focus; "+" means a second task shares the day. N-12 omitted. Dec 25 off.

| Date | Roop | Nikhil | Uday |
|---|---|---|---|
| 4 Fri | R-20 merge, R-22 last fixes | N-17 | Hosting account + tunnel decision (1 h), U-10 build |
| 5 Sat | R-22 sign-off chase, review of overdue tasks | N-17 | U-10 build |
| 6 Sun | **Gate: R-22 signed**; R-23 start | N-17 done | U-10 test, S-01 close |
| 7 Mon | R-23 | N-15 | U-10 + sign-offs |
| 8 Tue | R-23 | N-15 | U-13 + sign-offs |
| 9 Wed | R-23 done | N-15 done, N-16 | U-10 close |
| 10 Thu | **Gate: scope freeze**; R-24 | N-16 | U-10 done |
| 11 Fri | R-24 | N-16 done | U-11 |
| 12 Sat | R-24 done | N-18 | U-11 |
| 13 Sun | R-21 | N-18 | U-11 |
| 14 Mon | R-21 done | N-18 done | U-11 done, U-12 start |
| 15 Tue | R-16/R-18 close | N-08 (if kept) | U-12 |
| 16 Wed | R-16/R-18 close | N-08 | U-12 |
| 17 Thu | Buffer, a11y pass | N-08 debug | U-12 hosted done |
| 18 Fri | Live switch | N-14 | U-14 |
| 19 Sat | Live switch | N-14 | U-14 |
| 20 Sun | **Real-backend demo target**; feature stop | N-14 | Fixes |
| 21 Mon | UI regression fixes | N-14 done | Fixes |
| 22 Tue | S-04 | S-04 | S-04 |
| 23 Wed | S-03 prep | S-03 prep | S-03 fixes |
| 24 Thu | **Gate: demo live**; S-03 | S-03 | S-03 |
| 25 Fri | off | off | off |
| 26 Sat | S-02 demo, video | S-02 | S-02 |
| 27 Sun | Video, S-05 start | Fix list | Fix list |
| 28 Mon | S-05 | Buffer | Buffer |
| 29 Tue | S-05 ready | Buffer | Buffer |
| 30 Wed | Submit | Support | Support |
| 31 Thu | Reserve | Reserve | Reserve |

Weekdays-only variant: drop 5, 6, 12, 13, 19, 20, 26, 27; the real-backend demo moves to about 24 Dec, so cuts 2, 3, 7 (R-24, N-18, N-08) should be taken at the 10 Dec gate.

## 5. Schedule levers

| Lever | Effect |
|---|---|
| Start U-12 setup (hosting, Dockerfile, tunnel choice) on 4 Dec, in parallel with U-10 | Hosted date 17 Dec -> about 14 Dec; adds 3 days float |
| Move U-13 (0.5 d) to Roop with a written handoff in the task Notes | Frees 3 h on Uday's serial lane; needs team agreement because of folder ownership |
| Roop or Nikhil review the six overdue `review` tasks | Removes sign-off load from Uday |
| Drop N-08 | Removes the second Boomi UI chain and the cross-account dependency |

## 5a. BRD V2 update (advisor estimate, 4 Dec; owners confirm by 6 Dec)

- U-10 is a stub today (`StubExecutionTrigger`, no Boomi execution process), so its "1.5 d left" was optimistic. FR-21 (idempotent write, read-back verify, VERIFIED/MISMATCH) sits inside U-10; the retry-reuses-key and reconciliation job + API sit inside U-11. NFR-10 demo protection sits in U-12 (with R-19 for the kiosk user and frontend env).
- Uday's added Must work: +16 h (FR-21 10 h, NFR-10 6 h), about 2.7 working days on the serial chain.

| Task | Planned finish V1 | Planned finish V2 | Latest finish | Slack V2 (days) | Note |
|---|---|---|---|---|---|
| U-10 | 10 Dec | 11 Dec (+6 h) | 10 Dec | -1 | Over latest finish; recover by dropping sign-off load or moving verification logic to Nikhil |
| U-11 | 14 Dec | 16 Dec (+4 h) | 14 Dec | -2 | Reconciliation job + API |
| U-12 | 17 Dec | 19 Dec (+6 h) | 17 Dec | -2 | Starting setup on 4 Dec recovers 2-3 d, so about 0 net |
| Live switch | 20 Dec | 21 Dec | 21 Dec | 0 | Was 1 |
| N-14 | 21 Dec | 22 Dec | 22 Dec | 0 | Was 1 |
| Real-backend demo | 20 Dec | about 22 Dec | 24 Dec (gate) | 2 | Float to the 29 Dec package date shrinks; the 20 Dec feature stop is at risk for the hosted stack |

Uday lane load: 83 h of 162 h (51%) 7-day; 83 of 114 h (73%) weekdays-only; 105 of 114 h (92%) with contingency. Levers: start U-12 setup now; move Django-side verification and reconciliation to Nikhil's workflow app (needs Nikhil and Uday approval); take cuts 2-3 at the 10 Dec gate.

Roop lane additions: +15 h Must (R-21 reconciliation UI 4, FR-09 UI 3, FR-04 UI 2, NFR-10 and R-19 kiosk doc 2, WCAG 2.2 R-20 follow-up 4). **R-25 (Should, 14 h: Supplier 360 FR-22 + visual regression NFR-09)** goes in Roop's 15-17 Dec buffer, after R-20 and the live-mode checks, and is the first Should to drop. FR-07 (N-18) and FR-10 (R-24) are Should, cut candidates at the 10 Dec freeze.

Gates are unchanged: 6 Dec R-22, 10 Dec scope freeze, 20 Dec feature stop, 24 Dec demo live, about 29 Dec package, 31 Dec submit.

## 6. Decision gates

| Gate | Date | Condition to pass | If missed |
|---|---|---|---|
| R-22 sign-off | 6 Dec | Nikhil and Uday approve CONTRACTS 11-16 and the S-06 split | N-15, N-16, U-13, U-14, R-21, R-23, R-24 slide day for day; start N-17 and U-12 anyway |
| Scope freeze | 10 Dec | U-10 complete or on track; cuts decided (R-24, N-18, N-08, U-14 depth) | Freeze anyway; cut by rank in DELIVERY_FEASIBILITY section 8 |
| Feature stop | 20 Dec | Real-backend demo works on the hosted stack | Switch demo to local stack plus mock fallback |
| Demo live | 24 Dec | S-03 dry run passes on the chosen stack | Record video on the local stack; submit with mock data labelled |
| Submit | 31 Dec | S-05 package complete | Fixed deadline; submit the last good build |
