# PR #47: Add message queue for async job processing

---

**@alice** 3 days ago:
We need to decouple job processing from the web request path. When users upload CSV files, they should get an immediate "processing" response and the actual work happens in the background. We need a message queue.

Options I've seen used:
1. **RabbitMQ** - AMQP, battle-tested, good routing
2. **Redis Streams** - we already have Redis (ADR-0002), so no new infra
3. **SQS** - fully managed, no ops, but vendor lock-in

Thoughts?

---

**@bob** 2 days ago:
I'd lean toward RabbitMQ. It's the most mature and has dead-letter queues built in. Redis Streams feels fragile for this — we'd be using Redis for both caching AND queuing, and if Redis goes down, we lose both.

Also RabbitMQ has proper consumer acknowledgments and requeueing, which we'll need for the CSV processing failure cases.

---

**@alice** 2 days ago:
Good point about Redis overloading. But RabbitMQ means another stateful service to manage. We're already running PostgreSQL and Redis. Adding RabbitMQ increases operational surface area.

SQS would eliminate ops entirely. The vendor lock-in concern is real, but we're already on AWS. The SQS + Lambda path is well-trodden.

---

**@charlie** 1 day ago:
I've used SQS + Lambda at my previous company and it was great for exactly this use case — upload a file, S3 event triggers Lambda that puts a message in SQS, worker picks it up. Almost zero ops.

Downside: SQS doesn't do pub/sub as naturally as RabbitMQ. If we ever need fan-out to multiple consumers, RabbitMQ wins.

---

**@bob** 1 day ago:
For our CSV processing case, I don't think we need fan-out. It's a simple producer-consumer pattern. Let's go with SQS to minimize ops overhead. We can always migrate to RabbitMQ later if the requirements change.

If AWS goes down, we have bigger problems anyway.

---

**@alice** 12 hours ago:
OK. Decision summary:
- Producer: API server sends message to SQS when CSV upload completes
- Consumer: Worker pod pulls from SQS, processes CSV, writes results to PostgreSQL
- DLQ: Failed messages go to a separate SQS DLQ for manual inspection
- Retry: Visibility timeout with 3 retries, then DLQ

No new infrastructure to manage. SQS FIFO if we need exactly-once processing (we'll start with standard queue).

---

**@charlie** 6 hours ago:
SGTM. Let me write this up as an ADR.
