# ADR Status Lifecycle

```
                  ┌─────────┐
                  │ Proposed │
                  └────┬─────┘
                       │
                ┌──────┴──────┐
                ▼             ▼
            ┌─────────┐   ┌──────────┐
            │ Accepted│   │ Rejected │
            └────┬────┘   └──────────┘
                 │
                 ▼
            ┌────────────┐
            │ Deprecated │
            └──────┬─────┘
                   │
                   ▼
            ┌─────────────────────┐
            │ Superseded by ADR-X │
            └─────────────────────┘
```

## Rules

- **Proposed**: Initial state for any new ADR.
- **Accepted**: Decision has been agreed upon by stakeholders.
- **Rejected**: Decision was considered but explicitly not chosen.
- **Deprecated**: Decision is no longer recommended but no direct replacement exists.
- **Superseded**: Decision has been replaced by another ADR. MUST include `superseded by ADR-NNNN` with a valid ADR number.

## Constraints

- Transitions are forward-only. No reverting to earlier states.
- When superseding, the new ADR SHOULD include a `supersedes: ADR-NNNN` line in its frontmatter.
- `Rejected` ADRs are kept for audit trail; they document that an option was considered and consciously set aside.
