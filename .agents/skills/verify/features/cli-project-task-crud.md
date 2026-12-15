# CLI project and task CRUD

A user can create, list, inspect, re-status, and delete projects and their tasks from the terminal, and every operation is persisted as Obsidian-compatible markdown that a later command (a new process) reads back.

## Sub-features

- `project-create-list` creates a project and lists it in a later process.
- `project-show` shows project detail including its tasks and milestone counts.
- `task-create-list-show` creates a task in a project and reads it back by list and by ID.
- `task-status` sets todo/in-progress/done and rejects invalid status text.
- `project-task-delete` deletes a task, then a project with its tasks, proven from a second view.

## How to get to it (user POV)

- Run `dtask project create <name> -d <description>` in a terminal.
- Run `dtask project list` and `dtask project show <id>`.
- Run `dtask task create <projectId> <title> -d <description>`.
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
- **Set status.** Run `npx tsx src/cli/index.ts task status "$TID" done`. Stdout: `Updated task $TID → done`. The task file now has `status: done` and a `completedAt:` line; a fresh `task show` agrees.
- **Invalid status.** Run `npx tsx src/cli/index.ts task status "$TID" bogus`. Stdout prints `Invalid status: bogus. Use: todo, in-progress, done` (exit code is still `0` — assert the text). The file still says `status: done`.
- **Delete task.** Run `npx tsx src/cli/index.ts task delete "$TID"`. A fresh `task list "$PID"` prints `No tasks found.` and the task file at `$DTASK_PROJECTS_DIR/$TID.md` is empty (tombstone), not missing.
- **Delete project.** Run `npx tsx src/cli/index.ts project delete "$PID"`. A fresh `project list` prints `No projects found.`
- **Proof.** Save the transcript (every command with stdout/stderr/exit code) and copies of the project/task files after create and after status change under `artifacts/<run-id>/cli-crud/`.

## Gotchas

- Without `DTASK_PROJECTS_DIR` the CLI silently uses `./projects` — a proof run there mutates real user data.
- Not-found and invalid-status paths print a message but exit `0`; exit code alone proves nothing.
- Deletion leaves an empty tombstone file; assert emptiness or absence from listings, never path absence.
- IDs are random per creation (`generateId`); interpolate captured IDs, never literal `proj-...` values.
