# Approved BRD review decisions (Roop, 2026-12-04) - apply all of them in V2

Source: Roop's "Baseline BRD - document revision instructions" (4 Dec 2026). These decisions apply to the BRD text only. Cross-team items still need Nikhil and/or Uday to confirm. Implementation is not approved.

| # | Decision | V2 effect |
|---|---|---|
| RD-01 | FR-08 automatic approval is deferred | FR-08 moves to the 2027 roadmap (Won't for Dec). Keep the ID. |
| RD-02 | FR-12 command bar is deferred | FR-12 moves to 2027 (Won't for Dec). Keep the ID. |
| RD-03 | FR-09 is mandatory in a minimal form: lifecycle qualification and activation | FR-09 becomes **Must (minimal)**. Prospect/Onboarding -> Qualified -> Active needs a recorded approval by an allowed role. The move is refused unless required documents are valid. An audit row is written. The expiry-task part of FR-09 is Should. Offboarding approval moves to 2027. Owner: N-16 (backend), R-15 UI follow-up (Roop). |
| RD-04 | FR-04 adds deterministic risk scoring, configurable weights and evidence coverage | The score is deterministic: the same inputs give the same score, with no LLM in the score. Tenant ADMIN configures factor weights (sum = 100, validated, audited). Each factor reports evidence coverage: the share of required inputs present, plus which inputs are missing. Coverage below a threshold shows "insufficient evidence" instead of a confident score. Formula version is stored with each score. |
| RD-05 | Validate ERP execution status against the implementation and acceptance evidence | V2 states what really exists, with evidence (file:line, test, TEST_LOG). Where execution is stubbed (`StubExecutionTrigger`) or Boomi processes are missing, the "Current state" must say so, not "Real". |
| RD-06 | Define idempotency, write-back verification and reconciliation | New requirement **FR-21 (Must)**, details below this table. |
| RD-07 | Define measurable decision outcome metrics | FR-07 gets explicit metrics, listed below this table. It stays a cut candidate at the 10 Dec freeze. If it is cut, the metric definitions stay in V2 for 2027. |
| RD-08 | Accessibility upgraded to WCAG 2.2 AA | NFR-05 becomes WCAG 2.2 AA. Include the new 2.2 criteria: focus not obscured (2.4.11), focus appearance guidance, dragging movements alternative (2.5.7), target size minimum 24x24 px (2.5.8), consistent help (3.2.6), redundant entry (3.3.7) and accessible authentication (3.3.8). Verification: axe plus a manual keyboard pass plus a checklist. |
| RD-09 | Add Supplier 360 as Should | New **FR-22 (Should)**: one supplier page with profile, risk score and factors, open POs and exposure, cases and disruption history, lifecycle stage and documents, scorecard, and audit trail. It reuses existing APIs. Owner: Roop. |
| RD-10 | Add visual regression testing as Should | New **NFR-09 (Should)**: visual regression baseline for the main screens, light and dark, 1440 px and 375 px. Use the existing toolchain: Playwright screenshot comparison or an equivalent dev dependency. No new UI library. Owner: Roop. |
| RD-11 | Keep production billing and automatic ERP writes out of December scope | FR-20 and FR-08 are explicitly out of scope. Billing shows a computed estimate only and `invoices: []`. Every ERP write needs an approval. |
| RD-12 | Protect the hosted demonstration environment | New **NFR-10 (Must)**, details below this table. |
| RD-13 | Confirm the 10 Dec scope freeze and the 31 Dec deadline | Both are stated as fixed. Gates: R-22 sign-off on 6 Dec, scope freeze on 10 Dec, feature stop on 20 Dec, demo URL live on 24 Dec, package ready about 29 Dec, submit by 31 Dec. |

## RD-06 detail: FR-21 idempotency, write-back verification and reconciliation (Must)

**Idempotency**
- Every ERP write carries an `Idempotency-Key` (the execution id).
- A repeat with the same key returns the first result and makes no second change. The mock ERP already requires the header (CONTRACTS section 5).
- Retries reuse the same key.

**Write-back verification**
- After the write, read the PO back through Boomi and compare it field by field against the approved change.
- If they match, mark the execution `VERIFIED`. If they differ, mark it `MISMATCH`, raise an alert and write an audit row.

**Reconciliation**
- A scheduled or on-demand job compares approved executions against the ERP state and lists any drift: missing, partial or changed-after-write.
- The report is visible to ADMIN and PROCUREMENT_MANAGER.
- The job makes no automatic correction. A fix needs a new approval.

**Acceptance**
- Duplicate submit makes no second change.
- An injected mismatch is detected.
- The reconciliation report lists the drift.

**Owner:** U-10/U-11 (Uday) for execution and verification. The reconciliation report UI is Roop's, under R-21 or a small new item.

## RD-07 detail: FR-07 decision outcome metrics

| Metric | Definition |
|---|---|
| Predicted vs actual delay | Absolute error in days per executed recommendation |
| Predicted vs actual cost | Percentage error |
| Recommendation acceptance rate | Approved ÷ decided |
| Time to decision | Case created → decision, median |
| Time to recovery | Case created → RECOVERED, median |
| Exposure protected | Sum of the exposure of cases that recovered before the PO due date |
| Execution success rate | Verified ÷ executed |
| Override rate | Changes requested or rejected ÷ decided |

- Each metric is computed per tenant, per 30 days, shown on the dashboard and exportable.
- If there is no data, show "not enough data (n < 5)".

## RD-12 detail: NFR-10 hosted demo protection (Must)

- **Access:**
  - Demo users are seeded; public sign-up is disabled.
  - Demo-only credentials are rotated before the event and never put in git.
  - The admin and Django admin URLs are not exposed, or sit behind a separate allow-list.
- **Abuse protection:** rate limits on auth, simulate and agent calls. AI budget caps are set low on the demo tenant.
- **Data isolation:** synthetic data only. No real supplier or customer data.
- **Reset:** a one-command reset to a known seed in under 2 minutes.
- **Hardening:**
  - Backups or redeploy-from-seed.
  - Health check and warm-up before the demo.
  - A read-only "kiosk" demo user for judges.
- **Secrets:** host environment variables only. Check the logs for leaks.
- **Monitoring:** uptime check during the judging window.

## Product benchmarking scope (from the same instructions)

Compare three versions:
1. Current GitHub implementation (baseline 325a7f3).
2. Revised December 2026 BRD V2.
3. Full 2027 enterprise vision.

Benchmark them against Aera, SAP Ariba, Interos, Palantir Foundry/AIP and Phenomenon Studio (UX).

Dimensions: functionality, architecture, UI/UX, accessibility, security, AI governance, integration capabilities, TAM/SAM/SOM, and commercial feasibility.
