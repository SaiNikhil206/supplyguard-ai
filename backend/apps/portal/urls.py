from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import (
    DashboardSummaryView,
    ImpactChainView,
    RiskCaseViewSet,
    SupplierViewSet,
    WorkItemsView,
)

router = SimpleRouter(trailing_slash=False)
router.register("suppliers", SupplierViewSet, basename="portal-supplier")
router.register("risk-cases", RiskCaseViewSet, basename="portal-risk-case")

urlpatterns = [
    path("dashboard/summary", DashboardSummaryView.as_view(), name="portal-dashboard-summary"),
    path(
        "risk-cases/<str:pk>/impact-chain",
        ImpactChainView.as_view(),
        name="portal-risk-case-impact-chain",
    ),
    path("me/work-items", WorkItemsView.as_view(), name="portal-me-work-items"),
    *router.urls,
]
