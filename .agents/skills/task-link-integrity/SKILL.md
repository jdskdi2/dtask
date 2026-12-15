---
name: task-link-integrity
description: Verify dtask's project/task/parent link integrity and task-status rules in src/core/store.ts against docs/requirements.md §4.4–4.5. Use whenever a change touches store.createTask/deleteTask/deleteProject/addFileSubtask/cycleTaskStatus/updateTaskStatus, the parent/project/fileSubtaskIds/taskIds fields in src/core/types.ts, their (de)serialization in src/storage/parser.ts, or deletion/unlink/load behavior in src/storage/crud.ts.
---

# Task link integrity (formal verification)

## The property, in plain words

**Property:** After every store operation, every link between projects, tasks, and parent tasks points at something that exists, and both sides of the link agree — a project lists exactly the tasks whose `project` field names it, and a parent lists exactly the tasks whose `parent` field names it. Task status stays in `todo | in-progress | done`, cycles `todo → in-progress → done → todo`, and `completedAt` is present exactly when status is `done`.

**Harm if it breaks:** dtask's data is the user's markdown files. A dangling `parent:` or a stale `[[wikilink]]` silently corrupts that graph in Obsidian, and a wrong cascaded delete can remove or orphan tasks the user still needs. Tests rarely reach these cases because they need a specific sequence (link, then delete, then reload), not a single call.

Requirements basis: `docs/requirements.md` §4.2 (parent `## Subtasks` wikilinks are the source of truth, child `parent:` is a lookup cache), §4.4 (deletion propagation: deleting a project deletes its tasks; deleting a parent task removes only the child's `parent` field), §4.5 (status cycles).

## Why this tool

There is no SMT-backed verifier that runs on this TypeScript code in the repo, and a hand-written TLA+ model would model `store.ts` instead of running it — the divergence risk is the risk. So the check runs the **real code** (`createStore` via `getStore()`, real serialize/parse round-trip through `parser.ts`/`crud.ts` in a temp dir) against generated operation sequences and asserts the invariants after every single step, reloading from disk each time. Step atomicity matches the code: each store method persists synchronously before returning.

Cost: both modes finish in seconds, no new dependency (`npx tsx`, already a devDependency), deterministic seeds for the random mode.

## Run it

From the repo root:

```bash
# Deterministic scenarios (link/delete/reparent/cycle cases)
npx tsx .agents/skills/task-link-integrity/scripts/check-invariants.ts --scenarios

# Generated sequences: --seed S runs seeds S..S+R-1, up to --ops operations each
npx tsx .agents/skills/task-link-integrity/scripts/check-invariants.ts --seed 1 --runs 100 --ops 30
```

Exit code `0` means every checked sequence held. Exit `1` prints the first violation per run/scenario as:

```text
FAIL <label> [<invariant>] <detail>
  history: op -> op -> ...
```

The history is the counterexample in store-operation words. Task/project IDs differ per run (`generateId` uses `Math.random`); the operation sequence shape is the reproducible part.

Each step runs against a fresh `mkdtemp` dir via `DTASK_PROJECTS_DIR` (see `src/storage/crud.ts:projectsDir`); the script restores the previous env value and deletes the temp dir. It never touches `projects/`.

### Invariant names

| Invariant | Meaning |
|---|---|
| `project-taskids-exist` / `task-project-exists` | No list or field points at a missing project/task |
| `project-task-bidirectional` | Project `taskIds` ⇔ task `project` field, both directions |
| `task-parent-exists` / `file-subtasks-exist` | No child points at a missing parent and vice versa |
| `parent-child-bidirectional` | Parent `fileSubtaskIds` ⇔ child `parent` field, both directions |
| `task-parent-not-self`, `*-unique` | No self-parent, no duplicate list entries |
| `task-status-enum`, `completedat-iff-done` | Status is a valid value; `completedAt` iff `done` |
| `cycle-transition`, `set-status-transition` | `cycleTaskStatus`/`updateTaskStatus` land on the expected status (random mode postconditions) |

## Coverage record

Last confirmed in sync at commit `d27a1867358bf83362eec540be5095829ab409ae`. Move this commit forward only after you confirm the checker still describes the code at the new commit (re-run both modes). If any covered file changed after this commit, treat the verification as stale until re-confirmed.

Covered code:

- `src/core/store.ts` — `createProject`, `deleteProject`, `createTask`, `deleteTask`, `addFileSubtask`, `cycleTaskStatus`, `updateTaskStatus`, `addInlineSubtask`, `toggleInlineSubtask`; reloading via `resetStore()`/`getStore()` after every step also covers `loadAllFromDisk`.
- `src/storage/parser.ts` — `serializeTask`/`serializeProject` and `parseTask`/`parseProject` for the `parent:`, `project:`, `## Tasks`, `## Subtasks` fields (exercised by the reload).
- `src/storage/crud.ts` — `DTASK_PROJECTS_DIR`, write/unlink-on-delete (`deleteFileFromDisk` removes the file with `unlinkSync` and ignores `ENOENT`; the loader sees a missing file as absent), `loadAllFromDisk`.
- `src/core/types.ts` — `Task.parent/project/fileSubtaskIds/status/completedAt`, `Project.taskIds`.

Covered operations: create project/task, add file subtask link, cycle/set status, add/toggle inline subtask, delete task, delete project.

Not covered: milestone and risk operations; title/description updates; hand-editing files in Obsidian between operations (external edits are only seen via the reload, not generated); two dtask processes editing the same directory concurrently; parent cycles (`addFileSubtask A->B` then `B->A` passes the bidirectional checks — acyclicity is not asserted because the requirements do not state it); any bound beyond `--ops` steps or inputs larger than the generated sequences produce.

## Reading a failure: real bug vs modeling error

Treat a failure as a **real bug in the code** when the history uses only covered operations and the violated invariant traces to §4.2/§4.4/§4.5 above. Report it in the history's terms ("create A, B; link A->B; delete A → B.parent still names A").

Suspect a **modeling error** first when: the sequence cannot be produced through the store API as the checker constrains it (the checker only creates tasks in existing projects and only links existing distinct tasks); or the invariant you expect is not in the table above (e.g. acyclicity, or `project` field agreement for hand-written files whose project `## Tasks` list omits them — after a disk reload the loader trusts the lists as written, and §4.2 makes the wikilink lists the source of truth).

Reachability note for severity: `deleteTask`/`deleteProject` are reachable from CLI and TUI, and link-carrying files can be hand-authored in Obsidian, so link-then-delete failures are user-reachable today. `addFileSubtask` currently has no caller in `src/` (store-API/code-only, FR-14), so reparenting failures are API-contract violations until a caller exists.

## Verification result (commit above)

`--scenarios` reports **6/6 passed**:

- `delete-child` — deleting a child removes it from the parent's `fileSubtaskIds` in memory and on disk.
- `delete-parent` — deleting a parent clears surviving children's `parent` fields while keeping the child tasks.
- `reparent-child` — reparenting removes the child from the old parent's `fileSubtaskIds` and lists it only under the new parent on both sides.
- `delete-project-of-parent` — deleting a project clears `parent` on surviving children in other projects.
- `cycle-status` — status cycles `todo → in-progress → done → todo` with `completedAt` consistency.
- `delete-project-cascade` — deleting a project removes its member tasks and files while leaving other projects intact.

Random mode `npx tsx .agents/skills/task-link-integrity/scripts/check-invariants.ts --seed 1 --runs 100 --ops 30` reports `PASS random runs=100 opsPerRun<30 steps=3000 seeds=1..100`.

The previous handoff findings (`delete-parent`, `delete-project-of-parent`, `reparent-child`) were fixed in the product code in commit `ccee18883cc2d3c063d0446372ff509c437ef4ab`; the checker invariants and scenarios are unchanged. The current sync commit changes `deleteFileFromDisk` to unlink files, and both checker modes still pass because a missing file reloads as absent.

## Updating the verification when behavior intentionally changes

1. Change the product code and the requirements first if the promise itself changes (repo workflow in `AGENTS.md`).
2. Update the invariant table and `check-invariants.ts` to the new promise — never edit them merely to turn a red run green.
3. Re-run both modes, re-check the coverage record against the touched files, and move the sync commit.
4. If the intended change removes an operation or a field, delete the corresponding scenarios/random ops instead of letting them silently no-op.

Keeping this skill in step after unchecked changes: `/maintain-formal-verification-skill`.
