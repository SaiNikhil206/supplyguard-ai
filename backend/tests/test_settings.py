import importlib

import environ
import pytest
from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured
from django.core.management import call_command

from config import settings as settings_module


def test_custom_user_model_is_active():
    assert get_user_model()._meta.label == "accounts.User"


@pytest.mark.django_db
def test_no_missing_migrations():
    call_command("makemigrations", "--check", "--dry-run")


@pytest.fixture
def reload_settings(monkeypatch):
    # settings.py re-reads <repo>/.env on every reload (read_env uses setdefault), which would
    # re-add SECRET_KEY after we delete it. Make these tests independent of a developer's .env.
    monkeypatch.setattr(environ.Env, "read_env", classmethod(lambda cls, *a, **k: None))
    yield lambda: importlib.reload(settings_module)
    monkeypatch.undo()
    importlib.reload(settings_module)  # restore the test configuration


@pytest.mark.parametrize("secret", [None, ""])
def test_secret_key_required_when_debug_off(monkeypatch, reload_settings, secret):
    monkeypatch.setenv("DEBUG", "False")
    if secret is None:
        monkeypatch.delenv("SECRET_KEY", raising=False)
    else:
        monkeypatch.setenv("SECRET_KEY", secret)
    with pytest.raises(ImproperlyConfigured):
        reload_settings()


def test_empty_secret_key_falls_back_only_in_debug(monkeypatch, reload_settings):
    monkeypatch.setenv("DEBUG", "True")
    monkeypatch.setenv("SECRET_KEY", "")
    reload_settings()
    assert settings_module.SECRET_KEY == "dev-insecure-secret-key"


def test_workflow_trigger_settings_must_be_inside_apps():
    import os
    import subprocess
    import sys

    env = dict(os.environ, WORKFLOW_EXECUTION_TRIGGER="os.system", SECRET_KEY="x", DEBUG="False")
    env.setdefault("DATABASE_URL", "sqlite:///:memory:")
    done = subprocess.run(
        [sys.executable, "-c", "import config.settings"], env=env, capture_output=True, text=True
    )
    assert done.returncode != 0 and "WORKFLOW_EXECUTION_TRIGGER" in done.stderr


@pytest.mark.parametrize("key", ["dev-insecure-secret-key", "change-me-to-a-long-random-string"])
def test_published_dev_keys_rejected_when_debug_off(monkeypatch, reload_settings, key):
    monkeypatch.setenv("DEBUG", "False")
    monkeypatch.setenv("SECRET_KEY", key)
    with pytest.raises(ImproperlyConfigured):
        reload_settings()


def test_https_hardening_when_debug_off(monkeypatch, reload_settings):
    monkeypatch.setenv("DEBUG", "False")
    monkeypatch.setenv("SECRET_KEY", "a-real-secret-for-this-test")
    monkeypatch.delenv("SECURE_SSL_REDIRECT", raising=False)
    monkeypatch.setenv("CSRF_TRUSTED_ORIGINS", "https://a.example.com,https://b.example.com")
    reload_settings()
    s = settings_module
    assert s.SECURE_SSL_REDIRECT is True and s.SECURE_HSTS_SECONDS == 31536000
    assert s.SESSION_COOKIE_SECURE and s.CSRF_COOKIE_SECURE
    assert s.SECURE_PROXY_SSL_HEADER == ("HTTP_X_FORWARDED_PROTO", "https")
    assert s.SECURE_REDIRECT_EXEMPT == [r"^api/health$"]
    assert s.CSRF_TRUSTED_ORIGINS == ["https://a.example.com", "https://b.example.com"]


def test_no_hsts_when_ssl_redirect_off(monkeypatch, reload_settings):
    monkeypatch.setenv("DEBUG", "False")
    monkeypatch.setenv("SECRET_KEY", "a-real-secret-for-this-test")
    monkeypatch.setenv("SECURE_SSL_REDIRECT", "false")
    reload_settings()
    assert settings_module.SECURE_HSTS_SECONDS == 0
