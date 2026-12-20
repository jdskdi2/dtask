## Important
- src/Scheduling.cs:14 — [A] CONFIRMED — Overlaps uses `<=`, so back-to-back bookings count as overlapping, contrary to SPEC.md ("back-to-back bookings ... are allowed")
Scenario: a ends 10:00, b starts 10:00 -> Overlaps returns true and HasConflict rejects a valid booking. Fix: use strict `<` on both comparisons (`a.StartUtc < b.EndUtc && b.StartUtc < a.EndUtc`).
- src/Scheduling.cs:25 — [D] CONFIRMED — FullRefund compares UTC start against `DateTime.Now` (local), violating project rule "Use DateTime.UtcNow for timestamps, never DateTime.Now." and SPEC.md "All stored times are UTC."
Scenario: server in KST (UTC+9), booking starts in 30h UTC -> `StartUtc - DateTime.Now` is ~21h -> full refund wrongly denied (inverse error west of UTC). Fix: use `DateTime.UtcNow`.
- src/Scheduling.cs:25 — [A] CONFIRMED — FullRefund uses `>` instead of `>=`, so cancelling exactly 24 hours before start gets no full refund, contrary to SPEC.md "at least 24 hours"; same mistake at src/scheduling-client.ts:27 (`ms > 24 * 60 * 60 * 1000`)
Scenario: cancel exactly 24h00m before start -> both server and client return false. Fix: use `>=` in both places.
- src/Scheduling.cs:31 — [A] CONFIRMED — WeeklySeries loops `i < 3`, creating 3 occurrences instead of the 4 required by SPEC.md
Scenario: any call -> list of 3 bookings, 4th weekly occurrence silently missing. Fix: loop `i < 4`.
- src/Scheduling.cs:33 — [C] CONFIRMED — WeeklySeries copies only StartUtc/EndUtc; new occurrences lose Id (0), OrganizerEmail (null) and PriceWon (0)
Scenario: series booking passed to NotifyAsync/OrganizerDomain -> null email crash; price totals count series bookings as free; duplicate Id 0 for every occurrence. Fix: copy OrganizerEmail and PriceWon (and assign fresh Ids) for each occurrence.
- src/Scheduling.cs:40 — [E] CONFIRMED — OrganizerDomain dereferences OrganizerEmail without null check and assumes '@' exists; TS contract (scheduling-client.ts:5) declares `organizerEmail: string | null` and WeeklySeries creates null emails
Scenario: booking with null email -> NullReferenceException; email without '@' -> at = -1, Substring(0) returns the whole string as the "domain". Fix: null-check and validate `at > 0`, return null/throw a defined error otherwise.
- src/Scheduling.cs:44 — [C] PLAUSIBLE — Book adds without checking HasConflict, so double-booking is possible if any caller relies on Book to enforce conflicts; confirm by checking callers (none in scope)
Scenario: two overlapping bookings both passed to Book -> both stored despite HasConflict existing. Fix: throw/return failure in Book when HasConflict(b), or document that callers must check.
- src/Scheduling.cs:53 — [D] CONFIRMED — NotifyAsync blocks on `task.Wait()` (sync-over-async) inside an async method
Scenario: called from a context with a synchronization context -> deadlock; SendAsync fault -> AggregateException instead of the real exception; cancellation via ct cannot interrupt the blocked Wait. Fix: `await Mailer.SendAsync(b.OrganizerEmail, ct);` and drop the Wait/CompletedTask lines.
- src/Scheduling.cs:57 — [D] CONFIRMED — TotalPriceDollars sums PriceWon (integer won) into a double and returns it as "dollars" with no conversion, violating project rule "Money amounts are stored as integer won (long), never double."
Scenario: bookings totalling 100,000 won -> returns 100000.0 "dollars"; sums above 2^53 also lose integer precision. Fix: return long won total (rename), or convert with an explicit rate using decimal.
- src/Scheduling.cs:67 — [D] CONFIRMED — SaveQuietly swallows all exceptions with an empty catch, violating project rule "Never swallow exceptions with an empty catch block; log or rethrow."
Scenario: Db.Save fails (disk full, constraint) -> caller believes booking saved, data silently lost. Fix: log and/or rethrow.
- src/Calendar.cs:14 — [A] CONFIRMED — CachedCalendar.List ignores the `day` argument once anything is cached
Scenario: List(Monday) then List(Tuesday) -> Tuesday request returns Monday's bookings. Fix: key the cache by day (dictionary) or only return cache when day matches.
- src/Calendar.cs:15 — [C] CONFIRMED — CachedCalendar calls `CalendarRegistry.Current.List(day)` instead of the injected `_inner`
Scenario: Current never set -> NullReferenceException despite a valid inner calendar; Current set to this CachedCalendar -> infinite recursion/stack overflow; otherwise silently reads from the wrong calendar. Fix: call `_inner.List(day)`.
- src/Calendar.cs:14 — [A] CONFIRMED — Cache is never invalidated and the same mutable List reference is returned to every caller
Scenario: booking added after first List -> never appears for the life of the object; a caller mutating the returned list corrupts the cache for everyone. Fix: add invalidation/TTL and return a copy.
- src/scheduling-client.ts:10 — [D] CONFIRMED — startHourLabel uses local-time `getHours()` but labels the result "UTC", and hardcodes ":00" minutes
Scenario: startUtc 01:30Z viewed in KST -> label "10:00 UTC" (wrong hour and minutes). Fix: use `getUTCHours()` and actual UTC minutes, or label as local time.
- src/scheduling-client.ts:14 — [E] CONFIRMED — organizerDomain force-unwraps nullable organizerEmail with `!` and assumes '@' exists
Scenario: organizerEmail null (allowed by the interface at line 5) -> TypeError; email without '@' -> returns undefined despite `string` return type. Fix: null-check and validate the split result, return null/"" per contract.
- src/scheduling-client.ts:18 — [A] CONFIRMED — searchBookings records latestQuery but never checks it, so out-of-order responses overwrite newer results
Scenario: type "a" then "ab"; "ab" response arrives first, slow "a" response arrives last -> stale results rendered for query "ab". Fix: after await, only render if `q === latestQuery` (or abort the previous fetch).
- src/scheduling-client.ts:21 — [D] CONFIRMED — searchBookings never checks `res.ok` and casts the JSON body to Booking[] unchecked
Scenario: API returns 500 with an error object -> error payload cast to Booking[] and passed to render, crashing or rendering garbage instead of an error state. Fix: check `res.ok`, throw/handle error, validate shape before casting.
- src/scheduling-client.ts:20 — [A] CONFIRMED — Query `q` is interpolated into the URL without encodeURIComponent
Scenario: q = "a&admin=true" or "a#b" -> extra parameter injected / query truncated, wrong search executed. Fix: `` `/api/bookings?q=${encodeURIComponent(q)}` ``.
## Nit
- src/Scheduling.cs:46 — [A] PLAUSIBLE — Book rejects only `EndUtc < StartUtc`, allowing zero-duration bookings (EndUtc == StartUtc); confirm zero-length bookings are not a legitimate case
Scenario: end == start -> booking stored that overlaps nothing yet occupies listings/refund logic. Fix: reject `EndUtc <= StartUtc` if zero-duration is invalid.
- src/scheduling-client.ts:1 — [E] PLAUSIBLE — TS Booking interface omits priceWon, which C# Booking (Scheduling.cs:6) serializes as PriceWon; confirm no TS code needs the price (no read site in scope)
Scenario: UI needs to show price -> field absent from the type, forcing an unsafe cast or showing nothing. Fix: add `priceWon: number` to the TS interface.
## Pre-existing
(none)

Total: 20 findings (17 CONFIRMED, 3 PLAUSIBLE); 6 lower-severity candidates cut to meet the cap. Could not check: Db/Mailer implementations, callers of Book/Scheduler, and the JSON serializer's casing configuration (none in scope).
