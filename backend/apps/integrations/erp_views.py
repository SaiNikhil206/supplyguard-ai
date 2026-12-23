"""ERP API under /api/v1/erp/ (N-20): the same paths, filters and answers as mock-erp.

Auth: the SYSTEM `X-Api-Key` of the `internal/*` routes. The API key belongs to one tenant, and
every call MUST also carry `X-Tenant-ID`, which has to be that tenant (there is no "all tenants"
read). Rows of another tenant are 404. docs/CONTRACTS.md section 5.
"""

from __future__ import annotations

import uuid

from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from . import erp_store as store
from .erp_store import ErpApiError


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


class SupplierView(_ErpView):
    @extend_schema(summary="ERP: one supplier of the tenant", responses={200: dict})
    def get(self, request, supplier_id):
        return Response(store.get_supplier(_tenant_id(request), supplier_id))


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
    permission_key = {"GET": "erp.read", "PATCH": "erp.write"}

    @extend_schema(
        summary="ERP: one purchase order of the tenant",
        operation_id="erp_purchase_order_get",
        responses={200: dict},
    )
    def get(self, request, po_id):
        return Response(store.get_po(_tenant_id(request), po_id))

    @extend_schema(
        summary="ERP: change a purchase order (reschedule, reassign or split); idempotent",
        operation_id="erp_purchase_order_change",
        request=PoChangeSerializer,
        responses={200: dict},
    )
    def patch(self, request, po_id):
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
            raise _validation("Idempotency-Key header is required for PATCH")
        if len(key) > 200:
            raise _validation("Idempotency-Key is too long")
        change = {k: v for k, v in serializer.validated_data.items() if v is not None}
        cid = getattr(request, "correlation_id", None) or str(uuid.uuid4())
        result = store.apply_change(
            request.tenant, po_id, change, key, correlation_id=str(cid), actor="SYSTEM"
        )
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
