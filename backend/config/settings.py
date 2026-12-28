"""Django settings for SupplyGuard AI.

All environment-specific values come from environment variables (see ../.env.example),
read with django-environ. Nothing secret is hard-coded.
"""
from datetime import timedelta
from pathlib import Path

import environ
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env(
    DEBUG=(bool, False),
    ALLOWED_HOSTS=(list, ["localhost", "127.0.0.1", "[::1]"]),
    CORS_ALLOWED_ORIGINS=(list, ["http://localhost:5173"]),
)
# Local runs outside docker: read the repo-root .env (docker compose injects env itself).
for _env_file in (BASE_DIR.parent / ".env", BASE_DIR / ".env"):
    if _env_file.exists():
        environ.Env.read_env(_env_file)

DEBUG = env("DEBUG")

# A real secret is mandatory unless DEBUG is on (local dev only). An empty value counts as
# unset, so `SECRET_KEY=` in compose/.env can never silently become a known key outside DEBUG.
SECRET_KEY = env("SECRET_KEY", default="") or ("dev-insecure-secret-key" if DEBUG else "")
if not SECRET_KEY:
    raise ImproperlyConfigured("SECRET_KEY must be set when DEBUG is off.")

# The two dev keys are published in this repo (.env.example, the DEBUG fallback above): never
# acceptable when DEBUG is off.
_PUBLISHED_DEV_KEYS = {"dev-insecure-secret-key", "change-me-to-a-long-random-string"}
if not DEBUG and SECRET_KEY in _PUBLISHED_DEV_KEYS:
    raise ImproperlyConfigured("SECRET_KEY is a publicly known dev value; set a real secret.")

ALLOWED_HOSTS = env("ALLOWED_HOSTS")

# --- HTTPS hardening (only when DEBUG is off; Render/Vercel terminate TLS in front of Django) --
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env.bool("SECURE_SSL_REDIRECT", default=True)
    SECURE_REDIRECT_EXEMPT = [r"^api/health$"]  # container healthcheck uses plain http
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = (
        env.int("SECURE_HSTS_SECONDS", default=31536000) if SECURE_SSL_REDIRECT else 0
    )
    CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS", default=[])

# --- Applications -----------------------------------------------------------------------
# One shell per bounded area so teammates can add models/views without editing settings.
# Owners: tenants/accounts/core/audit/integrations = Uday, intelligence/workflow = Nikhil,
# portal = Roop.
LOCAL_APPS = [
    "apps.tenants",
    "apps.accounts",
    "apps.core",
    "apps.audit",
    "apps.integrations",
    "apps.intelligence",
    "apps.workflow",
    "apps.portal",
    "apps.lifecycle",
    "apps.reconciliation",
]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "rest_framework_simplejwt",
    "drf_spectacular",
    "corsheaders",
    *LOCAL_APPS,
]

MIDDLEWARE = [
    # First, so every response (including errors from later middleware) carries the id.
    "apps.audit.middleware.CorrelationIdMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# --- Database (PostgreSQL 16 by default) ----------------------------------------------------
DATABASES = {
    "default": env.db(
        "DATABASE_URL",
        default="postgres://supplyguard:supplyguard@localhost:5432/supplyguard",
    )
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Custom user from day one: swapping AUTH_USER_MODEL after the first migrate is painful.
# U-03 adds the tenant FK and role fields to this model.
AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# --- CORS (React dev server) ----------------------------------------------------------------
CORS_ALLOWED_ORIGINS = env("CORS_ALLOWED_ORIGINS")
CORS_EXPOSE_HEADERS = ["X-Correlation-ID"]

# --- DRF / JWT / OpenAPI --------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "apps.accounts.authentication.TenantJWTAuthentication",
        "apps.accounts.authentication.ApiKeyAuthentication",
    ],
    # Only the login and refresh views are throttled (scopes below). Each gunicorn worker counts
    # separately (LocMemCache); see backend/README.md.
    "DEFAULT_THROTTLE_RATES": {
        "auth": env("AUTH_THROTTLE_RATE", default="10/min"),  # /auth/token per client IP
        "auth_username": env("AUTH_USERNAME_THROTTLE_RATE", default="10/min"),  # per username
        "auth_refresh": env("AUTH_REFRESH_THROTTLE_RATE", default="60/min"),  # /auth/refresh
        # Event intake and the demo trigger, per credential (apps/integrations/throttles.py).
        "events": env("EVENTS_THROTTLE_RATE", default="300/min"),
        "simulate": env("SIMULATE_THROTTLE_RATE", default="10/min"),
        # Boomi verification read before each ERP write, per credential.
        "execution_verify": env("EXECUTION_VERIFY_THROTTLE_RATE", default="300/min"),
    },
    # Number of trusted reverse proxies in front of Django (0 = none, 1 = behind the U-12
    # proxy). The client IP for throttles and failed-credential counters is read from
    # X-Forwarded-For only up to this depth, so a spoofed header cannot mint new buckets.
    "NUM_PROXIES": env.int("NUM_PROXIES", default=0),
    # Secure by default: a view without `permission_key` is refused (403). Views that are
    # meant to be public (login, health, schema) say so explicitly.
    "DEFAULT_PERMISSION_CLASSES": ["apps.accounts.permissions.RolePermission"],
    # JSON that is nested absurdly deep is a 400, not a RecursionError (500).
    "DEFAULT_PARSER_CLASSES": [
        "apps.core.parsers.SafeJSONParser",
        "rest_framework.parsers.FormParser",
        "rest_framework.parsers.MultiPartParser",
    ],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 25,
    # docs/CONTRACTS.md section 1: one error body shape for every API error.
    "EXCEPTION_HANDLER": "apps.core.exceptions.contract_exception_handler",
}

# Failed-credential guards (apps/accounts/failguard.py), per client IP per minute.
AUTH_FAIL_AUDIT_PER_MIN = env.int("AUTH_FAIL_AUDIT_PER_MIN", default=10)  # max audit rows
AUTH_FAIL_LIMIT_PER_MIN = env.int("AUTH_FAIL_LIMIT_PER_MIN", default=30)  # then 429

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=env.int("JWT_ACCESS_MINUTES", default=30)),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=env.int("JWT_REFRESH_DAYS", default=1)),
    "AUTH_HEADER_TYPES": ("Bearer",),
}

SPECTACULAR_SETTINGS = {
    "TITLE": "SupplyGuard AI API",
    "DESCRIPTION": "Supplier risk intelligence and recovery. Source of truth: docs/CONTRACTS.md.",
    "VERSION": "0.1.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

# --- Logging (never log secrets; see CLAUDE.md section 6) -------------------------------------
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "filters": {"correlation_id": {"()": "apps.audit.logfilter.CorrelationIdFilter"}},
    "formatters": {
        "default": {
            "format": "%(asctime)s %(levelname)s [%(correlation_id)s] %(name)s: %(message)s"
        }
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "filters": ["correlation_id"],
            "formatter": "default",
        }
    },
    "root": {"handlers": ["console"], "level": env("LOG_LEVEL", default="INFO")},
    # httpx logs every request URL at INFO; keep them (and any credential in a URL) out.
    "loggers": {
        "httpx": {"level": "WARNING"},
        "httpcore": {"level": "WARNING"},
    },
}

# --- Execution retries (docs/CONTRACTS.md section 10, Execution.retryable) -------------------
EXECUTION_MAX_RETRIES = env.int("EXECUTION_MAX_RETRIES", default=3)

# --- Workflow triggers (N-10): dotted paths; U-10 / N-09 replace the logging stubs ----------------
WORKFLOW_EXECUTION_TRIGGER = env(
    "WORKFLOW_EXECUTION_TRIGGER", default="apps.workflow.hooks.StubExecutionTrigger"
)
WORKFLOW_ANALYSIS_TRIGGER = env(
    "WORKFLOW_ANALYSIS_TRIGGER",
    default="apps.intelligence.agents.orchestrator.AgentAnalysisTrigger",
)

for _name in ("WORKFLOW_EXECUTION_TRIGGER", "WORKFLOW_ANALYSIS_TRIGGER"):
    if not globals()[_name].startswith("apps."):
        from django.core.exceptions import ImproperlyConfigured

        raise ImproperlyConfigured(f"{_name} must be a dotted path inside 'apps.'")

# --- Seed data (manage.py load_seed, docs/CONTRACTS.md section 10) ---------------------------
# Folder with tenants.json, suppliers.json, ...; default is <repo>/data/seed.
SEED_DATA_DIR = Path(env("SEED_DATA_DIR", default=str(BASE_DIR.parent / "data" / "seed")))

# --- Boomi (U-06; docs/BOOMI_ENV.md) ---------------------------------------------------------
# Empty BOOMI_BASE_URL = not configured: events are stored but not published.
BOOMI_BASE_URL = env("BOOMI_BASE_URL", default="").strip()
BOOMI_API_KEY = env("BOOMI_API_KEY", default="")  # secret: never log it
# 'apikey' -> X-Api-Key header; 'basic' -> BOOMI_API_KEY is 'user:password' (HTTP Basic).
BOOMI_AUTH_MODE = env("BOOMI_AUTH_MODE", default="apikey").strip().lower()
# Execution process SG_Execute_Approved_Action (U-10). Gateway keys are per API: empty falls
# back to BOOMI_API_KEY. Secret: never log it.
BOOMI_EXECUTE_PATH = env(
    "BOOMI_EXECUTE_PATH", default="/ws/rest-sg/supplyguard/v1/executions/ApprovedAction/"
)
BOOMI_EXECUTE_API_KEY = env("BOOMI_EXECUTE_API_KEY", default="")
# Execution dispatch is synchronous and is NEVER retried (a retry could repeat an ERP write):
# read timeout in seconds. A read timeout / 504 leaves the execution RUNNING (outcome unknown).
BOOMI_EXECUTE_TIMEOUT = env.float("BOOMI_EXECUTE_TIMEOUT", default=40)
if BOOMI_EXECUTE_TIMEOUT <= 0:
    from django.core.exceptions import ImproperlyConfigured

    raise ImproperlyConfigured("BOOMI_EXECUTE_TIMEOUT must be greater than 0 (seconds).")
# PLACEHOLDER path until U-08/U-09 define the real Boomi listener / gateway route.
BOOMI_EVENT_PATH = env("BOOMI_EVENT_PATH", default="/ws/simple/createDisruptionEvent")
BOOMI_TIMEOUT_CONNECT = env.float("BOOMI_TIMEOUT_CONNECT", default=3)
BOOMI_TIMEOUT_READ = env.float("BOOMI_TIMEOUT_READ", default=5)
BOOMI_MAX_RETRIES = env.int("BOOMI_MAX_RETRIES", default=1)
# Budget for ALL attempts and backoffs of one publish (it runs inside the intake request).
BOOMI_TOTAL_TIMEOUT_SECONDS = env.float("BOOMI_TOTAL_TIMEOUT_SECONDS", default=8)
BOOMI_BACKOFF_SECONDS = env.float("BOOMI_BACKOFF_SECONDS", default=0.5)

# Folder with the demo scenarios (data/scenarios); /data/scenarios inside Docker.
SCENARIO_DIR = Path(env("SCENARIO_DIR", default=str(BASE_DIR.parent / "data" / "scenarios")))

# --- ERP access (N-11 what-if, N-18 reconciliation, N-20 ERP in Django) --------------------------
# ERP_PROVIDER: "django" (default) = the ERP is Django's own tables (apps/integrations/erp_store.py,
# also served to Boomi under /api/v1/erp/); no HTTP call, nothing else has to run.
# "http" = a separate ERP at ERP_BASE_URL (a real ERP, or mock-erp for tests); X-Api-Key is sent
# only when ERP_API_KEY is set. Timeout is per call.
ERP_PROVIDER = env("ERP_PROVIDER", default="django").strip().lower()
if ERP_PROVIDER not in ("django", "http"):
    from django.core.exceptions import ImproperlyConfigured

    raise ImproperlyConfigured("ERP_PROVIDER must be 'django' or 'http'.")
# Name shown on the ERP status badge and the integrations screen; empty = a default per provider.
ERP_DISPLAY_NAME = env("ERP_DISPLAY_NAME", default="").strip()
# Stored as Execution.target_system; empty = a default per provider.
ERP_TARGET_SYSTEM = env("ERP_TARGET_SYSTEM", default="").strip()
# Test controls of the built-in ERP (/api/v1/erp/_requests, _reset, _chaos; for TC-06 / TC-07 /
# TC-08). OFF by default (404). When on: SYSTEM key only, always limited to the key's own tenant.
ERP_TEST_ENDPOINTS = env.bool("ERP_TEST_ENDPOINTS", default=False)
ERP_BASE_URL = env("ERP_BASE_URL", default="http://localhost:8081")
ERP_API_KEY = env("ERP_API_KEY", default="")
ERP_TIMEOUT_SECONDS = env.float("ERP_TIMEOUT_SECONDS", default=2.0)
# Total budget for all (sequential) ERP calls of one what-if; when used up the answer is 504.
ERP_TOTAL_TIMEOUT_SECONDS = env.float("ERP_TOTAL_TIMEOUT_SECONDS", default=2.5)
