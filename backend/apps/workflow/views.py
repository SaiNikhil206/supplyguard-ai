from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.generics import GenericAPIView
from rest_framework.response import Response

from apps.accounts.ids import format_user_id
from apps.accounts.permissions import RolePermission
from apps.core.models import Execution, Recommendation
from apps.core.tenancy import TenantScopedMixin

from .exceptions import DecisionConflict
from .serializers import (
    DecisionRequestSerializer,
    DecisionResponseSerializer,
    ExecutionSerializer,
)
from .services import record_decision, retry_execution


class RecommendationDecisionView(TenantScopedMixin, GenericAPIView):
    """POST /recommendations/{id}/decision - the human approval gate.

    Only a PROCUREMENT_MANAGER user (JWT) may decide; a SYSTEM API key gets 403 (Q1).
    Only APPROVE releases the ERP-write step, and only after the approval is committed.
    """

    queryset = Recommendation.objects.all()
    lookup_field = "pk"
    permission_classes = [RolePermission]
    permission_key = "recommendations.decision"
    serializer_class = DecisionRequestSerializer

    @extend_schema(
        request=DecisionRequestSerializer,
        responses={201: DecisionResponseSerializer},
        summary="Approve, reject or request changes on a recommendation",
    )
    def post(self, request, pk):
        body = DecisionRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        recommendation = self.get_object()  # tenant-scoped: 404 for missing and foreign ids
        result = record_decision(
            recommendation,
            body.validated_data["decision"],
            body.validated_data["comments"],
            user=request.user,
        )
        approval, case = result.approval, result.case
        payload = {
            "approval_id": approval.pk,
            "recommendation_id": result.recommendation.pk,
            "decision": approval.decision,
            "recommendation_status": result.recommendation.status,
            "risk_case_id": case.pk,
            "case_status": case.status,
            "analysis_round": case.analysis_round,
            "execution_id": result.execution.pk if result.execution else None,
            "decided_by": format_user_id(approval.decided_by_id),
            "decided_at": approval.decided_at,
            "correlation_id": str(case.correlation_id),
        }
        return Response(
            DecisionResponseSerializer(payload).data, status=status.HTTP_201_CREATED
        )


class ExecutionRetryView(TenantScopedMixin, GenericAPIView):
    """POST /executions/{id}/retry - PROCUREMENT_MANAGER only (N-15, was U-11).

    Only a FAILED execution with a retryable error class (and retries left) can be retried; the
    answer is 409 otherwise. The same Execution id is the ERP Idempotency-Key, so a retry never
    creates a second ERP change (TC-08). Foreign and unknown ids are the same 404.
    """

    queryset = Execution.objects.select_related("approval")
    lookup_field = "pk"
    permission_classes = [RolePermission]
    permission_key = "executions.retry"
    serializer_class = ExecutionSerializer

    @extend_schema(
        request=None,
        responses={200: ExecutionSerializer},
        summary="Retry a failed execution",
    )
    def post(self, request, pk):
        execution = self.get_object()  # tenant-scoped: 404 for missing and foreign ids
        if not execution.retryable:
            raise DecisionConflict(
                "EXECUTION_NOT_RETRYABLE",
                f"Execution {execution.pk} cannot be retried (status {execution.status}).",
                status=execution.status,
            )
        retry_execution(
            execution, actor=request.user, correlation_id=getattr(request, "correlation_id", None)
        )
        execution = self.get_queryset().get(pk=execution.pk)
        return Response(ExecutionSerializer(execution).data)
