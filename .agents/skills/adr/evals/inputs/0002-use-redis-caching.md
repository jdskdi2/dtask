---
status: proposed
date: 2026-07-05
decision-makers: [me]
---

# Use Redis for Session Caching and Rate Limiting

## Context and Problem Statement

The application needs a fast, in-memory data store for session caching and API rate limiting. The primary database (PostgreSQL, ADR-0001) is too slow for sub-millisecond lookups required by these use cases.

## Decision Drivers

* Sub-millisecond read latency for session validation on every request
* Built-in TTL/expiry for automatic cache invalidation
* Atomic increment operations for rate limiting counters
* Simple operational footprint — prefer managed service over self-hosted

## Considered Options

* Redis
* Memcached
* In-process memory (application cache)

## Decision Outcome

Chosen option: "Redis", because it provides the required data structures (sorted sets for rate limiting, hashes for sessions), built-in TTL, and partitioning support. Managed Redis (ElastiCache) reduces operational burden.

### Consequences

* Good, because Redis data structures (sorted sets, hyperloglog) support future use cases like leaderboards and analytics
* Good, because persistence and replication options provide better durability than Memcached
* Bad, because adds a new infrastructure dependency beyond PostgreSQL
* Bad, because cache invalidation strategy must be carefully designed to avoid stale data

### Confirmation

Caching layer must be behind a service abstraction so implementation can be swapped if needed. Rate limiting logic must be covered by integration tests.
