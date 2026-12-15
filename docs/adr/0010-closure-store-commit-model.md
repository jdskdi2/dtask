---
status: accepted
date: 2026-12-16
decision-makers: [Doo]
---

# Closure 기반 스토어와 commit 모델

## Context and Problem Statement

ADR 0001 accepted a Proxy-based store. No Proxy exists in `src/core/store.ts`. The shipped store is a closure object, and its persist and notify steps need one record that matches the code. This ADR supersedes 0001.

## Decision Drivers

* No external state library
* React sync through `useSyncExternalStore(store.subscribe, store.getVersion)`
* One mutation writes its affected files once, then notifies listeners once
* Types stay derived from the implementation (`Store = ReturnType<typeof createStore>`)

## Considered Options

* **Closure store with commit (chosen, implemented)** — `createStore()` returns a plain object. Closure variables hold `data`, `loadErrors`, `version`, and the listener set.
* **Proxy store (ADR 0001)** — proposed, never implemented in `src`
* **Zustand** — rejected in ADR 0001 because the app gains a dependency it does not need

## Decision Outcome

Chosen option: "Closure store with commit", because it is the model in `src/core/store.ts` and it keeps persist and notify in one place.

### Consequences

* Good, because no Proxy trap or external library sits between a mutation and its file write.
* Good, because `commit(projectIds, taskIds)` deduplicates ids, updates `modified`, writes those files, and calls `emit()` once.
* Good, because `emit()` bumps `version` and calls each listener once. React reads the new version through `getVersion`.
* Bad, because callers must pass the right affected ids to `commit`. A missed id means a missing write and a missing notify.
* Neutral, because deletions unlink the file directly with `deleteFileFromDisk`, then commit the linked updates.

### Confirmation

Mutations in `src/core/store.ts` mutate `data` first, then call `commit` once with the affected project and task ids. `refreshFromDisk` and `createProjectFromDir` reload from disk and call `emit()` without writing. `getStore()` creates the singleton on first use. `resetStore()` clears it for tests.

## Pros and Cons of the Options

### Closure store with commit

* Good, because the object returned to callers has plain methods and no hidden traps.
* Good, because one `commit` call owns write-then-notify order.
* Bad, because affected-id lists are manual at each call site.

### Proxy store

* Good, because property writes could notify automatically.
* Bad, because the code would need trap logic that the current closure model does not need.

### Zustand

* Good, because middleware and devtools exist.
* Bad, because it adds a dependency for a store this size.

## More Information

This ADR supersedes [0001](0001-proxy-based-state-store.md) and records the persist step that [0004](0004-file-save-strategy.md) described as a single `save()` method. The auto-save and manual refresh (`r` key) decision in 0004 is unchanged.
