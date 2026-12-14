from django.urls import path

from . import governance_views as gv
from . import risk_score_views as rsv
from .views import AnalysisView, CaseWhatIfView, WhatIfView

urlpatterns = [
    path("agents", gv.AgentsView.as_view(), name="agents"),
    path("admin/ai-usage", gv.AiUsageView.as_view(), name="ai-usage"),
    path("admin/ai-limits", gv.AiLimitsView.as_view(), name="ai-limits"),
    path("admin/ai-capabilities", gv.AiCapabilitiesView.as_view(), name="ai-capabilities"),
    path(
        "admin/ai-capabilities/<str:key>/pause",
        gv.AiCapabilityPauseView.as_view(),
        name="ai-capability-pause",
    ),
    path(
        "admin/ai-capabilities/<str:key>/resume",
        gv.AiCapabilityResumeView.as_view(),
        name="ai-capability-resume",
    ),
    path("admin/billing", gv.BillingView.as_view(), name="ai-billing"),
    path(
        "suppliers/<str:supplier_id>/risk-score",
        rsv.SupplierRiskScoreView.as_view(),
        name="supplier-risk-score",
    ),
    path(
        "suppliers/<str:supplier_id>/risk-score/history",
        rsv.SupplierRiskScoreHistoryView.as_view(),
        name="supplier-risk-score-history",
    ),
    path("what-if", WhatIfView.as_view(), name="what-if"),
    path("risk-cases/<str:case_id>/what-if", CaseWhatIfView.as_view(), name="case-what-if"),
    path(
        "internal/risk-cases/<str:case_id>/analysis",
        AnalysisView.as_view(),
        name="internal-analysis",
    ),
]
