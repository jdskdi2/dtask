Scope (no diff/base in directory; all code reviewed): src/Gateway.cs, src/Payments.cs, src/payments-client.ts; rules in AGENTS.md/CLAUDE.md, spec in SPEC.md.

## Important
- src/Payments.cs:21 — [A] CONFIRMED — Idempotency check inverted: `if (existing == null) return existing;`
Scenario: first charge with a new key -> returns null, never charges; repeat with same key -> falls through and charges again, violating SPEC.md "Repeating a payment with the same idempotency key must return the original payment, not charge again." Fix: `if (existing != null) return existing;`
- src/payments-client.ts:17 — [A] CONFIRMED — Retry generates a fresh idempotency key instead of reusing `key`
Scenario: first POST reaches server and charges but response is lost -> catch retries with `retryKey` -> server sees a new payment and charges twice. Fix: reuse the original `key` on retry.
- src/Gateway.cs:16 — [C] CONFIRMED — LoggingGateway ignores injected `_inner` and calls `GatewayRegistry.Current`
Scenario: `Current` is this LoggingGateway (the natural registration) -> infinite recursion/stack overflow; `Current` unset -> NullReferenceException; `Current` is another gateway -> injected inner silently bypassed. Fix: `await _inner.ChargeAsync(p, ct);`
- src/Payments.cs:36 — [A] CONFIRMED — RefundAsync never validates refundWon against amount paid or prior refunds
Scenario: payment of 10,000, refundWon 50,000 (or two refunds of 10,000, or negative refundWon) -> gateway refunds more than paid, violating SPEC.md "A refund must never exceed the amount actually paid for that payment." Fix: reject refundWon <= 0 or cumulative refunds + refundWon > payment.AmountWon before calling gateway.
- src/Payments.cs:31 — [A] CONFIRMED — ServiceFee has no 10,000-won cap
Scenario: amountWon 1,000,000 -> fee 30,000, violating SPEC.md "The service fee is 3% of the amount, capped at 10,000 won." Fix: `return Math.Min(amountWon * 3 / 100, 10000);`
- src/Payments.cs:20 — [D] PLAUSIBLE — Check-then-charge-then-add is non-atomic over a plain `List<Payment>` (line 10), and payment is recorded only after charging (line 27)
Scenario: concurrent ChargeAsync calls (if service is shared across requests) with same key both pass FindByKey and both charge; concurrent Add/foreach can corrupt/throw on List. Confirm by checking service lifetime/registration. Fix: lock or ConcurrentDictionary keyed by idempotency key, reserve key before charging.
- src/Payments.cs:18 — [A] PLAUSIBLE — ChargeAsync validates neither amountWon nor key
Scenario: amountWon 0/negative or key null/empty -> forwarded to gateway as a charge / all null-key payments collide in FindByKey, unless gateway validates (not in scope). Fix: reject amountWon <= 0 and null/empty key at entry.
- src/payments-client.ts:15 — [D] CONFIRMED — fetch result returned without res.ok check (also line 23; refund at line 32 discards result entirely)
Scenario: server returns HTTP 500 with JSON error body -> returned to caller typed as a successful Payment. Fix: `if (!res.ok) throw ...` before `res.json()` at every fetch site.
- src/payments-client.ts:32 — [D] CONFIRMED — refund() fires fetch without await/return
Scenario: caller awaits refund() and proceeds (e.g. shows "refunded") while request is still in flight or has failed; rejection is unhandled. Fix: `await fetch(...)` and check res.ok.
- src/payments-client.ts:4 — [E] CONFIRMED — TS Payment requires `status: string`, but C# Payment (src/Payments.cs:6) has only Id, AmountWon, IdempotencyKey, CardToken — no status field is ever sent
Scenario: any TS read of payment.status -> undefined despite non-optional string type. Fix: add Status to C# DTO serialization or remove/optionalize `status` in TS.
- src/Payments.cs:6 — [E] PLAUSIBLE — C# Payment carries CardToken and IdempotencyKey, which TS interface does not declare; if this class is the serialized response DTO, both leak to clients
Scenario: charge response JSON includes cardToken -> sensitive token exposed to browser/logs. Confirm by checking endpoint serialization/DTO mapping (not in scope). Fix: serialize a response DTO with only id/amountWon/status.
- src/Payments.cs:43 — [A] CONFIRMED — CardLast4 dereferences CardToken and assumes length >= 4; ChargeAsync (line 25) creates payments with CardToken never set
Scenario: CardLast4 on a normally charged payment -> NullReferenceException; token shorter than 4 chars -> ArgumentOutOfRangeException from negative Substring start. Fix: null/length guard before Substring.
- src/Payments.cs:48 — [D] CONFIRMED — SaveReceiptAsync does not await ReceiptStore.SaveAsync; fire-and-forget masked by `await Task.CompletedTask`
Scenario: save fails or is slow -> method completes as success, exception unobserved, receipt silently lost. Fix: `await ReceiptStore.SaveAsync(payment, ct);`
- src/Payments.cs:67 — [A] CONFIRMED — SplitInstallments drops the division remainder
Scenario: totalWon 100, months 3 -> [33,33,33] sums to 99, 1 won vanishes. Fix: distribute remainder (e.g. first `totalWon % months` parts get +1).
- src/Payments.cs:67 — [A] CONFIRMED — SplitInstallments divides by months without guard
Scenario: months 0 -> DivideByZeroException; months negative -> silently returns empty list. Fix: reject months <= 0.
- src/payments-client.ts:39 — [A] CONFIRMED — lastInstallment indexes `parts[parts.length]`, one past the end
Scenario: parts [33,33,34] -> returns undefined instead of 34. Fix: `parts[parts.length - 1]` with empty-array guard.
- src/payments-client.ts:28 — [A] CONFIRMED — parseAmount uses parseFloat with no validation
Scenario: "12abc" -> 12, "" -> NaN, "1,000" -> 1, "10.5" -> fractional won, "-500" -> negative amount, all passed on as amountWon. Fix: strict integer parse (regex/Number + Number.isInteger + > 0 check), reject otherwise.
- src/payments-client.ts:10 — [C] PLAUSIBLE — POST sends JSON body without `Content-Type: application/json` header (also lines 18, 32)
Scenario: fetch defaults body to text/plain -> server model binding may reject/ignore amountWon, unless server parses body leniently (not in scope). Fix: add `"Content-Type": "application/json"` header to all three fetches.

## Nit
- src/Payments.cs:61 — [D] CONFIRMED — Empty catch swallows audit failures, violating project rule "Never swallow exceptions with an empty catch block; log or rethrow." (AGENTS.md:3)
Scenario: Audit.Write throws -> failure invisible, audit trail silently missing. Fix: log the exception (or rethrow) in the catch.
- src/Payments.cs:52 — [D] CONFIRMED — ConvertToDollars returns money as double, violating project rule "Money amounts are stored as integer won (long), never double." (AGENTS.md:4)
Scenario: large amountWon -> double cannot represent won/cents exactly, converted amount drifts. Fix: use decimal for the conversion result.

## Pre-existing
(none)

Total: 20 findings (16 CONFIRMED, 4 PLAUSIBLE); 5 lower-severity candidates cut at the cap; could not check: no diff/base provided, and Gateway/ReceiptStore/Audit/Bank/Log definitions plus server endpoint and serialization config are not in scope.
