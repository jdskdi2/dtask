# Subtasks and wikilink references

Tasks carry inline checklist subtasks in their body and can reference other task files with `[[wikilinks]]`; both the CLI detail view and the TUI show them, and a project's `## Tasks` list links its member task files.

## Sub-features

- `inline-subtasks-show` displays `- [ ]` / `- [x]` checklist items under a task's Subtasks section.
- `file-links-show` displays linked file subtasks and broken references by ID when the target cannot be loaded.
- `project-task-links` shows member tasks in `project show` from the project's wikilink list.

## How to get to it (user POV)

- Run `dtask task show <id>` for a task with subtasks.
- Run `dtask project show <id>` for a project with member tasks.
- Open the TUI Explorer and select the task to see its subtasks and references in the detail panel.

## Driving it with the CLI and e2e harness

Preconditions:

- CLI: `DTASK_PROJECTS_DIR` is a fresh temp dir; seed file-subtask fixtures by writing markdown files first (the CLI has no subtask-link command — see Gotchas).
- Harness: `bootApp` with a fixture set containing a task whose body has both an inline checklist and a `- [[child-id]]` line under `## Subtasks`.

- **Inline subtasks (CLI).** Write a task file whose body contains:
  `## Subtasks`, `- [ ] first step`, `- [x] second step`. Run `npx tsx src/cli/index.ts task show <id>`. Stdout shows a `Subtasks:` section listing `first step` and `second step`.
- **Inline subtasks (harness).** With the same fixture booted, open the task in Explorer (`\t`, expand `l`, `j`/`\r` as needed). The detail frame contains both checklist texts.
- **File link (CLI).** The parent fixture lists `- [[task-child]]` under `## Subtasks` and `task-child.md` exists. `task show <parent-id>` prints a `File subtasks:` section with the child's title and `[task-child]`. If `task-child.md` is absent, it prints the raw ID instead — that broken-reference rendering is the observable behavior to assert.
- **Project links.** `npx tsx src/cli/index.ts project show <pid>` prints `Tasks (N):` followed by each member title with its status symbol, driven by the project's `## Tasks` wikilinks.
- **Proof.** Save the fixture files, the `task show`/`project show` transcripts, and the harness detail frame under `artifacts/<run-id>/subtasks/`.

## Gotchas

- The `subtask add|toggle` and `milestone list|add|update` CLI commands listed in requirements §5.6 are **not implemented** in `src/cli/index.ts`; commander rejects them. A journey needing them reports that failure with the attempted command — do not weaken the journey, and do not claim CLI subtask editing as verified.
- Inline subtask *editing* (add/toggle) exists only at store level (`addInlineSubtask`/`toggleInlineSubtask`); there is no CLI command for it today. Display is the verifiable surface.
- A task file with no `## Subtasks` body section parses with empty subtask lists; `task show` then omits the section entirely — absence of output is not a failure.
- The harness `FIXTURES` seed has no subtasks; supply a custom fixture record to `bootApp` for these journeys instead of editing the shared seed.
