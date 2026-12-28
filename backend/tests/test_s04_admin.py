import pytest
from django.contrib import admin
from django.test import RequestFactory

from apps.core.models import PurchaseOrder, PurchaseOrderLine


@pytest.mark.parametrize("model", [PurchaseOrder, PurchaseOrderLine])
def test_po_admin_is_read_only(model):
    ma = admin.site._registry[model]
    req = RequestFactory().get("/")
    assert not ma.has_add_permission(req)
    assert not ma.has_change_permission(req)
    assert not ma.has_delete_permission(req)
