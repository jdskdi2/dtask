# dtask verification map

This directory is the maintained source for verifying the user-facing behavior of dtask. Read the index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Run `bash .agents/skills/verify/scripts/doctor.sh` and require `DOCTOR OK`.
- CLI journeys set `DTASK_PROJECTS_DIR` to a fresh `mkdtemp -d` for the run. Never drive the default `./projects` data.
- TUI journeys use `bootApp(FIXTURES)` from `__tests__/e2e/helpers.tsx`: project `Alpha Project` (`proj-e2e-one`) with tasks `Write parser tests` (todo, tag `focus`) and `Review dashboard` (in-progress), in a temp dir, driven sequentially with `dispose()` between instances.
- Capture IDs from stdout (`Created project: <id>`, `Created task: <id>`); IDs are random.

## Driving conventions

- Start every recipe from the baseline state unless its preconditions say otherwise.
- Treat every command as literal. Keep quoted names and flags unchanged.
- CLI actions run as `npx tsx src/cli/index.ts ...` with the run's `DTASK_PROJECTS_DIR`.
- TUI actions run through the `bootApp` harness: `h.press(...)` key literals, `h.frame()` assertions, `h.readFile(id)` for the on-disk result.
- Restore or discard seeded data via the run's temp dir only. Do not remove proof artifacts during cleanup (they are local and gitignored — do not commit them).

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- CLI proof includes the command, stdout, stderr, and exit code, plus the markdown file(s) written.
- TUI proof includes the frame before/after and the `readFile` contents.
- A mutation is proven only when a second independent view agrees (a later CLI process, a repainted frame, or the file itself).
- Record the feature ID and entry point used with every artifact (kept locally under `.agents/skills/verify/artifacts/<run-id>/`, gitignored — quote key output in the PR/report instead of committing transcripts).
- Report an unreachable path with the attempted command and the unmet precondition. Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with <harness>` starts with `Preconditions:` and uses labeled bullets that pair each user action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

Keep implementation details out of the map. Name only user paths, stable handles, required state, commands, and observable proof.

## Features

- [CLI project/task CRUD](./cli-project-task-crud.md) covers project create/list/show/delete and task create/list/show/status/delete through the CLI, with project risks and on-disk proof.
- [Dashboard and Explorer](./dashboard-explorer.md) covers TUI boot, Tab view switching, tree expand, task detail, and Space status cycling through the e2e harness.
- [Search overlay](./search.md) covers `/` search from both views, live match counts, Enter jump to a task, and the saved status change after jumping.
- [Subtasks and links](./subtasks-and-links.md) covers inline subtasks and `[[wikilink]]` file links as displayed by CLI/TUI, including the CLI milestone and subtask commands.
