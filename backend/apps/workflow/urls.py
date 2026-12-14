from django.urls import path

from .views import ExecutionRetryView, RecommendationDecisionView

urlpatterns = [
    path(
        "recommendations/<str:pk>/decision",
        RecommendationDecisionView.as_view(),
        name="recommendation-decision",
    ),
    path("executions/<str:pk>/retry", ExecutionRetryView.as_view(), name="execution-retry"),
]
