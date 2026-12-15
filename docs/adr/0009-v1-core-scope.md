---
status: accepted
date: 2026-12-16
decision-makers: [Doo]
---

# v1 코어 범위 선언

## Context and Problem Statement

Half of the P0 requirements are still incomplete, while surfaces outside the P0 core shipped first. Those surfaces include `GitHubStats` with a `gh` shell call, the `github` and `localDir` project fields, and horizontal project tabs on the Dashboard. Without a v1 definition, every new surface extends the finish line. Issue #11 asks the owner to decide what v1 keeps and what moves to v2.

## Decision Drivers

* Finish a usable core before adding write surfaces
* Keep the markdown store and the CLI and TUI CRUD paths stable
* Record the horizontal project tabs as the shipped shape, because the spec now describes them

## Considered Options

* **Declare a small v1 core (proposed)** — P0 CRUD, search, and read-only display of milestone, risk, and subtask data
* **Keep the full P0/P1/P2 surface as v1** — no surface is deferred
* **Remove out-of-core surfaces now** — delete `GitHubStats` and the `github`/`localDir` fields in this change

## Decision Outcome

Chosen option: "Declare a small v1 core" (Option A). Ratified by the owner (Doo) on 2026-12-16.

- v1 core: P0 CRUD, search, and read-only display of milestone, risk, and subtask data.
- Deferred to v2: `GitHubStats` plus the `github` and `localDir` fields, the FR-05/06/07 write paths, and other P1/P2 write surfaces. Deferred surfaces keep their current code until a separate v2 keep/gate/delete decision; v1 makes no scope guarantee for them.
- Horizontal project tabs: recorded as the implemented Dashboard shape. The spec was aligned to them under #7. Do not revert them.

At proposal time implementation was held: that change did not delete `GitHubStats` or the `github`/`localDir` fields. Its only code change was a shell injection fix in `GitHubStats.tsx`. It replaces string-interpolated `exec` with `execFile` argument arrays and keeps the same `gh` calls and output parsing. The delete or keep decision waits for the owner.

### Consequences

* Good, because v1 gets a finish line that the remaining P0 work can meet.
* Good, because read-only milestone, risk, and subtask display stays in v1 without new write paths.
* Bad, because some write paths already exist in code (for example CLI milestone commands and store risk methods). Until the owner ratifies this ADR, they stay in place with no scope guarantee.
* Bad, because `GitHubStats` remains a shell-out feature until the owner decides.

### Confirmation

Ratified by the owner on 2026-12-16 (Option A: declare the small v1 core). Acceptance records the scope boundary only: deletion or gating work for the deferred surfaces remains a separate v2 decision and does not start from this record alone.

## Pros and Cons of the Options

### Declare a small v1 core

* Good, because the remaining P0 CRUD and search work defines done.
* Bad, because deferred surfaces that already shipped need a later keep, gate, or delete decision per surface.

### Keep the full surface as v1

* Good, because no shipped feature needs a removal decision.
* Bad, because v1 stays open-ended and P0 completion stays blocked behind P1/P2 write work.

### Remove out-of-core surfaces now

* Good, because the codebase matches the small core at once.
* Bad, because it deletes shipped behavior before the owner decides, and it breaks the Dashboard info row that shows `github` and `localDir`.

## More Information

[0010](0010-closure-store-commit-model.md) records the current store model. Ratified by the owner on 2026-12-16; issue #11 closed as decided (deletion/gating of deferred surfaces remains a separate v2 decision). This ADR changes no product behavior beyond the `GitHubStats` shell injection fix that accompanied the proposal.
