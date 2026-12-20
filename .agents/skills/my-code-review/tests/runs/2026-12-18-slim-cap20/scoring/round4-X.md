## Important
- src/Notifications.cs:13 — [A] CONFIRMED — Retry loop `attempt <= 3` runs 4 attempts, exceeding the spec's 3 attempts total.
Scenario: provider fails every time -> 4 sends instead of 3. Fix: loop `attempt < 3` and rethrow when `attempt == 2`.
- src/Notifications.cs:21 — [A] CONFIRMED — `catch (Exception)` also catches cancellation and retries it.
Scenario: `ct` is cancelled and the provider throws `OperationCanceledException` -> the loop retries the cancelled send up to 3 more times instead of stopping. Fix: rethrow `OperationCanceledException` (or filter `when (!ct.IsCancellationRequested)`) before the retry path.
- src/Notifications.cs:30 — [A] CONFIRMED — `hour > 22` excludes 22:00 from quiet hours 22:00-08:00.
Scenario: push sent at 22:30 -> `IsQuietHour(22)` is false and the notification goes out during quiet hours. Fix: `hour >= 22 || hour < 8`.
- src/Notifications.cs:35 — [C] CONFIRMED — `Unsubscribe` clears only `EmailOptIn`, leaving `PushOptIn` true, violating "unsubscribing stops all channels".
Scenario: user unsubscribes -> push notifications keep arriving. Fix: set both `EmailOptIn = false` and `PushOptIn = false`.
- src/Notifications.cs:64 — [C] PLAUSIBLE — No send path checks opt-in flags (`SendToAllAsync` here; also `SendWithRetryAsync`:17 and `SendWelcomeAsync`:45), so an unsubscribed user in the list is still sent to unless every caller pre-filters, which nothing in scope shows.
Scenario: `users` contains a user with `EmailOptIn = false` -> they receive the notification anyway. Fix: skip users whose relevant opt-in is false in the send methods, or document and enforce caller filtering. Confirm by checking callers outside this scope.
- src/Notifications.cs:43 — [D] CONFIRMED — `async void SendWelcomeAsync` cannot be awaited and its exceptions are unobservable; it also violates the project rule "All async methods must accept a CancellationToken parameter."
Scenario: provider throws -> caller has already continued, the failure crashes or vanishes, and there is no token to cancel with. Fix: `public async Task SendWelcomeAsync(User user, CancellationToken ct)` and pass `ct` through.
- src/Notifications.cs:51 — [D] CONFIRMED — Empty catch swallows save failures, violating the project rule "Never swallow exceptions with an empty catch block; log or rethrow."; `n.Sent = true` then runs regardless, and because it is set after `Db.Save(n)`, even a successful save persists `Sent = false`.
Scenario: `Db.Save` throws -> error is hidden, in-memory notification claims sent, stored copy says unsent (or vice versa on success). Fix: set `Sent = true` only after provider acceptance and before saving; log or rethrow save failures instead of swallowing them.
- src/Notifications.cs:62 — [A] CONFIRMED — `SendToAllAsync` aborts on the first failure, leaving later users unsent while earlier users already received it, and `n.Sent` stays false.
Scenario: user 2 of 5 throws -> users 3-5 get nothing, user 1 already got it, and a retry of the whole batch duplicates user 1. Fix: catch per recipient, record per-user outcomes, and continue with the rest.
- src/Sender.cs:15 — [C] PLAUSIBLE — `RetryingSender` ignores its injected `_inner` and sends via the mutable static `SenderRegistry.Current`.
Scenario: `Current` is unset -> `NullReferenceException`; `Current` is this same `RetryingSender` -> unbounded self-recursion; `Current` is some other sender -> mail goes through the wrong channel. Fix: call `_inner.SendAsync(to, body, ct)`. Confirm by checking how `SenderRegistry.Current` is assigned at startup.
- src/Sender.cs:13 — [A] CONFIRMED — Despite its name, `RetryingSender.SendAsync` makes exactly one attempt with no retry.
Scenario: transient SMTP failure -> exception propagates immediately instead of being retried up to 3 attempts total per spec. Fix: add a bounded retry loop around the inner send.
- src/notifications-client.ts:7 — [A] CONFIRMED — `hour <= 8` treats 08:00-08:59 as quiet, but quiet hours end at 08:00; it also disagrees with the C# check.
Scenario: push at 08:30 -> `isQuietHour(8)` is true and the notification is wrongly suppressed. Fix: `hour >= 22 || hour < 8`.
- src/notifications-client.ts:16 — [D] CONFIRMED — `fetch` result is never checked with `res.ok`, so HTTP errors resolve as success and never reach the retry path.
Scenario: server returns 500 -> promise resolves, caller believes the notification was sent, no retry happens. Fix: `if (!res.ok) throw new Error(...)` so failures enter the retry path.
- src/notifications-client.ts:18 — [A] CONFIRMED — Retry is unbounded: every failure schedules another attempt forever, exceeding the spec's 3 attempts total.
Scenario: endpoint stays down -> client retries every second indefinitely, hammering the server. Fix: track attempts and stop after 3 total.
- src/notifications-client.ts:18 — [D] CONFIRMED — The retry is a floating promise inside `setTimeout`; the returned promise resolves as soon as the first attempt fails, before any retry outcome is known.
Scenario: caller `await`s `sendWithRetry` and reports success while the retry is still pending or later fails unobserved. Fix: loop with `await` and a delay inside the async function so the returned promise settles only on final success or failure.
- src/notifications-client.ts:3 — [E] CONFIRMED — TS `User` requires `pushEndpoint: string`, but the C# `User` (src/Notifications.cs:6) serializes only `Email`, `EmailOptIn`, `PushOptIn` — no push endpoint field exists on the server side.
Scenario: a user object from the C# API reaches `subscribePush` -> `user.pushEndpoint` is `undefined` and `.toUpperCase()` at line 23 throws. Fix: add the endpoint field to the C# DTO (and populate it), or make the TS field optional and narrow before use.
- src/notifications-client.ts:23 — [A] PLAUSIBLE — `subscribePush` uppercases the push endpoint, corrupting any case-sensitive path or token in the URL.
Scenario: endpoint `https://push.example/AbC123` becomes `HTTPS://PUSH.EXAMPLE/ABC123` -> subscription points at a wrong/invalid endpoint. Fix: return/store `user.pushEndpoint` unchanged. Confirm by checking whether issued endpoints contain case-sensitive segments.
- src/notifications-client.ts:2 — [E] PLAUSIBLE — TS expects camelCase `email`, but the C# field is `Email` (src/Notifications.cs:6) and no serializer configuration is in scope to guarantee camelCasing.
Scenario: default `System.Text.Json` serialization sends `{"Email": ...}` -> `user.email` is `undefined` and the POST body omits the address. Fix: pin the contract with explicit JSON property names on both sides. Confirm by checking the API's serializer options.

## Nit
- src/notifications-client.ts:11 — [A] CONFIRMED — String-pattern `replace` substitutes only the first `{name}`, unlike C# `Replace` which replaces all occurrences.
Scenario: template `"Hi {name}, welcome {name}"` -> second placeholder is sent literally. Fix: use `replaceAll("{name}", name)`.
- src/Notifications.cs:57 — [D] PLAUSIBLE — `SameEmail` compares via culture-sensitive `ToLower()` (same trap at `Render`:40 with `ToUpper()`), so results vary by server locale.
Scenario: under a Turkish locale, `I`/`i` casing folds differently and equal addresses compare unequal (or a rendered name is mangled). Fix: use `string.Equals(a, b, StringComparison.OrdinalIgnoreCase)` and `ToUpperInvariant()` where casing is intended. Confirm by checking the deployment culture.
- src/notifications-client.ts:16 — [D] PLAUSIBLE — JSON body is posted without a `Content-Type: application/json` header, so it defaults to `text/plain`.
Scenario: a strict API (e.g. ASP.NET `[FromBody]`) rejects the request with 415 even though the payload is valid JSON. Fix: add `headers: { "Content-Type": "application/json" }`. Confirm by checking the endpoint's content-type requirements.

## Pre-existing
(none)

Total: 20 findings (14 CONFIRMED, 6 PLAUSIBLE); could not check: no diff/base was provided so deleted-behavior pass B had nothing to audit, and `Provider`, `Db`, `Smtp`, callers, registry setup, and serializer configuration are outside the provided scope.
