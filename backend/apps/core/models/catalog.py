"""ERP-originated read model: suppliers, purchase orders, lines, inventory, shipments."""
from django.db import models

from .base import TenantOwned


class Supplier(TenantOwned):
    class Status(models.TextChoices):
        ACTIVE = "ACTIVE"
        ON_HOLD = "ON_HOLD"
        INACTIVE = "INACTIVE"

    class RiskLevel(models.TextChoices):
        LOW = "LOW"
        MEDIUM = "MEDIUM"
        HIGH = "HIGH"
        CRITICAL = "CRITICAL"

    erp_id = models.CharField(max_length=40)
    name = models.CharField(max_length=200)
    # Not unique: the seed has deliberate duplicates.
    tax_id = models.CharField(max_length=40, db_index=True, blank=True)
    category = models.CharField(max_length=100, blank=True)
    city = models.CharField(max_length=100, blank=True)
    country = models.CharField(max_length=2, blank=True)  # ISO-2
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE)
    risk_level = models.CharField(max_length=10, choices=RiskLevel.choices, default=RiskLevel.LOW)
    on_time_delivery_pct = models.DecimalField(max_digits=5, decimal_places=2)
    quality_score = models.DecimalField(max_digits=3, decimal_places=1)  # scale 0-5
    capacity_per_week = models.PositiveIntegerField(null=True, blank=True)  # null = unknown
    contact_email = models.CharField(max_length=254, blank=True)
    # ERP API field (GET /erp/suppliers/{id}): list of {date, event_type, delay_days}.
    disruption_history = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["erp_id"]
        constraints = [
            models.UniqueConstraint(fields=["tenant", "erp_id"], name="uniq_supplier_tenant_erp"),
        ]
        indexes = [models.Index(fields=["tenant", "status"], name="supplier_tenant_status_idx")]

    def __str__(self):
        return f"{self.erp_id} {self.name}"


class PurchaseOrder(TenantOwned):
    class Status(models.TextChoices):
        OPEN = "OPEN"
        RECEIVED = "RECEIVED"
        CANCELLED = "CANCELLED"

    tenant_parent = "supplier"

    erp_id = models.CharField(max_length=40)
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT, related_name="purchase_orders")
    order_date = models.DateField()
    expected_date = models.DateField()  # equals the latest line due_date
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3)
    # Set by the ERP API (PATCH /erp/purchase-orders/{id}); both are exposed in the ERP body.
    split_from_po_id = models.CharField(max_length=40, blank=True, default="")
    last_change = models.JSONField(null=True, blank=True)

    class Meta:
        ordering = ["erp_id"]
        constraints = [
            models.UniqueConstraint(fields=["tenant", "erp_id"], name="uniq_po_tenant_erp"),
        ]
        indexes = [
            models.Index(fields=["tenant", "status"], name="po_tenant_status_idx"),
            models.Index(fields=["tenant", "supplier"], name="po_tenant_supplier_idx"),
        ]

    def __str__(self):
        return self.erp_id


class PurchaseOrderLine(TenantOwned):
    tenant_parent = "po"

    po = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name="lines")
    line_no = models.PositiveIntegerField()
    item_id = models.CharField(max_length=40)
    item_name = models.CharField(max_length=200, blank=True)
    qty = models.PositiveIntegerField()
    due_date = models.DateField()
    unit_price = models.DecimalField(max_digits=14, decimal_places=4)

    class Meta:
        ordering = ["po", "line_no"]
        constraints = [
            models.UniqueConstraint(fields=["po", "line_no"], name="uniq_poline_po_lineno"),
        ]
        indexes = [models.Index(fields=["tenant", "item_id"], name="poline_tenant_item_idx")]


class Inventory(TenantOwned):
    item_id = models.CharField(max_length=40)
    item_name = models.CharField(max_length=200, blank=True)
    location_id = models.CharField(max_length=40)
    on_hand = models.IntegerField()
    reserved = models.IntegerField(default=0)
    safety_stock = models.IntegerField(default=0)
    daily_demand = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        ordering = ["item_id", "location_id"]
        verbose_name_plural = "inventory"
        constraints = [
            models.UniqueConstraint(
                fields=["tenant", "item_id", "location_id"], name="uniq_inventory_tenant_item_loc"
            ),
        ]


class Shipment(TenantOwned):
    class Status(models.TextChoices):
        IN_TRANSIT = "IN_TRANSIT"
        DELIVERED = "DELIVERED"
        CANCELLED = "CANCELLED"

    tenant_parent = "po"

    erp_id = models.CharField(max_length=40)
    po = models.ForeignKey(PurchaseOrder, on_delete=models.PROTECT, related_name="shipments")
    carrier = models.CharField(max_length=100, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.IN_TRANSIT)
    origin = models.CharField(max_length=200, blank=True)
    destination_location_id = models.CharField(max_length=40, blank=True)
    departed_at = models.DateTimeField(null=True, blank=True)
    eta = models.DateField()

    class Meta:
        ordering = ["erp_id"]
        constraints = [
            models.UniqueConstraint(fields=["tenant", "erp_id"], name="uniq_shipment_tenant_erp"),
        ]

    def __str__(self):
        return self.erp_id


class AlternateSupplier(TenantOwned):
    """A supplier that can supply an item, with its price and qualification (ERP alternates)."""

    item_id = models.CharField(max_length=40)
    supplier_erp_id = models.CharField(max_length=40)
    qualified = models.BooleanField(default=False)
    lead_time_days = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=14, decimal_places=4)
    currency = models.CharField(max_length=3)
    capacity = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(
                fields=["tenant", "item_id", "supplier_erp_id"],
                name="uniq_alternate_tenant_item_sup",
            ),
        ]
        indexes = [models.Index(fields=["tenant", "item_id"], name="alternate_tenant_item_idx")]

    def __str__(self):
        return f"{self.item_id} <- {self.supplier_erp_id}"


class ErpIdempotencyKey(TenantOwned):
    """Result of one ERP write, stored by (tenant, Idempotency-Key) so a retry replays it."""

    key = models.CharField(max_length=200)
    fingerprint = models.CharField(max_length=64)
    po_erp_id = models.CharField(max_length=40)
    status_code = models.PositiveSmallIntegerField()
    body = models.JSONField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["tenant", "key"], name="uniq_erp_idem_tenant_key"),
        ]


class ErpRequestLog(TenantOwned):
    """Log of the ERP API calls of one tenant, written only while ERP_TEST_ENDPOINTS is on
    (GET /erp/_requests, for TC-06 / TC-07). Never holds headers or keys."""

    method = models.CharField(max_length=8)
    path = models.CharField(max_length=200)
    query = models.JSONField(default=dict, blank=True)
    correlation_id = models.CharField(max_length=64, blank=True)
    idempotency_key = models.CharField(max_length=200, blank=True)
    status = models.PositiveSmallIntegerField(null=True)
    po_id = models.CharField(max_length=40, blank=True)
    body = models.JSONField(null=True, blank=True)
    write_applied = models.BooleanField(default=False)
    replayed = models.BooleanField(default=False)

    class Meta:
        ordering = ["id"]
        indexes = [models.Index(fields=["tenant", "id"], name="erp_reqlog_tenant_idx")]


class ErpChaosState(TenantOwned):
    """Test control (ERP_TEST_ENDPOINTS): make the ERP write of one tenant slow or fail."""

    mode = models.CharField(max_length=10, default="off")  # timeout | 500 | off
    delay_seconds = models.FloatField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant"], name="uniq_erp_chaos_tenant")]
