# RepIQ: audit and delivery plan

Audit date: 2026-10-22. Baseline: `acf5870`.

## Scope and status

Phase 0 is complete. This document is the only repository change in this phase; application code, dependencies, and deployed behavior are unchanged. The phases below are planned work, not completed features. Preserve Next.js, React, Tailwind, Recharts, and the dark/orange visual identity. A security-driven framework version upgrade may be necessary; a framework replacement or application rewrite is not justified.

The audit covered all tracked application, component, library, configuration, and documentation files, the package manifest/lockfile, and the public landing page. There are no repository `AGENTS.md` instructions, test suites, or CI workflows. No Hevy credentials or personal workout export were provided. The reported account-specific numbers cannot be independently reproduced from this checkout.

## Current architecture

### Stack and ownership

- Next.js 14.2.35 App Router, React 18.3.1, TypeScript 5.9.3 with `strict: true`.
- Tailwind 3.4, Inter through `next/font`, shared UI primitives in `components/ui.tsx`, chart tokens in `lib/theme.ts`.
- Recharts 3.8.1 renders progression, weekly sets/volume, duration, and time-of-day charts. Muscle split and rep ranges are HTML bar lists; the heatmap is a grid of divs. README descriptions of donut/radar/area charts are stale.
- No application database, server session store, or explicit per-session workout cache. Authentication is in browser `sessionStorage`; dashboard data is component state.
- AI adapters use Google, Anthropic, and OpenAI SDKs. Credential login additionally uses Puppeteer/Chromium and Hevy's web reCAPTCHA flow.
- `app/opengraph-image.tsx` already produces a real, static PNG with `next/og`. It is a site promotional image, not a personal recap.

```mermaid
flowchart TD
  Landing["/ — client landing/login"] --> Storage["sessionStorage: hevy_auth"]
  Landing --> Login["POST /api/hevy/login"]
  Login --> Browser["Server Chromium → Hevy web reCAPTCHA"]
  Login --> Internal["Hevy internal API"]
  Landing --> Validate["POST /api/hevy/validate"]
  Validate --> Public["Hevy public /v1 API"]
  Storage --> Dashboard["/dashboard — client, four local-state tabs"]
  Dashboard --> Workouts["POST /api/hevy/workouts"]
  Workouts --> Internal
  Workouts --> Public
  Workouts --> Analytics["lib/analytics.ts + lib/types.ts"]
  Analytics --> Aggregates["DashboardData: aggregates, summaries, biometrics"]
  Aggregates --> Dashboard
  Dashboard --> CoachRoutes["insights / chat / goals / nutrition routes"]
  CoachRoutes --> Adapters["lib/ai.ts: provider fallback chain"]
  Adapters --> Providers["Gemini → Anthropic → OpenAI"]
```

### Authentication and fetching

**Email/password:** `app/page.tsx` posts credentials to RepIQ's `/api/hevy/login`. The route obtains a reCAPTCHA token through a server browser, then `lib/hevy-internal.ts` forwards the credentials to `https://api.hevyapp.com/login`. It may fetch `/user/account` for a username. The browser receives and stores access token, refresh token, and username; the password is held in React state, not explicitly persisted. Expiry is returned but not saved or used. `refreshToken()` exists but is unused. This is an internal web API integration, not a documented public OAuth authorization flow.

On dashboard mount, the browser sends token/username to `/api/hevy/workouts`. The internal adapter fetches `/user_workouts_paged` sequentially, assumes pages of five, and also fetches account biometrics. It normalizes timestamps, sets, and optional upstream PR metadata.

**API key:** the landing page sends the key to `/api/hevy/validate`, which checks `/v1/workouts/count`. The browser persists the key in `sessionStorage`. Dashboard mount posts it to `/api/hevy/workouts`; `lib/hevy.ts` gets the count and requests every ten-workout page concurrently with unbounded `Promise.all`. It normalizes workouts but never fetches exercise templates, body measurements, or change events.

Both paths sort workouts chronologically. The workouts route computes aggregates and returns them, not the normalized workout history. Detail views and global refiltering therefore need a shared normalized data layer. Fetches have no explicit timeout/backoff, upstream 429 handling, runtime response validation, or private cache policy. Remounting the dashboard initiates the full pipeline again.

### Metrics and coaching

`lib/analytics.ts` is already computation-only, but it reads ambient time/server timezone and repeats formulas and filtering rules. It groups exercises by display title, chooses only six progression lifts and twelve ranked exercises, mixes upstream estimated workout volume with computed set volume, and trusts upstream PR flags instead of deriving a complete record history.

`buildAIContext()` already sends computed summaries rather than raw workouts: four-week frequency/muscle sets plus longer-history lift/stall summaries. The coach also receives optional biometrics, lift aggregates, and chat messages. `lib/ai.ts` tries configured providers in sequence and waits for complete text. JSON-shaped prompts are parsed with `JSON.parse` and unchecked type casts. No schema-constrained output, evidence references, streaming, request quotas, goal selection, or explicit medical-advice exclusion exists. Missing keys, provider failures, and parse errors can produce the same static insights.

## Known-problem verdicts

“Confirmed” refers to a behavior or cause visible in source, not access to the reported private account.

| Report | Verdict and evidence | Planned resolution |
| --- | --- | --- |
| Current streak is 0 despite training this week and last week | **Confirmed defect; suspected cause partly refuted.** `getSummaryStats()` includes the current week, but requires **two** workouts per week and immediately breaks on failure. A fixture with one workout in each week returns 0. Weeks are calculated in the server's local timezone, not the athlete's timezone; the loop also caps streaks at 52. | Local ISO calendar weeks, explicit clock/timezone, at least one completed session per active week, and an unfinished-current-week grace rule. |
| Frequency is 1.2 despite 144 workouts in 12 months | **All-time denominator confirmed; exact account totals unverified.** `getSummaryStats()` divides all workouts by elapsed time since the first workout, including breaks. The UI does not identify the window. 144 over a year is about 2.8/week, but does not establish the athlete's last-12-week rate. | Default rolling 12-week rate, explicit numerator/denominator/window; global filtering later uses the selected period. |
| Lat Pulldown 141.4 on Overview vs “best was 117” on Records | **Metric mismatch confirmed; exact values unverified.** `ProgressChart` shows e1RM. `detectPlateaus()` selects the best-e1RM session, then returns that session's maximum external set weight as `lastPRWeightKg`; `PlateauSection` calls it “best.” That weight need not even belong to the set yielding the e1RM, or be the all-time heaviest set. | Explicit, distinct top set weight, e1RM, and session volume fields with provenance; all pages use shared selectors. |
| Preacher Curl 92.5 on Exercises vs 91.5 on Records | **Exact discrepancy unverified; inconsistent sources confirmed.** Ranking computes Epley independently; strength signals show set weight; the PR timeline trusts Hevy `prs`/`personalRecords`. No input fixture proves which Records surface produced 91.5. | Derive app records once from normalized history, distinguish imported records, and test equality for the same metric and range. |
| Triceps Extension Falling vs Stalled | **Conflicting algorithms confirmed; account result unverified.** Ranking compares last three e1RMs to older history; stall detection compares halves of the last four/five sessions. Both use ±2%, with different baselines and labels. | One regression result and vocabulary everywhere, including the coach. |
| High-rep Epley estimates inflated | **Confirmed.** Both lift and ranking calculations use `weight × (1 + reps/30)` without a rep ceiling. A 60 kg × 20 fixture yields 100 kg. No estimator setting or equipment qualification exists. | Estimate only 1–12 reps; expose Epley/Brzycki/average, actual single handling, and machine/cable “relative only” labels. |
| Pull Up / Chest Dip show missing volume and e1RM | **Confirmed.** Progression requires positive external weight; ranking multiplies only recorded external weight. A zero-added-weight Pull Up fixture returns zero volume/e1RM. Biometrics are never used by metrics. Assisted/type metadata is absent from the domain model. | Explicit exercise load types, dated bodyweight provenance/manual fallback, added/assisted load rules, and unavailable-data states. |
| Stalls fire after only two sessions | **Literal two-session eligibility refuted; weak detection confirmed.** `detectPlateaus()` requires four eligible sessions. However `Math.max(stalled, 2)` forces the displayed count to at least two, and there is no three-week minimum, time-based slope, or confidence. Four same-day sessions can qualify. | At least four distinct sessions spanning 21 days, rolling regression, slope threshold, uncertainty, and evidence interval. |
| Progress chart evenly spaces sessions and creates fake spline peaks | **Categorical spacing and smoothing confirmed; false peaks not established.** `XAxis` defaults to categories and `Line type="monotone"` smooths the path. Monotone interpolation is not evidence of overshooting raw extrema. Dots disappear above 24 sessions; no rolling trend or break markers exist. | Numeric timestamp/time scale, visible raw points with linear segments, separate trend, and disconnected lines for long gaps. |
| AI notes are generic placeholders | **Fallback confirmed; “never uses data” refuted.** The exact quoted notes are `FALLBACK_INSIGHTS`. Successful provider calls receive summaries. Fallback origin is hidden, evidence is not validated, and failures are collapsed together. | Deterministic evidence-backed rules plus validated, streamed provider insights, clearly labeled by origin. |
| Exercises and Overview duplicate cards | **Confirmed.** Both branches in `app/dashboard/page.tsx` render `ProgressChart` and `RepRangeChart`. | Overview owns consistency/load/muscle summary; exercise index owns discovery; exercise detail owns lift/rep analysis; Records owns achievements. |
| All tabs use `/dashboard` | **Confirmed.** `activeTab` is React state and Sidebar/TopBar use buttons. No URL/history change accompanies navigation. | App Router routes and real links, with preserved range/demo query parameters and shared session state. |
| Landing hero has a large gap | **Confirmed on taller desktop layouts.** `flex-1 content-center` vertically centers the main grid. Live h1 top measured ~115 px at 1280×800 and ~215 px at 1440×1000. At 375×812 it was ~103 px; the problem is not uniform across viewports. | Intentional top spacing, balanced hero/demo action, and responsive visual checks. |

## Additional findings

### Correctness and data quality

- Summary and weekly volume prefer Hevy `estimated_volume_kg`, whereas exercise volume sums sets. Those totals have different provenance and can disagree. Zero is treated as absence through truthiness.
- Only `normal` sets count in most metrics; failure and dropsets are omitted even when UI copy only says “excludes warm-ups.” Establish a consistent working-set policy and a separate hard-set convention.
- PRs are limited to ten imported flags; API-key mode cannot reliably produce a full PR timeline from this implementation. Best-ever baselines must include workouts before the selected range.
- Local `getMonday()`, UTC `toISOString()` day keys, `start_time.split('T')`, and server `getHours()` mix calendar semantics. Date-only parsing can also shift labels for negative UTC offsets.
- `distance_meters: s.distance_meters ?? s.distance_km ? (s.distance_km * 1000) : null` in the internal adapter has an operator-precedence bug: existing meters can be discarded in favor of undefined km, yielding NaN. Test both units independently.
- Internal pagination assumes five items, lacks duplicate/nonadvancing-page protection, and interpolates username without encoding. Neither adapter validates finite numbers, timestamps, set types, or response shape.
- Exercise identity is the title; distinct templates with the same title can merge. Unknown/custom metadata falls into heuristic muscle matching. No secondary muscles/equipment/type survive normalization.
- Weekly series have fixed 8/12-week windows, heatmap 365 days, duration the last 30 sessions, and several cards all-time. There is no common date-filter contract.
- “Nothing to flag” does not distinguish insufficient data from a measured absence of stalls. Missing duration is treated differently in the summary and duration chart.

### Security and privacy

- The landing/README claim that credentials go “straight to Hevy” is inaccurate: RepIQ's server receives them first. No password logging or explicit password persistence was found in application code, and no credential forwarding to AI providers was found. Hosting logs, instrumentation, and upstream behavior were not inspectable.
- Hevy API keys, access tokens, and refresh tokens are browser-readable in `sessionStorage`; README claims that keys are never exposed to the browser and tokens never leave the server are false. Password React state is not explicitly cleared after submission.
- Internal login errors can include a raw upstream response body and be returned to the browser. Provider error messages are logged. Sanitize both rather than assume upstream error text cannot contain secrets.
- reCAPTCHA generation caches the same token it already returns; the next request may reuse that token despite its single-use comment. This is a source-level issue; live token acceptance was not tested.
- Login and provider-backed endpoints have no authentication-bound quotas, request-size limits, runtime body schemas, or rate limiting. Public AI endpoints can consume configured provider budget.
- There is no explicit `Cache-Control: no-store`/private fetch policy on sensitive flows. No persistent shared cache may be introduced without user/session isolation.
- Nutrition/chat have no explicit medical-advice restriction. The UI overstates access to “full workout history” while the model receives only a summary. Biometrics are sent to configured providers without a clear explanation in the coach UI.
- `npm audit` on this lockfile reported **26 dependency findings: 1 critical, 21 high, 4 moderate** on the audit date. These counts include development/transitive dependencies and do not establish deployment exploitability. Next is among affected direct dependencies. Review advisory applicability and supported fixes before implementation; do not run an indiscriminate force upgrade.

### UX and maintainability

- Several cards have useful empty states and coaching skeletons, but analytics initially use one full-screen spinner. There are no card-level errors, retries, or universal skeletons.
- Charts have tooltips but no accessible data tables. Heatmap cells are hover-only divs, not keyboard targets. Global CSS removes chart focus outlines. Segmented controls declare tab roles without full tab keyboard/panel behavior; prefer appropriate form controls for filters.
- No reduced-motion handling exists for chart animation, spinners, pulse skeletons, or smooth chat scrolling. Tabular figures are applied selectively.
- Strict TypeScript is enabled, but normalization and provider results contain unchecked `any` and casts. Malformed browser session JSON can throw outside the fetch error path.
- README has placeholder clone URL, stale architecture/features, and contradictory privacy language. Package license says ISC while LICENSE/README say MIT.

## Verified external API capabilities

Read-only verification used [Hevy's official public API docs](https://api.hevyapp.com/docs/) and their [published Swagger definition embedded in the initializer](https://api.hevyapp.com/docs/swagger-ui-init.js), retrieved on the audit date. No authenticated or write requests were made.

| Capability | Verified contract | Consequence |
| --- | --- | --- |
| Workout pagination | `GET /v1/workouts` returns `page`, `page_count`, `workouts`; pageSize maximum is 10. | Follow response pagination rather than relying only on a preflight count; bound concurrency. |
| Incremental synchronization | `GET /v1/workouts/events` accepts `since`, page, pageSize; newest events first; events are updated workouts or deleted IDs. | API-key sessions can incrementally reconcile an existing cache, including deletions. Retain a stable sync boundary across pagination, overlap/deduplicate, and advance the cursor only after success. |
| Exercise metadata | `GET /v1/exercise_templates`; template fields include `type`, `primary_muscle_group`, `secondary_muscle_groups`, `equipment`, stable ID. | Enrich normalized exercises; distinguish weight/bodyweight/assisted types and machine/cable estimates. |
| Bodyweight | `GET /v1/body_measurements` returns dated measurements including nullable `weight_kg`. | API-key mode can load bodyweight history too; the README's “no biometrics” limitation is implementation-specific. |
| Routine creation | `POST /v1/routines` is documented. | Stretch integration is feasible in API-key mode after all must-haves and exact payload validation. No routine is created during the audit. |

Numeric API rate ceilings and assisted-set weight sign semantics were not established by these schemas. Do not infer them. Handle 429/Retry-After defensively and verify positive/negative assistance semantics against an authenticated fixture before claiming parity. Internal account/bodyweight fields in this repo are assumptions, not verified public contracts.

## Target architecture and metric contracts

### Boundaries

1. `lib/domain/`: validated, versioned domain models for workouts, stable exercise IDs/templates, load types, dated bodyweight, set effort/type, and metric provenance. Unknown metadata remains explicit; title fallback IDs must not silently merge known templates.
2. `lib/hevy/`: public/internal adapters normalize once into that domain. Separate HTTP retry/pagination policy from shape conversion. Private upstream requests explicitly bypass shared caches.
3. `lib/metrics/`: pure functions only, no React, fetch, ambient `Date.now()`, storage, or provider calls. An explicit context supplies `now`, IANA timezone, date range, estimator, bodyweight inputs, and goal where applicable. Shared selectors return source counts, evidence dates, unavailable reasons, and unrounded values.
4. A shared dashboard provider/layout owns one normalized dataset per browser session and account identity. Initial implementation uses memory, with bounded tab-scoped persistence only where needed for reload/incremental sync; clearing/signing out invalidates auth, dataset, requests, and cursors. No cross-user cache keys or AI-held raw workouts. Route navigation and date changes reuse the dataset.
5. UI components render selectors; they do not recompute e1RM, records, or trend classifications. `lib/analytics.ts` becomes a temporary compatibility facade and is removed once callers migrate.
6. Coach context is a versioned structured metrics object built by the same selectors. Responses cite validated evidence IDs; the model cannot invent evidence text/counts. Private account identifiers, credentials, raw workouts, and unnecessary biometrics stay out of context.

### Numeric decisions to encode in tests

- **Calendar:** convert timestamps to calendar dates in the athlete's IANA timezone, ISO weeks starting Monday. Infer the timezone in-browser and pass it explicitly. Streak counts weeks with ≥1 valid completed workout. Include an active current week; if it has no workout yet, start from last week so an in-progress week does not erase an established streak. A missed completed week ends it. No 52-week ceiling; ignore future workouts. Streak is an as-of-date measure and may read earlier history than the selected display range; label that exception explicitly.
- **Ranges:** URL is the source for `range=4w|12w|6m|1y|all|custom`, custom calendar dates, comparison, timezone, and demo state. Use half-open timestamp boundaries derived from inclusive local dates. Month/year presets use calendar arithmetic; define DST/leap-day behavior. Rate is valid workouts divided by actual elapsed calendar days/7, capped at now for a current period, with a visible window. Before date-filter delivery the default is trailing 12 weeks. A previous comparison uses the immediately preceding equal calendar-day span; all-time comparison is unavailable. Zero previous value produces an absolute delta/new label, not infinity. Mark short history/partial periods instead of assuming unobserved history means no training.
- **e1RM:** valid finite working sets of 1–12 reps; `reps=1` returns observed load. Epley `w(1+r/30)`; Brzycki `36w/(37-r)`; average is their arithmetic mean. Invalid/high-rep sets yield no estimate but retain legitimate volume/rep-PR data. Round only for display. Store which actual set produced a maximum. Equipment determines “relative only”; do not compare different machines as interchangeable strength measures.
- **Volume:** derive every aggregate from the same eligible sets and effective load. Include normal/failure/dropsets as working sets; exclude warm-ups. Bodyweight effective load is bodyweight + added load or bodyweight − assistance after source semantics are normalized; reject impossible/unknown loads rather than invent numbers. Dated measurements use the latest known value at/before the session. A user-entered fallback has an explicit date/application scope and is marked estimated. Bodyweight volume/e1RM are workload approximations, not precise biomechanical load or comparable to external-load-only totals. Keep upstream estimated totals separately labeled for diagnostics.
- **Hard sets:** primary muscle gets 1 and each secondary muscle 0.5 per eligible working set; do not double-count a primary again as secondary. Warm-ups/cardio are excluded. Where effort is missing, call counts “estimated hard sets”; disclose that logging a normal set does not prove proximity to failure. Keep muscle-level categories (biceps/triceps/quads/hamstrings/etc.), grouping only for summaries. Unknowns stay visible.
- **Trend:** default trailing 8-week session series, ≥4 distinct workouts over ≥21 days, with finite eligible e1RM. Regress e1RM against elapsed weeks; normalize slope by mean e1RM and report %/week. Initial practical stall band is ±0.5%/week, with sensitivity tests and documented limitations. Fit uncertainty/coverage informs low/moderate/high confidence; too little evidence returns “insufficient data.” Report the window span, session count, dates, slope, and confidence; avoid claiming biological causes. Never interpolate through a vacation to imply sessions occurred.
- **Records:** derive heaviest set, e1RM, session-volume PRs, and best weight at exactly 1–15 reps independently, retaining source workout/set IDs. A PR must exceed its historical baseline; tied records and first observations have explicit semantics. Filter achievements by date after computing baselines over prior history.
- **Progression suggestions:** configurable goal rep range and implement increments. Use comparable recent working sets with known load/rep data. Progress reps within the range; suggest a small load increase only after all target sets reach the ceiling, then reset reps near the lower end. Show last prescription, both options when justified, and reasoning. Insufficient history, mixed loads, assistance changes, or unknown increments produce a qualified suggestion or no recommendation, not false precision.

## Delivery phases and exit gates

Each implementation phase ends with a small conventional English commit, a passing production build, and relevant checks. No AI attribution or co-author trailers in commits/PRs. Update this document with actual results. Do not start the next new feature until the current one is complete, tested, and visually reviewed. Stretch work begins only after every must-have passes its gate.

### Phase 0 — Audit and plan (complete)

- Read the repository, trace both authentication paths, analytics, and all coach routes.
- Verify/refute every reported issue and inspect live desktop/mobile landing behavior.
- Establish baseline checks and verify relevant official API contracts.
- Deliver this plan only. No application fixes in this phase.

### Phase 1 — Correctness, privacy, and verification foundation

- Configure noninteractive ESLint, explicit `typecheck`, Vitest, and CI for typecheck → lint → unit tests → build on PRs. Pin a supported Node runtime and reproducible `npm ci` setup. Review dependency advisories and update the smallest justified supported versions, retaining the framework and styling approach.
- Introduce validated domain/adapters and pure metrics. Move every existing consumer to shared e1RM, load, records, trend, and calendar selectors. Correct normalization precedence, workout duration denominators, pagination, bounded retries, and explicit cache isolation. Add mocked adapter tests for pagination, malformed payloads, duplicates, 429/Retry-After, timeouts, and partial failures.
- Fix streak/frequency, distinguish all “best” values, add estimator/bodyweight settings, and improve progress charts with a numeric time axis, raw points, separate rolling trend, and visible gaps. Keep existing routes/UI usable throughout migration.
- Prefer API key in the login UI. Document the real credential proxy path in `docs/SECURITY.md`; clear password state, sanitize logs/errors, remove token reuse/unused refresh-token persistence, and enforce request limits/no-store. Keep the optional internal flow clearly labeled as an unstable integration and verify its behavior before claiming support. Do not send passwords through any service other than RepIQ's necessary transient proxy and Hevy; document that the proxy necessarily receives them.
- Gate: boundary/timezone/in-progress-week tests, e1RM formulas/ceilings, weighted/assisted/bodyweight volume, muscle accounting, regression minimum/span/noise, PR baselines, and cross-page selector parity all pass. Sensitive request/response tests demonstrate redaction and cache headers. Build/lint/typecheck green. Live Hevy parity remains explicitly unverified without credentials.

### Phase 2 — Must-have 1: deterministic demo and navigable product shell

- Add prominent “Try with demo data” linking directly to `/dashboard?demo=1`. Demo uses the same domain/metrics/components as imported data and requires neither Hevy nor provider keys. Distinguish demo throughout the product; exiting it does not destroy an existing Hevy session.
- Seed about 18 months of push/pull/legs history with stable IDs, realistic session times/sets, progressive overload, deloads, several plateaus, a three-week vacation, dated bodyweight, added/assisted bodyweight exercises, machine/cable metadata, and realistic noise. Inject seed/reference date; never use random generation or the wall clock implicitly. The public demo has a documented fixed reference date so goldens never drift; label its historical span.
- Add App Router pages `/dashboard`, `/exercises`, `/records`, `/coach` using a route group/shared layout/provider. Use actual links, maintain demo state on navigation, and give each page one job. Put progression/rep analysis on exercise surfaces; keep Overview focused on workload/consistency/muscles. Remove duplicated cards. Correct landing hero spacing while adding the demo action.
- Establish Playwright tests against demo mode, including direct links, reload, browser back/forward, switching source/signout, empty/error states, and 375 px navigation. Network assertions ensure demo never calls Hevy or a paid model by default.
- Gate: fixed-seed golden totals/PRs/streaks/trends and manual independent spot calculations agree; complete demo navigation works without secrets; desktop/mobile visual QA, keyboard checks, CI and production build pass. Demo detail links are added only as their corresponding features ship.

### Phase 3 — Must-have 2: global range and comparison

- Add 4w/12w/6m/1y/all/custom controls and compare toggle backed by validated URL query parameters. Preserve them across navigation, refresh, copied links, and browser history.
- Filter the shared dataset once per selection and feed every chart, card, coach context, and table from common selectors. Replace fixed chart/session windows. Date-range labels and empty states reflect the actual selection; show any all-history baseline or as-of streak exception explicitly.
- KPI cards show current values and previous-period absolute/percentage deltas with denominator/zero/no-data states. Partial current weeks are visually identified and excluded from full-week guidance comparisons.
- Gate: preset/custom boundary, DST/leap-date, invalid URL, zero-baseline, no-history, and previous-period tests; demo e2e verifies all chart tables/KPIs change together and URL/back/forward restore exactly. No refetch on range-only changes.

### Phase 4 — Must-have 3: exercise detail

- Implement `/exercises/[id]` for every normalized exercise, with search/sorting and stable identity in the index (remove the twelve-exercise cap).
- Include time-based e1RM/trend, 1–15 exact-rep PR table, volume per session, full set history, and typed PR timeline. Paginate long tables accessibly and retain links to source sessions.
- Add deterministic double-progression suggestions with configurable rep band/increment, goal-aware defaults, explicit input evidence, and reasoning. Imported Hevy and demo use identical logic.
- Gate: independently calculated rep records and session totals, historical baselines, ties, unavailable loads/high reps, estimator changes, machine labels, and suggestion boundary tests. E2E covers deep links, invalid IDs, range preservation, all tables, and mobile layout.

### Phase 5 — Must-have 4: workout drill-down

- Use volume-based heatmap intensity with a labeled kg-volume scale, exact tooltips, active/rest/unknown-volume distinctions, and a keyboard/table fallback. On a day with multiple sessions, show a session chooser rather than dropping any workout.
- Open a shareable internal `/workouts/[id]` route (optionally presented as a dialog with a full-page fallback), listing exercise links, every set/type, consistent volume, duration, and computed PRs against preceding history.
- Gate: multiple same-day sessions/local-midnight cases, totals equal metric-engine totals, keyboard focus/back behavior, and direct-link tests. Rest days and unavailable volume do not masquerade as training load. E2E at desktop and 375 px passes.

### Phase 6 — Must-have 5: muscle volume intelligence

- Compute weekly primary/secondary estimated hard sets and show completed-week averages plus current-week progress. Compare muscle-level totals against roughly 10–20 sets/week as a broad hypertrophy guideline, not an individualized prescription or a strength requirement. Attach a verified primary research reference and explain 0.5 secondary weighting as a heuristic.
- Flag proportion/absolute-volume imbalances with denominators, date interval, and caveats. Do not hardcode the reported Arms 27%/Legs 14%/Core 2%; those private values remain unverified.
- Draw original front/back anatomical SVG paths in-repo, with an original construction comment, muscle labels, a consistent weekly-set color legend, keyboard interaction, and an equivalent table. Aggregate or unknown muscle data must not imply anatomical precision it does not support.
- Gate: primary/secondary overlap, unknown/custom exercises, excluded warm-ups, missing effort, partial weeks, imbalance denominators, and body-map/table parity tests; responsive/keyboard/color-accessibility review passes.

### Phase 7 — Must-have 6: grounded coach

- Ask strength/hypertrophy/general goal and retain it in the session/settings. Replace free-form concatenation with a size-bounded structured context of metrics, data quality, evidence IDs, dates, counts, PRs, trend confidence, frequency, muscle volume, and imbalances. Explain provider data use before sending; omit identifiers and unnecessary biometrics.
- Rule-based insights work fully without any key and cite the same evidence. Missing evidence produces an honest insufficient-data response. Clearly distinguish rules, provider output, and unavailable/error states; do not call fallback a successful provider analysis.
- Choose one supported configured provider for the initial validated streaming path; retain others only when their adapters meet the same contract. Verify current official provider schema/streaming APIs when implementing. Validate structured insight/action/evidence output at runtime, reject unknown evidence IDs or unsupported numeric claims, and stream validated insight records. Buffer partial JSON before displaying a structured record; cancellation cleans up work.
- Apply deployment-safe shared rate limiting (not a module-local counter on Vercel), request/token bounds, per-session budgets, retryable errors, and abuse protection. Rule-only/demo mode does not require a remote limiter or provider. Any necessary external service and cost is documented, not silently assumed.
- Replace unsafe/unsupported nutrition promises with bounded, nonmedical general training guidance. Enforce no diagnosis, treatment, injury rehabilitation, medication, or medical advice in rules/prompts/output policy; avoid causal claims from a regression. The chat must accurately describe its available summary rather than claim full-history access.
- Gate: deterministic no-key demo tests, schema/evidence rejection, goal changes, unsupported claims, medical requests, provider timeout/429/invalid JSON, streaming cancellation, and limit tests. E2E mocks providers; an optional real-provider smoke test is separately labeled and never required for CI.

### Phase 8 — Must-have 7: weekly/yearly recap and sharing

- Compute weekly and yearly recap selectors: total effective-load volume, top lifts, new typed PRs, consistency, and most-improved comparable exercise with adequate baseline. Define calendar period/timezone, growth denominator, and first-observation/machine/bodyweight limitations. No eligible comparison yields “not enough data.”
- Reuse the existing `next/og` ImageResponse approach for genuine recap PNGs; one validated public recap view-model drives on-screen summary and image so numbers agree. Include Download PNG with working image response headers/filename.
- Demo recap URLs use reproducible dataset/period IDs. Personal public sharing is explicit opt-in: publish only the reviewed minimal recap snapshot under an unguessable ID with expiry/revocation in a durable store. No credentials, raw workouts, biometrics, or private-session-only links in OG URLs. Downloads/local private previews work without publishing. A durable public snapshot is necessary because social crawlers cannot access browser sessionStorage; do not pretend a private URL is shareable. If the deployment lacks the store, state that public sharing is unavailable and keep this feature incomplete until configured and verified.
- Gate: weekly/year boundaries, timezone consistency, independently checked recap numbers, real PNG content-type/dimensions, browser download, public crawler access without a session, expired/revoked IDs, opt-in privacy, and mobile share-page tests. No public personal snapshot is created during test runs without explicit fixture data.

### Phase 9 — Portfolio release gate

- Apply the shared spacing/type/tabular-number system, purposeful reduced-motion-aware transitions, and consistent skeleton/empty/error/retry states to every retained card. Lazy-load heavy charts/coach as useful; preserve exact-value tooltips and accessible tables.
- Run complete production demo e2e and accessibility checks at 375 px and desktop, including keyboard-only navigation and reduced motion. Run Lighthouse on production builds for landing and principal demo routes, targeting ≥90 in performance, accessibility, best practices, and SEO. Record actual scores and conditions; do not claim unmeasured targets. Investigate bundle size, contrast/focus, and route metadata failures.
- Rewrite recruiter-facing README: one-line pitch, live `?demo=1` link (once deployed), actual screenshots and a short captured GIF, finished feature list, Mermaid architecture, formulas/limitations, stack/run/test instructions, real CI badge, and tradeoffs. Include credential-proxy truth, stateless/private-vs-public-sharing boundaries, provenance, heuristic confidence, and internal API fragility. Resolve package license metadata.
- Gate: all must-haves demonstrably complete, clean build/typecheck/lint/unit/goldens/e2e/CI, screenshot/GIF artifacts checked, docs match behavior. Local implementation does not imply live deployment; verify the deployed demo separately when deployment access is available.

### Phase 10 — Stretch (only after release gate)

1. Accessible ⌘K exercise/range/coach command palette.
2. kg/lb display settings without changing canonical kg storage; English/German copy/date formatting.
3. CSV exports with formula-injection protection and a printable report/PDF with the same metric selectors.
4. Preview a suggested routine, then send it through the verified `POST /v1/routines` contract in API-key mode. Test exact payload/IDs and errors; require an explicit user action to write to Hevy. The audit itself does not authorize creating routines in a real account.

## Baseline verification and remaining uncertainty

| Check | Result on 2026-10-22 |
| --- | --- |
| Working tree before audit | Clean. |
| `tsc --noEmit --incremental false` | Passed with existing strict configuration. |
| `npm run build` | Passed on local Node 26.12.1; Next 14.2.35. `/dashboard` first-load JS reported 215 kB. Edge OG route emitted an informational static-generation warning. This does not prove support on the old Node 18 path in `.claude/launch.json`. |
| `CI=1 npm run lint </dev/null` | Failed/exit 1: no ESLint configuration; Next asks interactive setup. The successful build is not evidence that a real lint gate ran. |
| Existing tests/CI | Absent; no Vitest/Playwright packages, test scripts, or workflow. |
| Focused in-memory execution of existing analytics | One session this week + one last week → streak 0; 60 kg × 20 → 100 kg e1RM; unloaded Pull Up → zero volume/e1RM. Fixtures ran without changing repository code. |
| Live landing inspection | Inspected at 1280×800, 1440×1000, and 375×812 through the collaborative browser. Hero spacing findings above; no horizontal page overflow in inspected sizes. Dashboard visual/runtime QA was not possible without an account or demo. |
| Dependency audit | 26 findings noted above; applicability/remediation remains to be assessed. |
| Hevy official documentation | Pagination, events, templates, measurements, and routine creation verified read-only. Real response parity, internal login acceptance, assistance sign convention, profile field availability, and rate ceilings remain unverified. |
| Lighthouse, provider calls, public sharing, deployment | Not measured/exercised in Phase 0. No API keys supplied; no public snapshot or external write created. |

The implementation should begin with Phase 1. The next new feature is the finished deterministic demo in Phase 2; keep the must-have feature order intact thereafter.

## Execution log

### Phase 1 — implemented

- Added a pure `lib/metrics/` engine with explicit clock/timezone and unified estimates, effective-load volume, records, frequency, streaks, regression, secondary-muscle accounting, and progression suggestions. Existing cards use a compatibility facade over the engine.
- Added Zod validation, template/measurement enrichment, bounded sequential pagination, incremental event reconciliation, timeouts/backoff, and explicit no-store policies. Internal assistance remains unavailable until source semantics can be verified; demo assistance will have an explicit known convention.
- Corrected credential proxy copy, made API key the default, removed refresh-token persistence and reCAPTCHA reuse, sanitized failures, and added production shared request protection. See SECURITY.md.
- Upgraded Next 14 to patched 15.5.28 without changing frameworks. Remaining dependency advisories are tracked for release review; no force upgrade was used.
- Added noninteractive lint, strict typecheck, Vitest, Node 22 declaration, and PR CI. Initial verification: 47 unit/integration tests passed, including real numeric fixtures and mocked upstream failures. Production build results are recorded with the phase commit.

### Phase 2 — implemented

- Added a fixed-seed 252-session demo (18 months, 15 lifts, deloads, plateaus, a 3-week vacation, dated bodyweight, and known synthetic assistance semantics). Golden totals cover 3,630 working sets, 1,710,616 kg rounded volume, 670 typed improvement records, and a 43-week streak; a first-session bench fixture is also hand-checked.
- Added independent routes, shared per-tab normalized dataset/cache, safe session loading/signout, settings, refined hero/demo entry, and responsive product shell. No Hevy or provider calls are required for demo exploration.
- Removed duplicated progression/rep-range surfaces from Overview. All retained charts have exact-value tables and reduced-motion behavior.
- Verification: strict typecheck/lint/unit tests and production build passed; 4 Playwright cases passed on desktop and 375 px, checking demo entry, no credential/provider calls, navigation/history/reload, tables, and overflow. Collaborative-browser review completed on desktop and mobile.

### Phase 3 — implemented

- Added URL-backed 4w/12w/6m/1y/all/custom ranges, timezone support, and previous-period comparison with equal calendar-day spans. Every retained chart, table, record selector, and coaching summary uses the same filtered dataset; no fetch occurs for range changes.
- Streak/trend clocks respect the selected period end. Comparison accounts for missing prior history and zero denominators. All-time comparison is explicitly disabled.
- Verification: 51 unit/integration/golden tests passed; strict typecheck, lint and production build passed. Eight desktop/mobile e2e cases cover custom/invalid ranges, shared URLs, global totals, comparison, reload, and browser history.

### Phase 4 — implemented

- Added stable `/exercises/[id]` detail routes, with raw time-scale e1RM/rolling mean, session volume, 1–15 exact-rep records, typed PR timeline, and full set history including warm-ups. Unknown exercises/range gaps have recoverable states.
- Added goal-aware double progression with adjustable load increments and evidence/reasoning. Mixed prescriptions retain their actual rep counts rather than being mislabeled as identical sets.
- Verification: strict typecheck/lint, 51 unit/golden tests, and production build passed. Ten desktop/mobile e2e cases now cover exercise navigation, rep table completeness, set history, formula settings, and invalid IDs in addition to existing flows.

### Phase 5 — implemented; Overview expanded following product feedback

- Added a volume-intensity calendar with exact-value labels, keyboard links, multiple-session selection, and an accessible table. Added `/workouts/[id]` with every exercise/set, working volume, duration, and computed PRs; exercise histories link back to source workouts.
- Restored the rich Overview requested during implementation: six KPIs, lift progression, weekly muscle sets, rep ranges, duration, start times, recent PRs, strength signals, workload, consistency, muscle split, calendar, and recent sessions. The exercise index remains focused; deeper analysis lives on detail pages. This supersedes the earlier plan's narrower Overview scope.
- Verification: 52 unit/integration/golden tests, typecheck, lint, production build and 12 desktop/mobile e2e cases passed, including keyboard calendar → workout → exercise navigation and cross-aggregate workout totals. Recharts remains lazy-loaded to avoid adding it to every page's initial bundle.
