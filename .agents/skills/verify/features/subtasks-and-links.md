# Subtasks and wikilink references

Tasks carry inline checklist subtasks in their body and can reference other task files with `[[wikilinks]]`; both the CLI detail view and the TUI show them, and a project's `## Tasks` list links its member task files.

## Sub-features

- `inline-subtasks-show` displays `- [ ]` / `- [x]` checklist items under a task's Subtasks section.
- `inline-subtasks-cli-edit` adds and toggles inline subtasks through `subtask add` and `subtask toggle`.
- `milestones-cli` adds, lists, and updates project milestones through `milestone add`, `milestone list`, and `milestone update`.
- `file-links-show` displays linked file subtasks and broken references by ID when the target cannot be loaded.
- `project-task-links` shows member tasks in `project show` from the project's wikilink list.

## How to get to it (user POV)

- Run `dtask task show <id>` for a task with subtasks.
- Run `dtask subtask add <taskId> <text>` and `dtask subtask toggle <taskId> <index>`.
- Run `dtask milestone list <projectId>`, `dtask milestone add <projectId> <date> <title>`, and `dtask milestone update <projectId> <index> <status>`.
- Run `dtask project show <id>` for a project with member tasks.
- Open the TUI Explorer and select the task to see its subtasks and references in the detail panel.

## Driving it with the CLI and e2e harness

Preconditions:

- CLI: `DTASK_PROJECTS_DIR` is a fresh temp dir; seed file-subtask fixtures by writing markdown files first (the CLI has no subtask-link command — see Gotchas).
- Harness: `bootApp` with a fixture set containing a task whose body has both an inline checklist and a `- [[child-id]]` line under `## Subtasks`.

- **Inline subtasks (CLI).** Write a task file whose body contains:
  `## Subtasks`, `- [ ] first step`, `- [x] second step`. Run `npx tsx src/cli/index.ts task show <id>`. Stdout shows a `Subtasks:` section listing `first step` and `second step`.
- **Inline subtasks edit (CLI).** Create a project and task, then run `subtask add "$TID" "First step"`, `subtask add "$TID" "Second step"`, and `subtask toggle "$TID" 0`. Each exits `0` and prints `Added subtask to ...` or `Toggled subtask 0 → done`. `task show "$TID"` shows `● First step` and `○ Second step`; `$DTASK_PROJECTS_DIR/$TID.md` contains `- [x] First step` and `- [ ] Second step`.
- **Milestone commands (CLI).** Run `milestone add "$PID" 2026-08-01 "Launch"` (exit `0`), then `milestone list "$PID"` prints `[0] ○ 2026-08-01: Launch`. Run `milestone update "$PID" 0 active` (exit `0`, prints `Updated milestone 0 → active`); a fresh `milestone list "$PID"` prints `[0] ◐ 2026-08-01: Launch`, and `$DTASK_PROJECTS_DIR/$PID.md` contains `- [>] 2026-08-01: Launch` and `## Milestone Changes`.
- **Inline subtasks (harness).** With the same fixture booted, open the task in Explorer (`\t`, expand `l`, `j`/`\r` as needed). The detail frame contains both checklist texts.
- **File link (CLI).** The parent fixture lists `- [[task-child]]` under `## Subtasks` and `task-child.md` exists. `task show <parent-id>` prints a `File subtasks:` section with the child's title and `[task-child]`. If `task-child.md` is absent, it prints the raw ID instead — that broken-reference rendering is the observable behavior to assert.
- **Project links.** `npx tsx src/cli/index.ts project show <pid>` prints `Tasks (N):` followed by each member title with its status symbol, driven by the project's `## Tasks` wikilinks.
- **Invalid status and index (CLI).** `milestone update "$PID" 0 bogus`, `milestone update "$PID" abc active`, `milestone update "$PID" 9 active`, and `subtask toggle "$TID" abc` print an error on stderr and exit nonzero. A missing project or task ID also exits nonzero.
- **Proof.** Save the fixture files, the `task show`/`project show` transcripts, and the harness detail frame under `artifacts/<run-id>/subtasks/` (local only, gitignored — quote key output in the PR/report, do not commit).

## Gotchas

- `subtask add|toggle` edits inline checklist subtasks only. File-subtask links (`[[wikilink]]` parent and child relation) still have no CLI command; seed them in markdown.
- Milestone statuses accept `future`, `active`, and `done`. Milestone and subtask indices are zero-based non-negative integers; out-of-range values exit nonzero.
- Invalid statuses, invalid indices, and missing IDs write errors to stderr and exit nonzero; successful commands keep exit `0`.
- A task file with no `## Subtasks` body section parses with empty subtask lists; `task show` then omits the section entirely — absence of output is not a failure.
- The harness `FIXTURES` seed has no subtasks; supply a custom fixture record to `bootApp` for these journeys instead of editing the shared seed.
