# SupplyGuard AI - Boomi Marketplace submission checklist

Status: PROPOSED - review only, not approved
Baseline: origin/collaboration @ 325a7f3ca311e5073ba04010eba6defd7822b10f
Date: 2026-12-03
Supersedes / revises: `boomi/marketplace/README.md`, `boomi/marketplace/COMPONENTS.md` and `boomi/marketplace/DRY_RUN_CHECKLIST.md` (adds owners, due dates, evidence paths and the new scope; those files stay the source for content).

Status values: done / todo / blocked. Due dates follow the capacity plan (`02_capacity.md`: dry run S-03 24 Dec, submission package S-05 27-31 Dec). Evidence paths are relative to the repo root; "to be created" means the path does not exist at the baseline.

## 1. Partner-program gate

| Question | Answer |
|---|---|
| Is publishing open to anyone? | No. `docs/PRODUCT_STRATEGY.md`: publishing needs approved Technology Partner status. Our deliverable is a tested, packaged submission candidate: package ready about 29 Dec, submit by 31 Dec. |
| Enrolment steps, eligibility, review time | UNKNOWN. Behind the partner portal; public overview page returned navigation text only. |
| Free vs paid listing, revenue share | UNKNOWN. Treat any revenue-share % as unknown. |
| Action | Ask the Boomi partner team: technology partner enrolment, listing review criteria and duration, paid vs free listings, revenue share, required package format and support terms. Owner Roop, due 5 Dec. Status: todo. |

## 2. What changed since the R-12 drafts

| Change | Effect on the package |
|---|---|
| Governance, AI usage and budget stop (CONTRACTS 11-16, pending R-22) | Add to LISTING features and security notes |
| ERP execution and retry (U-10, U-11) | New components 7 and 8 in COMPONENTS; screenshots of retry |
| Canonical ERP layer with mock adapter, SAP stub (U-14) | Listing must say "mock ERP; real ERP by replacing connector settings", no SAP claim |
| Impact chain, risk score, outcome tracking (R-23, N-17, N-18; proposed) | Listing claims only if built; otherwise leave out |
| Calm palette and a11y (R-20, pending merge) | Screenshots must be retaken after merge |
| Hosted frontend (R-19), hosted backend (U-12 not started) | Install guide needs hosted option or tunnel note |
| Component names in COMPONENTS and INSTALL_GUIDE are placeholders | Replace with real names after exports |

## 3. Package contents

Overall at baseline: `boomi/marketplace/COMPONENTS.md` rows 1-15 are all TODO; `screenshots/` and `exports/` do not exist.

| # | Item | Owner | Status | Evidence path | Due |
|---|---|---|---|---|---|
| **Processes** | | | | | |
| 1 | ERP read processes (supplier, open POs, inventory, alternates) | Uday | todo (U-07 in review) | `boomi/marketplace/exports/uday/` (to be created) | 22 Dec |
| 2 | Disruption subscriber + Event Streams topics | Uday | todo (U-08 in review, failure path not run) | `exports/uday/` (to be created) | 22 Dec |
| 3 | API Management API (OpenAPI in `boomi/api/`) | Uday | todo (U-09 in review) | `boomi/api/`; `exports/uday/` | 22 Dec |
| 4 | Approved-action execution (ERP PATCH, idempotency) | Uday | todo (U-10 Boomi build pending) | `exports/uday/` | 14 Dec |
| 5 | Error handling, retry, dead-letter | Uday | todo (U-11) | `exports/uday/` | 17 Dec |
| 6 | Correlation + impact orchestration | Nikhil | todo; fallback is Django orchestrator (N-09) | `exports/nikhil/` | 22 Dec or mark "not packaged" |
| 7 | Agent invocation wiring + offline fallback | Nikhil | todo | `exports/nikhil/` | 22 Dec |
| 8 | Approval workflow Flow app | Roop | blocked: Flow access unknown; UI approval is documented fallback | `boomi/flow/` (spec) | 22 Dec |
| **Profiles and agents** | | | | | |
| 9 | Canonical JSON profiles (event, ERP snapshot) | Uday | todo | `exports/uday/` | 22 Dec |
| 10 | Supplier Risk Analyst + Recovery Planning agents | Nikhil | todo (instructions in `boomi/agents/`) | `exports/nikhil/` | 22 Dec |
| **Connection templates** | | | | | |
| 11 | Mock ERP connection + operations | Uday | todo | `exports/uday/` | 22 Dec |
| 12 | Environment extensions template | Roop | todo (draft written; keys must match real extensions) | `boomi/marketplace/config/environment-extensions.example.json` | 23 Dec |
| 13 | SaaS env template | Roop | todo (draft) | `boomi/marketplace/config/saas.env.example` | 23 Dec |
| **Install guide** | | | | | |
| 14 | Install guide, placeholders replaced | Roop | todo (draft, PLACEHOLDERs) | `boomi/marketplace/INSTALL_GUIDE.md` | 24 Dec |
| 15 | Architecture + data flow | Roop | todo (draft) | `boomi/marketplace/ARCHITECTURE.md` | 24 Dec |
| 16 | Dry run in a clean account, zip contents only | Nikhil or Uday | todo | `boomi/marketplace/DRY_RUN_CHECKLIST.md` | 24 Dec |
| **Sample data** | | | | | |
| 17 | Seed and scenarios (link, no copy) | Nikhil | done | `boomi/marketplace/sample-data/README.md`; `data/` | - |
| **Screenshots** | | | | | |
| 18 | Listing screenshots (dashboard, case, approval, ERP, audit), after R-20 merge | Roop | todo | `boomi/marketplace/screenshots/` (to be created) | 27 Dec |
| **Video** | | | | | |
| 19 | Demo video from DEMO_SCRIPT_V2 | Roop | todo | `docs/demo/VIDEO_SHOT_LIST.md` (shot list exists); video file not committed | 28 Dec |
| **Security notes** | | | | | |
| 20 | Security review (S-04) and notes: tenancy, roles, secrets, rate limits, AI validation | All | todo | `docs/SECURITY_REVIEW.md` (to be created) | 23 Dec |
| 21 | Secret scan: only `*.example` config in the zip | Roop | todo | `grep -rn PLACEHOLDER boomi/marketplace` plus a secrets scan | 29 Dec |
| **Support and legal** | | | | | |
| 22 | Support contact and process (LISTING says "as is") | Roop | todo | `boomi/marketplace/LISTING.md` | 29 Dec |
| 23 | Licence chosen and LICENSE file added (none exists today) | All (decision) | blocked: team decision | `LICENSE` (to be created) | 27 Dec |
| 24 | Package version and tested-on Boomi release | Roop | todo | `LISTING.md` | 29 Dec |
| **Listing** | | | | | |
| 25 | Listing text verified claim by claim against the final build | Roop | todo (draft exists) | `boomi/marketplace/LISTING.md` | 29 Dec |
| 26 | Build the zip from `boomi/marketplace/*` (do not commit it) | Roop | todo | `supplyguard-ai-accelerator.zip` (local only) | 30 Dec |
| 27 | Partner-team answer recorded in docs | Roop | todo | `docs/BOOMI_ENV.md` or `docs/PRODUCT_STRATEGY.md` | 5 Dec ask, record by 12 Dec |

## 4. Blockers to resolve first

| Blocker | Source | Owner |
|---|---|---|
| Boomi account may expire before 31 Dec 2026 | `docs/BOOMI_ENV.md` headline 4 | Uday |
| Per-member Boomi accounts vs one-account assumption | BOOMI_ENV section 9 | all |
| Flow availability unknown | BOOMI_ENV | Roop |
| Hosted backend cannot reach the atom without tunnel or cloud runtime | `02_capacity.md` | Uday |
| Licence not chosen | `LISTING.md` | all |
| Listing process unknown | section 1 | Roop |

Rule carried over from `boomi/marketplace/README.md`: no secrets in the folder, no duplicated `data/` files, no unverified claims in the listing.
