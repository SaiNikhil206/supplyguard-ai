from django.urls import path

from . import erp_views
from .views import (
    ErpStatusView,
    EventIntakeView,
    ExecutionResultView,
    ExecutionVerifyView,
    IntegrationStatusView,
    RiskCaseCallbackView,
    SimulateDisruptionView,
)

urlpatterns = [
    # ERP inside Django (N-20): same paths as mock-erp below /erp.
    path("erp/suppliers/<str:supplier_id>", erp_views.SupplierView.as_view(), name="erp-supplier"),
    path("erp/purchase-orders", erp_views.PurchaseOrderListView.as_view(), name="erp-pos"),
    path("erp/purchase-orders/<str:po_id>", erp_views.PurchaseOrderView.as_view(), name="erp-po"),
    path("erp/inventory", erp_views.InventoryView.as_view(), name="erp-inventory"),
    path(
        "erp/alternate-suppliers",
        erp_views.AlternateSupplierView.as_view(),
        name="erp-alternate-suppliers",
    ),
    path("erp/_requests", erp_views.ErpRequestsView.as_view(), name="erp-test-requests"),
    path("erp/_reset", erp_views.ErpResetView.as_view(), name="erp-test-reset"),
    path("erp/_chaos", erp_views.ErpChaosView.as_view(), name="erp-test-chaos"),
    path("erp/shipments", erp_views.ShipmentView.as_view(), name="erp-shipments"),
    path("events/disruptions", EventIntakeView.as_view(), name="events-disruptions"),
    path("demo/simulate-disruption", SimulateDisruptionView.as_view(), name="demo-simulate"),
    path("integrations/erp-status", ErpStatusView.as_view(), name="integrations-erp-status"),
    path("integrations/status", IntegrationStatusView.as_view(), name="integrations-status"),
    path("internal/risk-cases", RiskCaseCallbackView.as_view(), name="internal-risk-cases"),
    path(
        "internal/executions/<str:execution_id>/result",
        ExecutionResultView.as_view(),
        name="internal-execution-result",
    ),
    path(
        "internal/executions/<str:execution_id>/",
        ExecutionVerifyView.as_view(),
        name="internal-execution-verify",
    ),
]
