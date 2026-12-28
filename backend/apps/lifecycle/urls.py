from django.urls import path

from . import views

urlpatterns = [
    path("lifecycle/suppliers", views.SuppliersView.as_view(), name="lifecycle-suppliers"),
    path("lifecycle/documents", views.DocumentsView.as_view(), name="lifecycle-documents"),
    path(
        "lifecycle/scorecards/<str:supplier_id>",
        views.ScorecardView.as_view(),
        name="lifecycle-scorecard",
    ),
    path(
        "lifecycle/suppliers/<str:supplier_id>/agent-suggestion",
        views.AgentSuggestionView.as_view(),
        name="lifecycle-agent-suggestion",
    ),
    path(
        "lifecycle/suppliers/<str:supplier_id>/stage-requests",
        views.SupplierStageRequestView.as_view(),
        name="lifecycle-supplier-stage-request",
    ),
    path("lifecycle/offboardings", views.OffboardingsView.as_view(), name="lifecycle-offboardings"),
    path(
        "lifecycle/offboardings/<str:pk>/checklist",
        views.OffboardingChecklistView.as_view(),
        name="lifecycle-offboarding-checklist",
    ),
    path(
        "lifecycle/stage-requests",
        views.StageRequestsView.as_view(),
        name="lifecycle-stage-requests",
    ),
    path(
        "lifecycle/stage-requests/<str:pk>/approve",
        views.ApproveView.as_view(),
        name="lifecycle-stage-approve",
    ),
    path(
        "lifecycle/stage-requests/<str:pk>/reject",
        views.RejectView.as_view(),
        name="lifecycle-stage-reject",
    ),
]
