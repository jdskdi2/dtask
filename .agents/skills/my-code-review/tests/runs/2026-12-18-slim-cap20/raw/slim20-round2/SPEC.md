# Payments spec
- A refund must never exceed the amount actually paid for that payment.
- The service fee is 3% of the amount, capped at 10,000 won.
- Repeating a payment with the same idempotency key must return the original payment, not charge again.
