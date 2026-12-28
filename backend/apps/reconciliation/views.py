"""Reconciliation endpoints (N-18; API_CONTRACT_CHANGES L, shapes follow the frontend mock)."""

from datetime import UTC, datetime, time

from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import RolePermission
from apps.core.tenancy import TenantScopedMixin

from . import services
from .models import DriftItem, ReconciliationRun


class _Pagination(PageNumberPagination):
    page_size_query_param = "page_size"
    max_page_size = 100


def _iso(dt):
    return dt.astimezone(UTC).isoformat().replace("+00:00", "Z") if dt else None


def run_body(run) -> dict:
    counts = {k: 0 for k in DriftItem.Kind.values}
    counts.update(run.drift_by_kind or {})
    return {
        "id": run.pk,
        "started_at": _iso(run.started_at),
        "finished_at": _iso(run.finished_at),
        "trigger": run.trigger,
        "checked_count": run.checked_count,
        "drift_count": run.drift_count,
        "drift_by_kind": counts,
        "status": run.status,
    }


def _empty_run() -> dict:
    """No run yet: a zeroed, completed placeholder so the report shape never changes."""
    now = _iso(timezone.now())
    return {
        "id": "",
        "started_at": now,
        "finished_at": now,
        "trigger": "SCHEDULED",
        "checked_count": 0,
        "drift_count": 0,
        "drift_by_kind": {k: 0 for k in DriftItem.Kind.values},
        "status": "COMPLETED",
    }


def item_body(item) -> dict:
    return {
        "execution_id": item.execution_id,
        "case_id": item.case_id,
        "po_id": item.po_id,
        "kind": item.kind,
        "expected": item.expected,
        "actual": item.actual,
        "detected_at": _iso(item.detected_at),
        "status": item.status,
    }


def _bound(raw, name, errors):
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
    return dt if timezone.is_aware(dt) else dt.replace(tzinfo=UTC)


class ReconciliationView(TenantScopedMixin, APIView):
    permission_classes = [RolePermission]
    permission_key = "executions.reconciliation.read"

    @extend_schema(
        summary="Reconciliation report: the latest run and the drift items",
        parameters=[
            OpenApiParameter("kind", OpenApiTypes.STR),
            OpenApiParameter("status", OpenApiTypes.STR),
            OpenApiParameter("from", OpenApiTypes.STR),
            OpenApiParameter("to", OpenApiTypes.STR),
        ],
        responses=OpenApiTypes.OBJECT,
    )
    def get(self, request):
        tenant = self.get_request_tenant()
        q = request.query_params
        errors: dict = {}
        kind, st = q.get("kind"), q.get("status")
        if kind and kind not in DriftItem.Kind.values:
            errors["kind"] = [f'"{kind}" is not a valid choice.']
        if st and st not in DriftItem.Status.values:
            errors["status"] = [f'"{st}" is not a valid choice.']
        lo = _bound(q.get("from"), "from", errors)
        hi = _bound(q.get("to"), "to", errors)
        if errors:
            raise ValidationError(errors)

        qs = DriftItem.objects.filter(tenant=tenant)
        if kind:
            qs = qs.filter(kind=kind)
        if st:
            qs = qs.filter(status=st)
        if lo:
            qs = qs.filter(detected_at__gte=lo)
        if hi:
            qs = qs.filter(detected_at__lt=hi)
        paginator = _Pagination()
        page = paginator.paginate_queryset(qs.order_by("-detected_at", "-execution_id"), request)
        latest = ReconciliationRun.objects.filter(tenant=tenant).first()
        response = paginator.get_paginated_response([item_body(i) for i in page])
        response.data = {"run": run_body(latest) if latest else _empty_run(), **response.data}
        return response


class ReconciliationRunView(TenantScopedMixin, APIView):
    permission_classes = [RolePermission]
    permission_key = "executions.reconciliation.run"

    @extend_schema(
        summary="Start an on-demand reconciliation run (one at a time; 409 while one is running)",
        request=None,
        responses={202: OpenApiTypes.OBJECT},
    )
    def post(self, request):
        run = services.run_reconciliation(
            self.get_request_tenant(), ReconciliationRun.Trigger.ON_DEMAND, request.user
        )
        return Response({"run": run_body(run)}, status=status.HTTP_202_ACCEPTED)
