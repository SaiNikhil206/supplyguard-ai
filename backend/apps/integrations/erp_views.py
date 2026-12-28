"""ERP API under /api/v1/erp/ (N-20): the same paths, filters and answers as mock-erp.

Auth: the SYSTEM `X-Api-Key` of the `internal/*` routes. The API key belongs to one tenant, and
every call MUST also carry `X-Tenant-ID`, which has to be that tenant (there is no "all tenants"
read). Rows of another tenant are 404. docs/CONTRACTS.md section 5.
"""

from __future__ import annotations

import logging
import time
import uuid

from django.conf import settings
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.authentication import ApiKeyAuthentication
from apps.core.models import PurchaseOrder, Supplier

from . import erp_store as store
from .erp_store import ErpApiError

logger = logging.getLogger(__name__)
CROSS_TENANT_ACTION = "security.cross_tenant_denied"  # same action name as apps.core.tenancy


def _audit_cross_tenant(request, target: tuple[str, str]) -> None:
    """Audit a denied cross-tenant attempt; never log secrets or the request body."""
    try:
        from apps.audit import record

        record(
            "SYSTEM",
            CROSS_TENANT_ACTION,
            (target[0], str(target[1])[:100]),
            tenant=getattr(request, "tenant", None),
            data={"path": request.path, "method": request.method},
        )
    except Exception:  # an audit failure must never change the answer
        logger.exception("audit write failed for %s", CROSS_TENANT_ACTION)


def _audit_if_foreign(request, model, erp_id: str) -> None:
    """Called after a 404: audit only when the id exists in ANOTHER tenant."""
    tenant = getattr(request, "tenant", None)
    try:
        foreign = model._base_manager.filter(erp_id=erp_id).exclude(tenant=tenant).exists()
    except Exception:
        return
    if foreign:
        _audit_cross_tenant(request, (model.__name__, erp_id))


def _validation(message: str, errors=None) -> ErpApiError:
    return ErpApiError("VALIDATION_ERROR", message, {"errors": errors} if errors else {})


def _tenant_id(request) -> str:
    """X-Tenant-ID is required and must be the API key's tenant."""
    value = request.headers.get("X-Tenant-ID")
    if value is None or not value.strip():
        raise _validation("X-Tenant-ID header is required")
    if not store.TENANT_ID_RE.match(value):
        raise _validation("X-Tenant-ID is malformed", [{"loc": ["header", "x-tenant-id"]}])
    tenant = getattr(request, "tenant", None)
    if tenant is None or value != tenant.pk:
        _audit_cross_tenant(request, ("Tenant", value))
        raise PermissionDenied("X-Tenant-ID does not match the tenant of this API key.")
    return value


def _query(request, name, pattern=None, choices=None):
    value = request.query_params.get(name)
    if value is None:
        return None
    if (pattern and not pattern.match(value)) or (choices and value not in choices):
        raise _validation(f"invalid query parameter {name}", [{"loc": ["query", name]}])
    return value


def _bool_query(request, name):
    value = request.query_params.get(name)
    if value is None:
        return None
    lowered = value.lower()
    if lowered in {"1", "true", "t", "yes", "y", "on"}:
        return True
    if lowered in {"0", "false", "f", "no", "n", "off"}:
        return False
    raise _validation(f"invalid query parameter {name}", [{"loc": ["query", name]}])


class _ErpView(APIView):
    permission_key = "erp.read"
    log_request = True  # only matters while ERP_TEST_ENDPOINTS is on

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        # Request log for TC-06 / TC-07 (GET /erp/_requests): only with the test controls on,
        # only for a call authenticated by an API key; headers and keys are never stored.
        if (
            settings.ERP_TEST_ENDPOINTS
            and self.log_request
            and isinstance(getattr(request, "successful_authenticator", None), ApiKeyAuthentication)
        ):
            extra = getattr(self, "log_extra", {})
            store.log_request(
                request._request.tenant,
                method=request.method,
                path=request.path[len("/api/v1") :],
                query=dict(request.query_params),
                correlation_id=str(getattr(request, "correlation_id", "") or ""),
                idempotency_key=(request.headers.get("Idempotency-Key") or "")[:200],
                status=response.status_code,
                **extra,
            )
        return response


class SupplierView(_ErpView):
    @extend_schema(summary="ERP: one supplier of the tenant", responses={200: dict})
    def get(self, request, supplier_id):
        try:
            return Response(store.get_supplier(_tenant_id(request), supplier_id))
        except ErpApiError as exc:
            if exc.code == "NOT_FOUND":
                _audit_if_foreign(request._request, Supplier, supplier_id)
            raise


class PurchaseOrderListView(_ErpView):
    @extend_schema(
        summary="ERP: purchase orders of the tenant",
        operation_id="erp_purchase_orders_list",
        responses={200: dict},
    )
    def get(self, request):
        tenant_id = _tenant_id(request)
        return Response(
            store.page(
                store.list_pos(
                    tenant_id,
                    _query(request, "supplier_id", store.SUPPLIER_ID_RE),
                    _query(request, "status", choices=store.PO_STATUSES),
                )
            )
        )


class PoChangeSerializer(serializers.Serializer):
    expected_date = serializers.DateField(required=False, allow_null=True)
    supplier_id = serializers.RegexField(
        store.SUPPLIER_ID_RE.pattern, required=False, allow_null=True
    )
    qty = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    item_id = serializers.CharField(max_length=40, required=False, allow_null=True)
    approval_id = serializers.CharField(max_length=40, required=False, allow_null=True)
    reason = serializers.CharField(max_length=1000, required=False, allow_null=True)


class PurchaseOrderView(_ErpView):
    # POST is the same change as PATCH, for clients without PATCH (Boomi HTTP Client).
    permission_key = {"GET": "erp.read", "PATCH": "erp.write", "POST": "erp.write"}

    @extend_schema(
        summary="ERP: one purchase order of the tenant",
        operation_id="erp_purchase_order_get",
        responses={200: dict},
    )
    def get(self, request, po_id):
        try:
            return Response(store.get_po(_tenant_id(request), po_id))
        except ErpApiError as exc:
            if exc.code == "NOT_FOUND":
                _audit_if_foreign(request._request, PurchaseOrder, po_id)
            raise

    @extend_schema(
        summary="ERP: change a purchase order (reschedule, reassign or split); idempotent",
        operation_id="erp_purchase_order_change",
        request=PoChangeSerializer,
        responses={200: dict},
    )
    def patch(self, request, po_id):
        return self._change(request, po_id)

    @extend_schema(
        summary="ERP: same as PATCH, for clients that cannot send PATCH; idempotent",
        request=PoChangeSerializer,
        responses={200: dict},
        operation_id="erp_purchase_order_change_post",
    )
    def post(self, request, po_id):
        return self._change(request, po_id)

    def _change(self, request, po_id):
        _tenant_id(request)
        data = request.data
        if not isinstance(data, dict):
            raise _validation("request body must be a JSON object")
        unknown = sorted(set(data) - set(PoChangeSerializer().fields))
        if unknown:
            raise _validation(
                "request validation failed",
                [{"loc": ["body", k], "msg": "Extra inputs are not permitted"} for k in unknown],
            )
        serializer = PoChangeSerializer(data=data)
        if not serializer.is_valid():
            raise _validation(
                "request validation failed",
                [
                    {"loc": ["body", k], "msg": " ".join(map(str, v))}
                    for k, v in serializer.errors.items()
                ],
            )
        key = request.headers.get("Idempotency-Key")
        if not key or not key.strip():
            raise _validation("Idempotency-Key header is required for PATCH or POST")
        if len(key) > 200:
            raise _validation("Idempotency-Key is too long")
        change = {k: v for k, v in serializer.validated_data.items() if v is not None}
        cid = getattr(request, "correlation_id", None) or str(uuid.uuid4())
        self.log_extra = {
            "po_id": po_id,
            "body": {
                k: (v.isoformat() if hasattr(v, "isoformat") else v) for k, v in change.items()
            },
        }
        if settings.ERP_TEST_ENDPOINTS:
            mode, delay = store.get_chaos(request.tenant)
            if mode == "500":  # nothing happens, the key stays free
                return Response(
                    {
                        "error": {
                            "code": "INTERNAL_ERROR",
                            "message": "chaos mode 500: simulated ERP failure",
                            "details": {},
                            "correlation_id": str(cid),
                        }
                    },
                    status=500,
                )
            if mode == "timeout":  # hang, THEN apply: the caller times out, the write still lands
                time.sleep(delay if delay is not None else store.CHAOS_DEFAULT_DELAY)
        try:
            result = store.apply_change(
                request.tenant, po_id, change, key, correlation_id=str(cid), actor="SYSTEM"
            )
        except ErpApiError as exc:
            if exc.code == "NOT_FOUND":
                _audit_if_foreign(request._request, PurchaseOrder, po_id)
            raise
        self.log_extra["write_applied"] = result.status == 200 and not result.replayed
        self.log_extra["replayed"] = result.replayed
        headers = {"Idempotent-Replayed": "true"} if result.replayed else None
        return Response(result.body, status=result.status, headers=headers)


class InventoryView(_ErpView):
    @extend_schema(summary="ERP: inventory of the tenant", responses={200: dict})
    def get(self, request):
        tenant_id = _tenant_id(request)
        return Response(
            store.page(
                store.list_inventory(
                    tenant_id, _query(request, "item_id"), _query(request, "location_id")
                )
            )
        )


class AlternateSupplierView(_ErpView):
    @extend_schema(summary="ERP: alternate suppliers of the tenant", responses={200: dict})
    def get(self, request):
        tenant_id = _tenant_id(request)
        return Response(
            store.page(
                store.list_alternates(
                    tenant_id, _query(request, "item_id"), _bool_query(request, "qualified")
                )
            )
        )


class ShipmentView(_ErpView):
    @extend_schema(summary="ERP: shipments of the tenant", responses={200: dict})
    def get(self, request):
        tenant_id = _tenant_id(request)
        return Response(
            store.page(
                store.list_shipments(
                    tenant_id,
                    _query(request, "po_id", store.PO_ID_RE),
                    _query(request, "status"),
                )
            )
        )


# ---------------------------------------------------------------------------- test controls
# 404 unless settings.ERP_TEST_ENDPOINTS; SYSTEM key only; always the key's own tenant.


class _TestControlView(_ErpView):
    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)  # auth + role first: 401 / 403 stay honest
        if not settings.ERP_TEST_ENDPOINTS:
            raise NotFound("ERP test controls are disabled (ERP_TEST_ENDPOINTS=false).")
        _tenant_id(request)


class ErpRequestsView(_TestControlView):
    permission_key = "erp.test.read"
    log_request = False

    @extend_schema(summary="ERP test: request log of the tenant", responses={200: dict})
    def get(self, request):
        rows = store.list_requests(
            request.tenant.pk,
            request.query_params.get("method"),
            request.query_params.get("po_id"),
            request.query_params.get("path_contains"),
        )
        return Response(store.page(rows))


class ErpResetView(_TestControlView):
    permission_key = "erp.test.write"

    @extend_schema(
        summary="ERP test: reset the tenant's ERP data to the seed",
        request=None,
        responses={200: dict},
    )
    def post(self, request):
        counts = store.reset_tenant(request.tenant)
        self.log_request = False  # the reset just emptied the log
        return Response({"status": "reset", "counts": counts})


class ChaosSerializer(serializers.Serializer):
    mode = serializers.ChoiceField(choices=["timeout", "500", "off"])
    delay_seconds = serializers.FloatField(
        min_value=0, max_value=300, required=False, allow_null=True
    )


class ErpChaosView(_TestControlView):
    permission_key = "erp.test.write"

    @extend_schema(
        summary="ERP test: make the tenant's PO writes hang (timeout) or fail (500)",
        request=ChaosSerializer,
        responses={200: dict},
    )
    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        unknown = sorted(set(data) - {"mode", "delay_seconds"})
        serializer = ChaosSerializer(data=data)
        if unknown or not serializer.is_valid():
            raise _validation("request validation failed", [{"loc": ["body"]}])
        mode = serializer.validated_data["mode"]
        delay = serializer.validated_data.get("delay_seconds")
        store.set_chaos(request.tenant, mode, delay)
        shown = (
            delay
            if delay is not None
            else (store.CHAOS_DEFAULT_DELAY if mode == "timeout" else None)
        )
        return Response({"mode": mode, "delay_seconds": shown})
