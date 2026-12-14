from rest_framework import serializers

from .models import DocumentType, Stage
from .rules import CHECKLIST_LABELS, document_status
from .services import user_name, user_ref


class StageRequestSerializer(serializers.Serializer):
    id = serializers.CharField()
    supplier_id = serializers.CharField(source="supplier.erp_id")
    supplier_name = serializers.CharField(source="supplier.name")
    from_stage = serializers.CharField()
    to_stage = serializers.CharField()
    status = serializers.CharField()
    requested_by = serializers.SerializerMethodField()
    requested_by_name = serializers.SerializerMethodField()
    requested_at = serializers.DateTimeField(source="created_at")
    decided_by = serializers.SerializerMethodField()
    decided_at = serializers.DateTimeField()
    reason = serializers.CharField()
    comment = serializers.SerializerMethodField()

    def get_requested_by(self, obj) -> str | None:
        return user_ref(obj.requested_by)

    def get_requested_by_name(self, obj) -> str:
        return user_name(obj.requested_by)

    def get_decided_by(self, obj) -> str | None:
        return user_ref(obj.decided_by)

    def get_comment(self, obj) -> str | None:
        return obj.comment or None


class StageRequestCreateSerializer(serializers.Serializer):
    to_stage = serializers.ChoiceField(choices=Stage.choices)
    reason = serializers.CharField(max_length=2000)

    def validate_reason(self, value):
        if not value.strip():
            raise serializers.ValidationError("A note is required.")
        return value.strip()


class StageDecisionSerializer(serializers.Serializer):
    comment = serializers.CharField(max_length=2000, allow_blank=True, required=False, default="")


class OffboardingSerializer(serializers.Serializer):
    id = serializers.CharField()
    supplier_id = serializers.CharField(source="supplier.erp_id")
    supplier_name = serializers.CharField(source="supplier.name")
    reason = serializers.CharField()
    status = serializers.CharField()
    target_date = serializers.DateField()
    started_on = serializers.DateField()
    checklist = serializers.SerializerMethodField()

    def get_checklist(self, obj) -> list:
        return [
            {"key": i.key, "label": CHECKLIST_LABELS[i.key], "done": i.done}
            for i in obj.items.all()
        ]


class OffboardingCreateSerializer(serializers.Serializer):
    supplier_id = serializers.CharField(max_length=40)
    reason = serializers.CharField(max_length=2000)
    target_date = serializers.DateField()

    def validate_reason(self, value):
        if not value.strip():
            raise serializers.ValidationError("A reason is required.")
        return value.strip()


class ChecklistPatchSerializer(serializers.Serializer):
    key = serializers.ChoiceField(choices=list(CHECKLIST_LABELS))
    done = serializers.BooleanField()


class DocumentSerializer(serializers.Serializer):
    id = serializers.CharField()
    supplier_id = serializers.CharField(source="supplier.erp_id")
    supplier_name = serializers.CharField(source="supplier.name")
    type = serializers.ChoiceField(source="doc_type", choices=DocumentType.choices)
    status = serializers.SerializerMethodField()
    expires_on = serializers.DateField()

    def get_status(self, obj) -> str:
        return document_status(obj.expires_on, self.context["today"])
