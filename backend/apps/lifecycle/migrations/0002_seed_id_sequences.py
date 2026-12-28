from django.db import migrations

PREFIXES = ["SRQ", "DOC", "OFB"]


def create_sequences(apps, schema_editor):
    IdSequence = apps.get_model("core", "IdSequence")
    for prefix in PREFIXES:
        IdSequence.objects.get_or_create(prefix=prefix, defaults={"last_value": 0})


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0003_seed_evt_sequence"),
        ("lifecycle", "0001_initial"),
    ]

    operations = [migrations.RunPython(create_sequences, migrations.RunPython.noop)]
