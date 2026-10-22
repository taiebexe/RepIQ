# Security and privacy

RepIQ has two optional Hevy connections. Demo mode never needs a Hevy account and makes no Hevy requests.

## Credentials and tokens

API-key mode is preferred. The browser sends the key over HTTPS to RepIQ's same-origin validation/sync endpoints. RepIQ forwards it only to `https://api.hevyapp.com` in the `api-key` header. The key remains in that tab's `sessionStorage` until signout or tab closure. This is browser-readable storage, not an HttpOnly server session: an XSS vulnerability would expose it. There is no account database.

Optional email/password login uses Hevy's undocumented internal web API. The password necessarily passes through RepIQ's server in memory, then goes to Hevy's login endpoint over HTTPS. It is never written to storage or logged by application code, and the browser clears its password state after success. A server Chromium instance visits Hevy's web login page to obtain its security token; the password is not injected into that browser or sent to Google. Tokens are generated per request and not reused. This integration can stop working when Hevy changes its internal API.

The login response returns only the access token, expiry, and username needed for fetching. RepIQ does not persist or return the refresh token. Expired sessions require signing in again. Upstream error bodies are never returned to the user. Application logs contain no passwords, keys, access tokens, raw workouts, or provider response bodies. Hosting infrastructure is outside this repository's control; disable request-body/header capture and third-party session replay on sensitive flows.

All authenticated upstream fetches use `cache: 'no-store'`. Sensitive API responses use `Cache-Control: private, no-store, max-age=0`. Analytics are computed from normalized data in the browser's session. Signout clears session data. Do not share a browser profile or export its session storage.

## Request protection

External-call endpoints reject cross-origin browser requests, bound request bodies, validate runtime schemas, use timeouts, and sanitize failures. Hevy pagination is bounded; 429 and transient server errors have capped retries respecting Retry-After. No remote URL is accepted from a user.

Requests to login, data and AI endpoints are rate limited per IP. IPs are hashed into counter keys; request contents are not stored. By default the limit uses an in-memory counter, which on serverless hosts is per instance and therefore best-effort. For a limit shared across all instances, configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (for example via the Upstash for Redis integration on Vercel); if Redis is unreachable, requests fall back to the in-memory counter rather than failing. If you configure a paid AI provider key on a public deployment, set a spending cap with that provider. Rate limiting alone does not replace platform firewall/DDoS protection.

## Coach

The coach uses computed metrics, not raw workouts. Hevy credentials never enter model context. Rule-based coaching works without a provider and sends nothing externally. Provider mode, when configured, sends the selected goal and a bounded set of aggregate statistics/evidence intervals to the configured provider. Treat these aggregates as personal data. Provider terms/retention policies apply; no promise of zero retention is implied. The UI must explain the data sent before the user requests provider coaching.

Coaching is general training guidance. It must not diagnose conditions, prescribe treatment, provide injury rehabilitation, or generate other medical advice. Unavailable evidence must be disclosed rather than fabricated.

## Reporting

Do not include secrets or private workout exports in GitHub issues. Report a reproducible issue with synthetic fixtures. Rotate a Hevy API key immediately if it is exposed. Keep Node and dependencies patched; an npm audit finding is reviewed for applicability, not dismissed because the build succeeds.
