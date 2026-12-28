# Tasks - Shared (whole team)

There is no team lead. Each shared task has one **driver** who is accountable for getting it done; everybody contributes.

> Same format as the personal task files - `scripts/progress.py` parses it.

## Handoff
- **Last updated:** 2026-11-19 (setup, tasks reassigned by role)
- **Current task:** S-01
- **Branch:** -
- **Where I left off:** Contracts v0.1 drafted in `docs/CONTRACTS.md`.
- **Next step:** 30-min call: walk through CONTRACTS, agree changes, Uday tags v1.
- **Blockers:** none

---

### S-01: Freeze contracts v1
- **Status:** in-progress
- **Sprint:** S0 (19-20 Nov) | **Est:** 0.5d | **Depends:** -
- **Driver:** Uday
- **Branch:** `uday/S-01-contracts`
- **Model hint:** opus / high
- **Deliverables:** `docs/CONTRACTS.md` v1 agreed by all three; changelog entry.
- **Acceptance:**
  - [ ] Roop approved sections 4 (UI-facing endpoints) and 2 (roles shown in the UI)
  - [ ] Nikhil approved sections 3, 5, 6, 7
  - [ ] Uday approved sections 1, 2, 4, 8
- **Done in:** -
- **Notes:** Decide on the call: PO `expected_date` (header, used by section 5 PATCH and LLD) vs line `due_date` (seed snapshot) - section 6 evidence example uses `expected_date`. Also ratify Nikhil's schema tightenings listed in `ai/README.md` 'Proposed for S-01'.

### S-02: Sprint-end integration demos
- **Status:** todo
- **Sprint:** every sprint (23 Nov, 30 Nov, 7 Dec, 14 Dec, 20 Dec, 26 Dec) | **Est:** 1h each | **Depends:** -
- **Driver:** rotating - Uday (m1, m4), Nikhil (m2, m5), Roop (m3, m6)
- **Branch:** -
- **Model hint:** haiku / low (`/status all` to prepare)
- **Deliverables:** that sprint's driver merges `collaboration` -> `main` via PR, tags `m1`..`m6`, runs a 15-min demo of the milestone in `docs/PROJECT_PLAN.md`, appends notes to `progress/SESSION_LOG.md`.
- **Acceptance:**
  - [ ] m1 (S0) [ ] m2 (S1) [ ] m3 (S2) [ ] m4 (S3) [ ] m5 (S4) [ ] m6 (S5)
- **Done in:** -
- **Notes:** -

### S-03: End-to-end demo dry run
- **Status:** todo
- **Sprint:** S5 (24 Dec) | **Est:** 0.5d | **Depends:** U-10, R-05, R-06
- **Driver:** Roop
- **Branch:** -
- **Model hint:** -
- **Deliverables:** full 7-scene run on the hosted environment, issues filed as tasks.
- **Acceptance:**
  - [ ] Completed without manual DB edits
- **Done in:** -
- **Notes:** -

### S-04: Security review
- **Status:** in-progress
- **Sprint:** S5 (22-23 Dec) | **Est:** 0.5d | **Depends:** U-04, U-11
- **Driver:** Uday
- **Branch:** `uday/S-04-security-review`
- **Model hint:** opus / high (run `/security-review` on the branch diff)
- **Deliverables:** checklist from BRD 15.5 verified; no secrets in repo/logs; findings fixed or filed.
- **Acceptance:**
  - [ ] TC-10 passes, secrets scan clean, every BRD 15.5 bullet has evidence
- **Done in:** -
- **Notes:** 2026-12-28 (in-progress): security review (reviewer verdict CHANGES REQUIRED). No secrets committed (tracked files, 40 Boomi exports, git history). Fixed on `uday/S-04-security-review` (b305a02, merged into `uday/U-10-execution`): S1 refuse published dev SECRET_KEY when DEBUG is off, ports bound to 127.0.0.1 (S3); S4 PO admin read-only; S6 TLS/HSTS/secure-cookie settings when DEBUG is off; S7 `security.cross_tenant_denied` audit on ERP routes; N5 render.yaml execution trigger. OPEN: B1 (blocker, Nikhil's `backend/apps/integrations/erp_store.py:348-354`: omitted change fields not compared with the approval; approval reusable with a second Idempotency-Key; sent to Nikhil); S2 mock-erp has no auth/approval gate (localhost, accepted for the demo); S5 real Django key is the default of Boomi process property SG_PP_Django (clear after demo, rotate keys, delete Boomi tokens sg-export / sg-export-2); BRD 15.5 bullets 5 and 7a not fully met (no TLS locally, accepted for the localhost demo); N-08 tenant checks not verifiable from the repo (`boomi/processes/correlation/` not committed). Acceptance boxes NOT ticked.

### S-05: Final submission package
- **Status:** todo
- **Sprint:** S6 (27-31 Dec) | **Est:** 1d | **Depends:** R-12, R-11, R-10
- **Driver:** Roop
- **Branch:** `roop/S-05-submission`
- **Model hint:** opus / high review, haiku / low checklist
- **Deliverables:** demo video, deck, Marketplace package, README polish, final `docs/TEST_REPORT.md` (Nikhil), submission form, tag `v1.0`.
- **Acceptance:**
  - [ ] Submitted before 31 Dec 2026
- **Done in:** -
- **Notes:** -

### S-06: CEO feedback: ERP-agnostic canonical layer + agent governance (backend/AI/contracts)
- **Status:** todo
- **Sprint:** S2-S4 (1-20 Dec) | **Est:** 3d (coordination, split across owners) | **Depends:** S-01
- **Driver:** Uday (CONTRACTS owner for S-01)
- **Branch:** `uday/S-06-ceo-feedback`
- **Model hint:** opus / high for the CONTRACTS changes (h) and the governance design (e); sonnet / medium for the implementation pieces once split
- **Deliverables:** coordination task. Items a to h below are for Nikhil and Uday to turn into their own N- and U- tasks in NIKHIL.md and UDAY.md. Requires all three to agree on CONTRACTS changes. Roop's R-13 to R-18 consume the h contracts.
  - a. Canonical JSON model for supplier, PO, shipment and inventory, plus an ERP adapter port (read and write-change), erp_type per tenant, mock adapter first, SAP stub. Owner Uday (apps/core, apps/integrations, apps/tenants, boomi/processes).
  - b. Fix `backend/apps/intelligence/whatif.py:78`, which calls the ERP directly; it must go through the adapter or Boomi. Nikhil, with Uday.
  - c. Agent registry entity with status active, paused or blocked. Nikhil; migration in apps/core by Uday.
  - d. Usage metering: token and cost fields on AgentRun, aggregated per tenant and agent. Nikhil and Uday.
  - e. Budget enforcement: exceeding a limit blocks the agent immediately, and it stays blocked until an admin approves; admin approve-and-resume endpoint. Nikhil logic, Uday endpoint.
  - f. Agent-call rate limiting and abuse protection. Uday.
  - g. Supplier Lifecycle agent logic and lifecycle data and states (onboarding, qualification, performance, offboarding). Nikhil. Includes the BRD scope update.
  - h. CONTRACTS.md additions: canonical entities, agents, usage and limits API for the portal (R-16, R-17, R-18 consume these). Needs a changelog line and sign-off from all three.
- **Acceptance:**
  - [ ] Item a: canonical model and ERP adapter port merged, mock adapter passing, SAP stub present
  - [ ] Item b: whatif.py no longer calls the ERP directly
  - [ ] Item c: agent registry with active, paused, blocked; migration in apps/core
  - [ ] Item d: token and cost fields on AgentRun, aggregated per tenant and agent
  - [ ] Item e: limit exceeded blocks the agent immediately; only an admin approve-and-resume unblocks it
  - [ ] Item f: rate limiting on agent calls, tested
  - [ ] Item g: lifecycle logic and states merged; BRD scope update merged (BRD line 37 currently says onboarding is out of scope)
  - [ ] Item h: CONTRACTS.md updated, agreed by all three, changelog line added
  - [ ] Nikhil and Uday each have N- and U- tasks created for their share of a to g
- **Done in:** -
- **Notes:** Split a to g into N- and U- tasks in their own files (Nikhil and Uday do this, Roop does not edit those files). Assumption: two-agent reading of the CEO lifecycle ask (Supplier Lifecycle Management and Supplier Safeguard). BRD `docs/BRD_HLD_LLD.md:37` says onboarding is out of scope, so the BRD must be updated before item g ships. Roop's R-16, R-17 and R-18 go live only after items a, d, e and h land; until then they run on MSW mocks.
