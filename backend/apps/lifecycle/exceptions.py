"""Lifecycle errors: DRF APIExceptions, rendered by the contract handler (CONTRACTS s1).
`contract_details` becomes `error.details`."""

from rest_framework import status
from rest_framework.exceptions import APIException


class LifecycleError(APIException):
    def __init__(self, message, **details):
        super().__init__(detail=message)
        self.contract_details = details


class BusinessRule(LifecycleError):
    status_code = status.HTTP_422_UNPROCESSABLE_ENTITY
    default_code = "business_rule"


class Conflict(LifecycleError):
    status_code = status.HTTP_409_CONFLICT
    default_code = "conflict"
