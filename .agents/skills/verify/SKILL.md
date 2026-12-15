---
name: verify
description: Drive dtask the way a user does — CLI commands (npx tsx src/cli/index.ts) with DTASK_PROJECTS_DIR isolation, and the Ink TUI through the existing e2e harness (__tests__/e2e/helpers.tsx bootApp) — and prove behavior from stdout, rendered frames, and the markdown files on disk. Use to verify any user-facing change to the CLI, TUI views/keys, search, or task/project persistence in this repo.
---

# Verify dtask

dtask has two user surfaces: a commander CLI (`src/cli/index.ts`, the agent surface) and an Ink TUI (`src/tui/App.tsx`, the human surface). Both read/write the same Obsidian-compatible markdown store. There is no build step and no server: `tsx` runs TypeScript directly.

**Feature map first:** read `.agents/skills/verify/features/README.md`, then the feature file for what you are proving. A proof that drives one convenient entry point is incomplete when the map lists others — report each entry point you could not drive, with the reason.

## Launch

### CLI (no process to keep alive)

Each CLI invocation is a fresh process that loads the store from disk at startup (`getStore()` in `src/core/store.ts`). Launch = install deps once (`npm install`) then run each command with an isolated data dir:

```bash
export DTASK_PROJECTS_DIR="$(mktemp -d)"   # never omit: default is ./projects (real user data)
npx tsx src/cli/index.ts project create "Verify Alpha" -d "verification fixture"
npx tsx src/cli/index.ts project list
```

Ready = `project list` exits 0. In an empty dir it prints `No projects found.` and creates the dir (`ensureProjectsDir`). There is no seeding beyond the commands themselves; a journey creates its own project/tasks or uses the fixture files below.

### TUI (automated: in-process harness; manual: real terminal)

Automated proof uses the existing harness, which renders the real `<App/>` with `ink-testing-library`, writes real keystrokes to stdin, and reads the resulting frames plus the markdown files in a `mkdtemp` dir (`__tests__/e2e/helpers.tsx`, `bootApp(FIXTURES)`). Run it with vitest (see Drive).

Manual smoke only: `DTASK_PROJECTS_DIR=<scratch> npm run dev` in a real TTY expecting the `DTASK` / `Dashboard` frame, `q` to quit. Do not press `q` inside the automated harness — it targets process exit, not unmount.

The store is a process-wide singleton and `DTASK_PROJECTS_DIR` is process-global, so in-process harness instances run **sequentially**: `bootApp(...)` … `h.dispose()` … next instance. CLI processes have no such limit — parallel CLI drives are fine with distinct data dirs.

## Doctor

One read-only check answers "is this checkout worth driving?":

```bash
bash .agents/skills/verify/scripts/doctor.sh
```

It verifies Node + `tsx` run, `dtask --help` exits 0, and `project list` against a fresh temp dir prints `No projects found.` (proving env isolation landed on the temp dir, not `./projects`). Run it first whenever anything looks off, and before a proof run.

## Drive

### CLI recipe

- Set `DTASK_PROJECTS_DIR` to a fresh `mkdtemp -d` for the run. Every command below is literal; capture stdout/stderr/exit code per command.
- Parse IDs from stdout: `Created project: <id> (<title>)`, `Created task: <id> (<title>)`. IDs are random (`generateId`), never hardcode them.
- Commands: `project list|create <name> [-d desc]|show <id>|delete <id>`, `task list [projectId]|create <projectId> <title> [-d desc]|show <id>|status <id> <todo|in-progress|done>|delete <id>`.
- Invalid status and missing IDs are handled in-process: the CLI prints e.g. `Invalid status: X. Use: todo, in-progress, done` or `Task "<id>" not found.` and still exits 0. Assert on stdout text, not exit code, for those paths.
- `milestone ...` and `subtask ...` commands from requirements §5.6 are **not implemented** in `src/cli/index.ts` (commander rejects them). Do not drive them as proof; see `features/subtasks-and-links.md` Gotchas.

### TUI recipe (existing harness, no new harness code)

Follow the pattern in `__tests__/e2e/tui-to-disk.test.tsx`: `bootApp(FIXTURES)` from `__tests__/e2e/helpers.tsx` seeds `Alpha Project` with tasks `Write parser tests` (todo) and `Review dashboard` (in-progress) in a temp dir. Keys are written via `h.press(...)` with the same literals that test uses: Tab `'\t'`, Enter `'\r'`, up/down `'k'`/`'j'`, expand `'l'`, space `' '`, and printable characters one at a time for search/typing. Assert with `h.frame()` content and `h.readFile(id)` markdown — the file is the ground truth (e.g. `/^status: done$/m`, `/^completedAt: \d{4}-/`). Always `h.dispose()` in `finally`.

Write proof tests as `__tests__/e2e/verify-<feature>.test.tsx` and run exactly that file:

```bash
npx vitest run __tests__/e2e/verify-dashboard.test.tsx
```

## Evidence

Standard: exercise the real user path, capture the action **and** the resulting state, and verify side effects on disk alongside what is shown.

- CLI proof: the full transcript (command, stdout, stderr, exit code) plus the markdown file(s) the command wrote or deleted. A mutation is proven only when a **second, independent view** agrees — a later CLI command (`show`/`list` in a new process) or the file content itself.
- TUI proof: the frame before/after the keypress sequence **and** `readFile` contents. Screen-only assertions do not prove auto-save (NFR-03: every change hits disk immediately).
- Deletion evidence: `deleteFileFromDisk` writes an empty tombstone file rather than unlinking (`src/storage/crud.ts`). Assert the deleted ID's file is empty (or absent from a reload's lists), never that the path does not exist.
- No mocks on the persistence path: the harness uses the real store, parser, and filesystem in a temp dir. Mock only at a boundary the production code already isolates.
- Save proof artifacts under `.agents/skills/verify/artifacts/<run-id>/` where `<run-id>` is `YYYYMMDD-HHMMSS-<feature>`. Name files by feature and step, e.g. `cli-crud/transcript.txt`, `cli-crud/task-after-status.md`, `dashboard/final-frame.txt`. State the feature file and entry point used with every artifact.

## Cleanup

- CLI: `rm -rf "$DTASK_PROJECTS_DIR"` — only the exact temp dir this run created via `mkdtemp`. Never delete `./projects` or any dir the run did not create. There is no server process to kill; never kill by process name.
- TUI harness: `h.dispose()` (unmounts, resets the store singleton, restores env, removes its temp dir).
- Remove scratch proof tests you created under `__tests__/e2e/` only after capturing their output into artifacts; keep the artifacts. Cleanup removes instances and scratch state, **never** the evidence in `artifacts/<run-id>/`.

## Helpers

- `bash .agents/skills/verify/scripts/doctor.sh` — read-only readiness check (above). Executable; creates and removes its own temp dir.
- `__tests__/e2e/helpers.tsx` — `bootApp(fixtures)` / `FIXTURES` / `Harness` (`frame`, `press`, `waitForFrame`, `readFile`, `fileExists`, `listFiles`, `dispose`). Reuse it; do not write a parallel TUI harness.
- `__tests__/e2e/tui-to-disk.test.tsx` — the worked examples for dashboard→explorer status cycling, search jump, and `n` task creation; copy its key literals and assertion shapes.

Keeping the feature map honest as the app changes: `/maintain-verification-skill`.
