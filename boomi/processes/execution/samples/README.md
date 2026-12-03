# samples/ - U-10 SG_Execute_Approved_Action

Hand-written examples (the process is not built yet; values follow the mock ERP seed data and the real Django/ERP field names). Replace with captured runs after the first live test.

| File | Use |
|---|---|
| `request.reschedule.json` / `response.reschedule.success.json` | approve + reschedule, success, verified |
| `request.supplier_switch.json` | ALTERNATE_SUPPLIER, whole PO reassign |
| `request.split.json` | SPLIT_ORDER (400 of the line moved) |
| `request.invalid_no_approval.json` / `response.invalid_no_approval.json` | empty `approval_id`: fails the S2c verification (mismatch), error body `EXECUTION_NOT_VERIFIED`, no ERP call, nothing posted to Django |
| `django_verify.200.json` | Django verify answer (`GET /api/v1/internal/executions/{id}/`) for `request.reschedule.json`; import as `SG_JSON_Execute_Verify` |
| `response.spoofed_tenant.json` | request `tenant_id` differs from the verified one: `EXECUTION_NOT_VERIFIED`, no ERP call |
| `response.erp_in_flight.json` | ERP 409 IN_FLIGHT: `ERP_IN_FLIGHT` error body, nothing reported to Django |
| `response.invalid_tenant.json` | bad tenant: error body only, nothing sent anywhere |
| `response.erp_timeout.json`, `django_result.erp_timeout.json` | chaos `timeout`: FAILED / TRANSIENT; body sent to Django |
| `response.verification_mismatch.json`, `django_result.verification_mismatch.json` | PATCH 200 but re-read differs: FAILED / BUSINESS, `verified:false` |
| `erp_patch.reschedule.body.json` | body the process sends to the ERP |
| `erp_get_po.200.json` | ERP re-read used by the verify step (import as `SG_JSON_ERP_PO_Response`) |
| `erp_patch.409_in_flight.json`, `erp_patch.422_business_rule.json` | ERP error bodies mapped to TRANSIENT / BUSINESS |
