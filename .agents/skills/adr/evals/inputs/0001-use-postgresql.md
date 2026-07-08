---
status: accepted
date: 2026-07-01
decision-makers: [me]
---

# Use PostgreSQL as Primary Database

## Context and Problem Statement

We are building a new SaaS platform that needs to store structured business data (users, organizations, billing records, audit logs). The data has strong relational constraints and requires ACID compliance. We need to choose a primary database technology.

## Decision Drivers

* Strong consistency and ACID transaction support required for billing and audit
* Complex relational queries (joins across users, orgs, subscriptions)
* Operational maturity and managed cloud offering
* Team familiarity with SQL and relational modeling

## Considered Options

* PostgreSQL
* MySQL
* Amazon Aurora (MySQL-compatible)

## Decision Outcome

Chosen option: "PostgreSQL", because it offers the best balance of ACID compliance, advanced SQL features (CTEs, window functions, JSONB for semi-structured data), and mature managed offerings on all major cloud providers.

### Consequences

* Good, because PostgreSQL's JSONB allows flexible schema evolution without sacrificing relational integrity
* Good, because strong community and extensive extension ecosystem (PostGIS, pgvector)
* Bad, because read scalability requires more effort than some NoSQL alternatives (need to set up streaming replicas or connection pooling)
* Bad, because teams coming from MySQL need to adapt to PostgreSQL-specific syntax and tooling

### Confirmation

All data access layers must use transactions for write operations. Confirmed during code review.
