"""Supplier lifecycle APIs (docs/proposals/2026-12-enhancement/API_CONTRACT_CHANGES.md s13 + J).
Shapes follow frontend/src/features/lifecycle/types.ts. Supplier ids are the ERP ids (SUP-1007)."""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import RolePermission
from apps.audit import record
from apps.core.models import Supplier
from apps.core.tenancy import TenantScopedMixin

from . import agent, services
from .models import Offboarding, Stage, StageRequest, SupplierDocument
from .scorecard import build_scorecard, load_inputs
from .serializers import (
    ChecklistPatchSerializer,
    DocumentSerializer,
    OffboardingCreateSerializer,
    OffboardingSerializer,
    StageDecisionSerializer,
    StageRequestCreateSerializer,
    StageRequestSerializer,
)

TAG = ["lifecycle"]
NO_SCORE_STAGES = (Stage.PROSPECT, Stage.ONBOARDING)


class LifecyclePagination(PageNumberPagination):
    page_size_query_param = "page_size"
    max_page_size = 100


class _Base(TenantScopedMixin, APIView):
    permission_classes = [RolePermission]

    def supplier_or_404(self, erp_id: str) -> Supplier:
        supplier = Supplier.objects.filter(tenant=self.get_request_tenant(), erp_id=erp_id).first()
        if supplier is None:
            raise NotFound()
        return supplier


class SuppliersView(_Base):
    permission_key = "lifecycle.read"

    @extend_schema(
        tags=TAG,
        summary="Suppliers with their lifecycle stage and latest score",
        responses=OpenApiTypes.OBJECT,
    )
    def get(self, request):
        tenant = self.get_request_tenant()
        on = services.today()
        suppliers = list(
            Supplier.objects.filter(tenant=tenant).select_related("lifecycle").order_by("erp_id")
        )
        inputs = load_inputs(tenant)
        out = []
        for s in suppliers:
            row = getattr(s, "lifecycle", None)
            stage = row.stage if row else Stage.ACTIVE.value
            entered = row.stage_entered_at if row else s.created_at
            score = None
            if stage not in NO_SCORE_STAGES:
                score = build_scorecard(s, inputs, on)["overall_score"]
            out.append(
                {
                    "id": s.erp_id,
                    "name": s.name,
                    "category": s.category,
                    "country": s.country,
                    "stage": stage,
                    "days_in_stage": max(0, (on - entered.date()).days),
                    "owner": row.owner if row else "",
                    "score": score,
                }
            )
        return Response({"results": out})


class DocumentsView(_Base):
    permission_key = "lifecycle.read"

    @extend_schema(
        tags=TAG,
        summary="Supplier documents with computed validity status",
        responses=OpenApiTypes.OBJECT,
    )
    def get(self, request):
        qs = SupplierDocument.objects.filter(tenant=self.get_request_tenant()).select_related(
            "supplier"
        )
        data = DocumentSerializer(qs, many=True, context={"today": services.today()}).data
        return Response({"results": data})


class ScorecardView(_Base):
    permission_key = "lifecycle.read"

    @extend_schema(
        tags=TAG,
        summary="Scorecard derived from POs, shipments and risk cases",
        responses=OpenApiTypes.OBJECT,
    )
    def get(self, request, supplier_id):
        supplier = self.supplier_or_404(supplier_id)
        inputs = load_inputs(supplier.tenant, [supplier.pk])
        return Response(build_scorecard(supplier, inputs, services.today()))


class AgentSuggestionView(_Base):
    permission_key = "lifecycle.read"

    @extend_schema(
        tags=TAG,
        summary="Supplier Lifecycle agent: next-stage suggestion and gaps",
        responses=OpenApiTypes.OBJECT,
    )
    def get(self, request, supplier_id):
        supplier = self.supplier_or_404(supplier_id)
        result = agent.suggest(supplier.tenant, supplier)
        record(
            request.user,
            "lifecycle.agent.suggested",
            supplier,
            data={
                "action": result["action"],
                "suggested_stage": result["suggested_stage"],
                "gaps": len(result["gaps"]),
                "backend": result["backend"],
            },
        )
        return Response(result)


class OffboardingsView(_Base):
    permission_key = {"GET": "lifecycle.read", "POST": "lifecycle.write"}

    @extend_schema(tags=TAG, summary="List offboardings", responses=OpenApiTypes.OBJECT)
    def get(self, request):
        qs = (
            Offboarding.objects.filter(tenant=self.get_request_tenant())
            .select_related("supplier")
            .prefetch_related("items")
        )
        return Response({"results": OffboardingSerializer(qs, many=True).data})

    @extend_schema(
        tags=TAG, request=OffboardingCreateSerializer, responses={201: OffboardingSerializer}
    )
    def post(self, request):
        body = OffboardingCreateSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        supplier = Supplier.objects.filter(
            tenant=self.get_request_tenant(), erp_id=body.validated_data["supplier_id"]
        ).first()
        if supplier is None:
            raise ValidationError({"supplier_id": ["Unknown supplier."]})
        ob = services.start_offboarding(
            request.user,
            supplier,
            body.validated_data["reason"],
            body.validated_data["target_date"],
        )
        return Response(OffboardingSerializer(ob).data, status=status.HTTP_201_CREATED)


class OffboardingChecklistView(_Base):
    permission_key = "lifecycle.checklist"

    @extend_schema(tags=TAG, request=ChecklistPatchSerializer, responses=OffboardingSerializer)
    def patch(self, request, pk):
        body = ChecklistPatchSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        self.get_request_tenant()
        ob = services.set_checklist_item(
            request.user, pk, body.validated_data["key"], body.validated_data["done"]
        )
        ob = Offboarding.objects.select_related("supplier").prefetch_related("items").get(pk=ob.pk)
        return Response(OffboardingSerializer(ob).data)


class StageRequestsView(_Base):
    permission_key = "lifecycle.read"
    pagination_class = LifecyclePagination

    @extend_schema(
        tags=TAG,
        parameters=[OpenApiParameter("status", str)],
        responses=StageRequestSerializer(many=True),
        summary="List stage requests (paginated)",
    )
    def get(self, request):
        qs = StageRequest.objects.filter(tenant=self.get_request_tenant()).select_related(
            "supplier", "requested_by"
        )
        wanted = request.query_params.get("status")
        if wanted:
            if wanted not in StageRequest.Status.values:
                raise ValidationError(
                    {"status": [f"Must be one of: {', '.join(StageRequest.Status.values)}."]}
                )
            qs = qs.filter(status=wanted)
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(qs, request, view=self)
        return paginator.get_paginated_response(StageRequestSerializer(page, many=True).data)


class SupplierStageRequestView(_Base):
    permission_key = "lifecycle.write"

    @extend_schema(
        tags=TAG, request=StageRequestCreateSerializer, responses={201: StageRequestSerializer}
    )
    def post(self, request, supplier_id):
        body = StageRequestCreateSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        supplier = self.supplier_or_404(supplier_id)
        sr = services.create_stage_request(
            request.user, supplier, body.validated_data["to_stage"], body.validated_data["reason"]
        )
        return Response(StageRequestSerializer(sr).data, status=status.HTTP_201_CREATED)


class StageRequestDecisionView(_Base):
    permission_key = "lifecycle.write"
    decision = None

    @extend_schema(tags=TAG, request=StageDecisionSerializer, responses=StageRequestSerializer)
    def post(self, request, pk):
        body = StageDecisionSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        comment = body.validated_data["comment"].strip()
        if self.decision == "reject" and not comment:
            raise ValidationError({"comment": ["A comment is required to reject."]})
        self.get_request_tenant()
        sr = services.decide_stage_request(request.user, pk, self.decision, comment)
        sr = StageRequest.objects.select_related("supplier", "requested_by").get(pk=sr.pk)
        return Response(StageRequestSerializer(sr).data)


class ApproveView(StageRequestDecisionView):
    decision = "approve"


class RejectView(StageRequestDecisionView):
    decision = "reject"
