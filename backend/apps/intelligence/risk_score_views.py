"""Supplier risk score endpoints (N-18; API_CONTRACT_CHANGES B and C). Read-only, tenant-scoped."""

from datetime import UTC, datetime, time

from django.utils.dateparse import parse_date, parse_datetime
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from apps.accounts.permissions import RolePermission
from apps.core.models import Supplier
from apps.core.tenancy import TenantScopedMixin

from . import risk_score


class _HistoryPagination(PageNumberPagination):
    page_size_query_param = "page_size"
    max_page_size = 100


def _bound(raw: str | None, name: str, errors: dict) -> datetime | None:
    if not raw:
        return None
    try:
        dt = parse_datetime(raw)
        if dt is None:
            d = parse_date(raw)
            dt = datetime.combine(d, time.min) if d else None
    except ValueError:
        dt = None
    if dt is None:
        errors[name] = ["Enter a valid date."]
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


class _SupplierBase(TenantScopedMixin, generics.GenericAPIView):
    queryset = Supplier.objects.all()
    lookup_field = "erp_id"
    lookup_url_kwarg = "supplier_id"
    permission_classes = [RolePermission]
    permission_key = "suppliers.read"
    serializer_class = None

    def _prepare(self):
        supplier = self.get_object()  # 404 for unknown and other-tenant ids (the latter audited)
        tenant = self.get_request_tenant()
        return supplier, risk_score.load_inputs(tenant, supplier), risk_score.tenant_config(tenant)


class SupplierRiskScoreView(_SupplierBase):
    @extend_schema(
        summary="Supplier risk score with factors and evidence", responses=OpenApiTypes.OBJECT
    )
    def get(self, request, supplier_id):
        supplier, data, cfg = self._prepare()
        return Response(risk_score.current(supplier, data, cfg))


class SupplierRiskScoreHistoryView(_SupplierBase):
    pagination_class = _HistoryPagination

    @extend_schema(
        summary="Weekly risk-score history, newest first (from inclusive, to exclusive)",
        parameters=[
            OpenApiParameter("from", OpenApiTypes.STR),
            OpenApiParameter("to", OpenApiTypes.STR),
        ],
        responses=OpenApiTypes.OBJECT,
    )
    def get(self, request, supplier_id):
        supplier, data, cfg = self._prepare()
        errors: dict = {}
        lo = _bound(request.query_params.get("from"), "from", errors)
        hi = _bound(request.query_params.get("to"), "to", errors)
        if not errors and lo and hi and lo > hi:
            errors["from"] = ['"from" must not be after "to".']
        if errors:
            raise ValidationError(errors)
        rows = [
            r
            for r in risk_score.history(supplier, data, cfg)
            if (lo is None or datetime.fromisoformat(r["computed_at"].replace("Z", "+00:00")) >= lo)
            and (hi is None or datetime.fromisoformat(r["computed_at"].replace("Z", "+00:00")) < hi)
        ]
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(rows, request, view=self)
        return paginator.get_paginated_response(page)
