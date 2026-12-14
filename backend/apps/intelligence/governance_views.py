"""N-16 endpoints: agent registry, AI usage, limits, capability state, billing estimate.

All tenant-scoped from the credential (never the request). Reads of the registry: any role;
everything under /admin/ai-*: ADMIN only (writes included).
"""

from drf_spectacular.utils import extend_schema
from rest_framework import generics
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from apps.accounts.permissions import RolePermission

from . import governance as gov

_LIST = {"type": "array", "items": {"type": "object"}}


class _Base(generics.GenericAPIView):
    permission_classes = [RolePermission]
    pagination_class = None
    serializer_class = None


@extend_schema(responses={200: _LIST}, summary="Agent registry with status")
class AgentsView(_Base):
    permission_key = "agents.read"

    def get(self, request):
        return Response(gov.agents_registry(request.tenant))


@extend_schema(responses={200: dict}, summary="AI usage per day and capability")
class AiUsageView(_Base):
    permission_key = "ai-governance.read"

    def get(self, request):
        try:
            d_from, d_to = gov.parse_range(request.query_params)
        except gov.RangeInvalid as exc:
            raise ValidationError(exc.details) from None
        return Response(gov.usage_report(request.tenant, d_from, d_to))


@extend_schema(responses={200: dict}, summary="Billing estimate from usage")
class BillingView(_Base):
    permission_key = "ai-governance.read"

    def get(self, request):
        return Response(gov.billing_estimate(request.tenant))


@extend_schema(request=dict, responses={200: dict}, summary="AI budget limits")
class AiLimitsView(_Base):
    permission_key = {"GET": "ai-governance.read", "PUT": "ai-limits.write"}

    def get(self, request):
        return Response(gov.limits_snapshot(request.tenant))

    def put(self, request):
        try:
            return Response(gov.save_limits(request.tenant, request.user, request.data))
        except gov.LimitsInvalid as exc:
            raise ValidationError(exc.details) from None


@extend_schema(responses={200: _LIST}, summary="AI capability states")
class AiCapabilitiesView(_Base):
    permission_key = "ai-governance.read"

    def get(self, request):
        return Response(gov.list_capabilities(request.tenant))


class _Conflict(ValidationError):
    status_code = 409
    default_code = "conflict"


class _CapabilityAction(_Base):
    permission_key = "ai-capabilities.write"
    perform = None

    def post(self, request, key):
        comment = request.data.get("comment", "") if isinstance(request.data, dict) else ""
        if not isinstance(comment, str) or len(comment) > 500:
            raise ValidationError({"comment": ["Must be text of at most 500 characters."]})
        try:
            return Response(self.perform(request.tenant, request.user, key, comment))
        except gov.UnknownCapability:
            raise NotFound("Unknown capability.") from None
        except gov.CapabilityConflict as exc:
            raise _Conflict(str(exc)) from None


@extend_schema(request=dict, responses={200: dict}, summary="Pause an AI capability")
class AiCapabilityPauseView(_CapabilityAction):
    perform = staticmethod(gov.pause)


@extend_schema(
    request=dict, responses={200: dict}, summary="Resume a capability / approve a blocked one"
)
class AiCapabilityResumeView(_CapabilityAction):
    perform = staticmethod(gov.resume)
