"""Outbound client for Boomi (Event Streams / listener process behind API Management).

Rules (docs/CONTRACTS.md s1, CLAUDE.md s6):
- Only transient failures are retried (timeouts, connection errors, HTTP 429/502/503/504), at
  most `BOOMI_MAX_RETRIES` times with exponential backoff. Other 4xx are never retried.
- The whole publish (all attempts and backoffs) is bounded by `total_timeout` seconds
  (`BOOMI_TOTAL_TIMEOUT_SECONDS`): it runs inside the intake request, so it must stay short.
- BOOMI_BASE_URL / BOOMI_EVENT_PATH must not contain credentials, a query string or a fragment
  (they would end up in URLs and logs).
- Errors are classed like `Execution.error_class`: VALIDATION / AUTH / BUSINESS / TRANSIENT /
  DOWNSTREAM.
- The API key, the Authorization header and the request/response bodies are never logged and
  never put in an exception message. Logged: method, host, status, attempt, correlation id.
"""
import logging
import time
from urllib.parse import urlsplit

import httpx
from django.conf import settings

logger = logging.getLogger(__name__)

VALIDATION = "VALIDATION"
AUTH = "AUTH"
BUSINESS = "BUSINESS"
TRANSIENT = "TRANSIENT"
DOWNSTREAM = "DOWNSTREAM"

RETRYABLE_STATUSES = frozenset({429, 502, 503, 504})
# The request may have reached the server but no usable answer came back.
OUTCOME_UNKNOWN_ERRORS = (
    httpx.ReadTimeout, httpx.WriteTimeout, httpx.ReadError, httpx.RemoteProtocolError,
)
_MAX_BODY_BYTES = 65536


class BoomiNotConfigured(Exception):
    """BOOMI_BASE_URL is empty (or the auth settings are unusable): nothing to call."""


class BoomiError(Exception):
    """A failed Boomi call. `kind` is one of the class names above; no payload or secret inside."""

    def __init__(self, kind, status=None, attempts=1, outcome_unknown=False):
        self.kind = kind
        self.status = status
        self.attempts = attempts
        # True when the request was (maybe) sent but no usable answer arrived (ReadTimeout,
        # WriteTimeout, ReadError, RemoteProtocolError): the remote side may still be working,
        # so the outcome is unknown. Connect errors are NOT in this class (nothing was sent).
        self.outcome_unknown = outcome_unknown
        super().__init__(f"Boomi call failed: kind={kind} status={status} attempts={attempts}")


def _json_object(response):
    """The response body as a dict, or None (empty, oversized, not JSON, not an object)."""
    try:
        if not response.content or len(response.content) > _MAX_BODY_BYTES:
            return None
        body = response.json()
    except ValueError:
        return None
    return body if isinstance(body, dict) else None


def _classify_status(status: int) -> str:
    if status in RETRYABLE_STATUSES:
        return TRANSIENT
    if status in (401, 403):
        return AUTH
    if 400 <= status < 500:
        return VALIDATION
    return DOWNSTREAM


def host_of(url: str) -> str:
    """Hostname only (no scheme, port, path, query or credentials)."""
    try:
        return urlsplit(url).hostname or ""
    except ValueError:
        return ""


def _reject_unsafe_url(value, name, is_path=False):
    """No userinfo, query string or fragment in the configured URL/path. The message never
    contains the value."""
    value = value or ""
    try:
        parts = urlsplit(value)
        bad = bool(parts.query or parts.fragment or "?" in value or "#" in value)
        if is_path:
            bad = bad or bool(parts.netloc)
        else:
            bad = bad or parts.username is not None or parts.password is not None
            bad = bad or "@" in parts.netloc
    except ValueError:
        bad = True
    if bad:
        raise BoomiNotConfigured(
            f"{name} must not contain credentials, a query string or a fragment."
        )


class BoomiClient:
    def __init__(
        self,
        base_url,
        api_key="",
        auth_mode="apikey",
        event_path="/ws/simple/createDisruptionEvent",
        timeout_connect=3.0,
        timeout_read=5.0,
        max_retries=1,
        backoff_seconds=0.5,
        total_timeout=8.0,
        transport=None,
        sleep=time.sleep,
        clock=time.monotonic,
    ):
        if not base_url:
            raise BoomiNotConfigured("BOOMI_BASE_URL is not set.")
        if auth_mode not in ("apikey", "basic"):
            raise BoomiNotConfigured("BOOMI_AUTH_MODE must be 'apikey' or 'basic'.")
        _reject_unsafe_url(base_url, "BOOMI_BASE_URL")
        if event_path is not None:  # execution dispatch builds the client without it
            _reject_unsafe_url(event_path, "BOOMI_EVENT_PATH", is_path=True)
        self._auth = None
        if auth_mode == "basic":
            user, sep, password = (api_key or "").partition(":")
            if not sep or not user:
                raise BoomiNotConfigured("BOOMI_API_KEY must be 'user:password' in basic mode.")
            self._auth = httpx.BasicAuth(user, password)
        self.base_url = base_url.rstrip("/")
        self.auth_mode = auth_mode
        self.host = host_of(self.base_url)
        self._api_key = api_key or ""
        self._path = None if event_path is None else "/" + event_path.lstrip("/")
        self._timeout_read = float(timeout_read)
        self._timeout_connect = float(timeout_connect)
        self._total_timeout = float(total_timeout)
        self._clock = clock
        self._max_retries = max(0, int(max_retries))
        self._backoff = float(backoff_seconds)
        self._transport = transport
        self._sleep = sleep

    def _attempt_timeout(self, remaining: float) -> httpx.Timeout:
        """Every phase of one attempt is capped to what is left of the total budget."""
        read = min(self._timeout_read, remaining)
        connect = min(self._timeout_connect, remaining)
        return httpx.Timeout(read, connect=connect, write=read, pool=connect)

    def _client(self, timeout):
        # follow_redirects stays off: a redirect must not carry the key to another host.
        return httpx.Client(timeout=timeout, transport=self._transport, follow_redirects=False)

    def _headers(self, correlation_id, idempotency_key=None, api_key=None):
        headers = {"X-Correlation-ID": str(correlation_id), "Accept": "application/json"}
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key
        key = api_key or self._api_key
        if self.auth_mode == "apikey" and key:
            headers["X-Api-Key"] = key
        return headers

    def publish_event(self, event_payload: dict, correlation_id: str) -> int:
        """POST the canonical event. Returns the HTTP status on success, raises BoomiError."""
        if self._path is None:
            raise BoomiNotConfigured("This client was built without an event path.")
        idempotency_key = f"{event_payload.get('tenant_id')}:{event_payload.get('event_id')}"
        return self._post(self._path, event_payload, correlation_id, idempotency_key)

    def post_json(self, path, payload, correlation_id, idempotency_key=None, api_key=None) -> int:
        """POST `payload` as JSON to `path` (same retry/timeout/error rules as publish_event).

        `api_key` overrides the client key for this call (gateway keys are per API); in basic
        mode the client credentials are used. Returns the HTTP status, raises BoomiError.
        """
        _reject_unsafe_url(path, "Boomi path", is_path=True)
        return self._post("/" + path.lstrip("/"), payload, correlation_id, idempotency_key, api_key)

    def post_json_detailed(
        self, path, payload, correlation_id, idempotency_key=None, api_key=None
    ):
        """Like post_json, but returns (status, body): `body` is the parsed JSON answer (a dict)
        or None when it is empty, too large or not a JSON object. Callers must never log it
        wholesale."""
        _reject_unsafe_url(path, "Boomi path", is_path=True)
        return self._post_full(
            "/" + path.lstrip("/"), payload, correlation_id, idempotency_key, api_key
        )

    def _post(self, path, event_payload, correlation_id, idempotency_key, api_key=None) -> int:
        return self._post_full(path, event_payload, correlation_id, idempotency_key, api_key)[0]

    def _post_full(self, path, event_payload, correlation_id, idempotency_key, api_key=None):
        url = self.base_url + path
        headers = self._headers(correlation_id, idempotency_key, api_key)
        attempts = 0
        last_kind, last_status = TRANSIENT, None
        last_unknown = False
        deadline = self._clock() + self._total_timeout
        while True:
            remaining = deadline - self._clock()
            if remaining <= 0:  # budget used up: stop, never start another attempt
                raise BoomiError(TRANSIENT, last_status, attempts, last_unknown)
            attempts += 1
            status = None
            try:
                with self._client(self._attempt_timeout(remaining)) as client:
                    response = client.post(
                        url, json=event_payload, headers=headers, auth=self._auth
                    )
                status = response.status_code
            except (httpx.TimeoutException, httpx.NetworkError) as exc:
                # The exception text can contain the URL only; log the class name.
                logger.warning(
                    "boomi request failed method=POST host=%s error=%s attempt=%s "
                    "correlation_id=%s",
                    self.host, type(exc).__name__, attempts, correlation_id,
                )
                last_kind, last_status = TRANSIENT, None
                last_unknown = isinstance(exc, OUTCOME_UNKNOWN_ERRORS)
            except httpx.HTTPError as exc:
                logger.warning(
                    "boomi request failed method=POST host=%s error=%s attempt=%s "
                    "correlation_id=%s",
                    self.host, type(exc).__name__, attempts, correlation_id,
                )
                raise BoomiError(
                    DOWNSTREAM, None, attempts, isinstance(exc, OUTCOME_UNKNOWN_ERRORS)
                ) from None
            else:
                logger.info(
                    "boomi response method=POST host=%s status=%s attempt=%s "
                    "correlation_id=%s",
                    self.host, status, attempts, correlation_id,
                )
                if 200 <= status < 300:
                    return status, _json_object(response)
                last_kind, last_status = _classify_status(status), status
                last_unknown = False
                if status not in RETRYABLE_STATUSES:
                    raise BoomiError(last_kind, status, attempts)
            if attempts > self._max_retries:
                raise BoomiError(last_kind, last_status, attempts, last_unknown)
            delay = self._backoff * (2 ** (attempts - 1))
            if deadline - self._clock() <= delay:  # no budget left for the wait + another try
                raise BoomiError(last_kind, last_status, attempts, last_unknown)
            self._sleep(delay)

    def health(self) -> dict:
        """Short reachability probe: any HTTP answer counts as reachable (no auth is sent)."""
        timeout = httpx.Timeout(3.0, connect=2.0)
        started = time.monotonic()
        try:
            with self._client(timeout) as client:
                client.get(self.base_url)
            reachable = True
        except httpx.HTTPError:
            reachable = False
        latency = round((time.monotonic() - started) * 1000)
        return {"reachable": reachable, "latency_ms": latency if reachable else None}


def get_boomi_client(
    transport=None, sleep=None, api_key=None, *, timeout_read=None, max_retries=None,
    total_timeout=None, for_publish=True,
) -> BoomiClient:
    """Build the client from settings. Tests override this function (or pass a MockTransport).

    `timeout_read` / `max_retries` / `total_timeout` override the publish budget (U-10 execution
    dispatch uses its own). `for_publish=False` skips BOOMI_EVENT_PATH (execution dispatch must
    not depend on it). Raises BoomiNotConfigured when BOOMI_BASE_URL is empty.
    """
    kwargs = {}
    if sleep is not None:
        kwargs["sleep"] = sleep
    return BoomiClient(
        base_url=settings.BOOMI_BASE_URL,
        api_key=api_key or settings.BOOMI_API_KEY,
        auth_mode=settings.BOOMI_AUTH_MODE,
        event_path=settings.BOOMI_EVENT_PATH if for_publish else None,
        timeout_connect=settings.BOOMI_TIMEOUT_CONNECT,
        timeout_read=settings.BOOMI_TIMEOUT_READ if timeout_read is None else timeout_read,
        max_retries=settings.BOOMI_MAX_RETRIES if max_retries is None else max_retries,
        backoff_seconds=settings.BOOMI_BACKOFF_SECONDS,
        total_timeout=(
            settings.BOOMI_TOTAL_TIMEOUT_SECONDS if total_timeout is None else total_timeout
        ),
        transport=transport,
        **kwargs,
    )
