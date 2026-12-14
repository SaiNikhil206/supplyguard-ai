from django.urls import path

from .views import ReconciliationRunView, ReconciliationView

urlpatterns = [
    path("executions/reconciliation", ReconciliationView.as_view(), name="reconciliation"),
    path(
        "executions/reconciliation/run",
        ReconciliationRunView.as_view(),
        name="reconciliation-run",
    ),
]
