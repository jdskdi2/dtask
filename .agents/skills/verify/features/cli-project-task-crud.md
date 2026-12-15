# CLI project and task CRUD

A user can create, list, inspect, re-status, and delete projects and their tasks from the terminal, and every operation is persisted as Obsidian-compatible markdown that a later command (a new process) reads back.

## Sub-features

- `project-create-list` creates a project and lists it in a later process.
- `project-show` shows project detail including milestones, risks, and tasks.
- `task-create-list-show` creates a task in a project and reads it back by list and by ID.
- `task-due-date` creates a task with `--due YYYY-MM-DD`, shows `DueDate:` in `task show`, and rejects malformed or impossible dates on stderr with no file created.
- `task-status` sets todo/in-progress/done and rejects invalid status text.
- `project-task-delete` deletes a task, then a project with its tasks, proven from a second view.

## How to get to it (user POV)

- Run `dtask project create <name> -d <description>` in a terminal.
- Run `dtask project list` and `dtask project show <id>`.
- Run `dtask task create <projectId> <title> -d <description> [--due YYYY-MM-DD]`.
- Run `dtask task list [projectId]`, `dtask task show <id>`, and `dtask task status <id> <status>`.
- Run `dtask task delete <id>` and `dtask project delete <id>`.

## Driving it with the CLI

Preconditions:

- `bash .agents/skills/verify/scripts/doctor.sh` reports `DOCTOR OK`.
- `DTASK_PROJECTS_DIR` points at a fresh empty temp dir created by this run.
- No project named `Verify Alpha` exists yet in that dir.

- **Create project.** Run `npx tsx src/cli/index.ts project create "Verify Alpha" -d "verification fixture"`. Exit code `0`; stdout matches `Created project: proj-... (Verify Alpha)`. Save the ID as `PID`.
- **List from a second process.** Run `npx tsx src/cli/index.ts project list`. Stdout contains `PID  Verify Alpha  [0/0 milestones]  (0 tasks)`.
- **Create task.** Run `npx tsx src/cli/index.ts task create "$PID" "Verify task" -d "check the saved file"`. Stdout matches `Created task: task-... (Verify task)`. Save the ID as `TID`.
- **Read back.** Run `npx tsx src/cli/index.ts task list "$PID"` — contains `TID  Verify task`. Run `npx tsx src/cli/index.ts task show "$TID"` — shows `# Verify task`, `Status: ○ todo`, and `check the saved file`. Run `npx tsx src/cli/index.ts project show "$PID"` — `Tasks (1)` lists `Verify task [todo]`.
- **Side effect on disk.** Read `$DTASK_PROJECTS_DIR/$TID.md`: frontmatter has `id: $TID`, `status: todo`, `project: $PID`; body has `# Verify task`. Read `$DTASK_PROJECTS_DIR/$PID.md`: its `## Tasks` section contains `- [[$TID]]`.
- **Due date.** Run `npx tsx src/cli/index.ts task create "$PID" "Dated task" --due 2026-09-01`. A fresh `task show` prints `DueDate: 2026-09-01` and the file has `dueDate: 2026-09-01`. Run with `--due 2026-02-30`: stderr prints `Invalid due date: 2026-02-30. Use: YYYY-MM-DD`, exit is nonzero, and no new task file appears.
- **Set status.** Run `npx tsx src/cli/index.ts task status "$TID" done`. Stdout: `Updated task $TID → done`. The task file now has `status: done` and a `completedAt:` line; a fresh `task show` agrees.
- **Project risks.** The CLI has no risk add command. Append `## Risk` with `- [ ] High: Payment API dependency`, `- [p] Medium: Designer shortage`, and `- [x] Low: Slow CI` to `$DTASK_PROJECTS_DIR/$PID.md`, then run `project show "$PID"`. Stdout contains `Risks:` with `○ High:`, `◐ Medium:`, and `● Low:` lines.
- **Invalid status.** Run `npx tsx src/cli/index.ts task status "$TID" bogus`. Stdout is empty, stderr prints `Invalid status: bogus. Use: todo, in-progress, done`, and the exit code is nonzero. The file still says `status: done`.
- **Missing IDs.** Run a command with a nonexistent project or task ID, for example `task show task-missing` or `task list proj-missing`. Stderr prints `Task "task-missing" not found.` or `Project "proj-missing" not found.` and the exit code is nonzero.
- **Delete task.** Run `npx tsx src/cli/index.ts task delete "$TID"`. A fresh `task list "$PID"` prints `No tasks found.` and the task file at `$DTASK_PROJECTS_DIR/$TID.md` does not exist (unlinked).
- **Delete project.** Run `npx tsx src/cli/index.ts project delete "$PID"`. A fresh `project list` prints `No projects found.` and `$DTASK_PROJECTS_DIR/$PID.md` does not exist.
- **Proof.** Save the transcript (every command with stdout/stderr/exit code) and copies of the project/task files after create and after status change under `artifacts/<run-id>/cli-crud/` (local only, gitignored — quote key output in the PR/report, do not commit).

## Gotchas

- Without `DTASK_PROJECTS_DIR` the CLI silently uses `./projects` — a proof run there mutates real user data.
- Not-found, invalid-status, and invalid-index paths write to stderr and exit nonzero; assert stderr text and exit status together.
- Deletion unlinks files; assert the path is absent from disk and absent from a fresh process's listing.
- IDs are random per creation (`generateId`); interpolate captured IDs, never literal `proj-...` values.
