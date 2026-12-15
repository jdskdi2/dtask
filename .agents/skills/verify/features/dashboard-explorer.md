# Dashboard and Explorer navigation

A user boots the TUI on the Dashboard, switches to the Explorer tree with Tab, expands a project, opens a task, and cycles its status with Space — with every change saved to markdown immediately.

## Sub-features

- `dashboard-boot` shows the header, project list, and task sections on startup.
- `view-switch` toggles Dashboard ↔ Explorer with Tab.
- `explorer-open` expands a project and opens task detail in the side panel.
- `status-cycle` cycles todo → in-progress → done with Space and persists each step.
- `new-task-due` presses `n`, types a title, then optionally types a due date at `due (YYYY-MM-DD, Enter=skip):` (empty Enter skips, Esc cancels creation, invalid date re-prompts with an error and creates nothing).
- `description-edit` presses `E` on a focused task to edit its single-line description at `edit description:` (Enter saves, empty Enter clears, Esc cancels); a multi-line description refuses with a notice and changes nothing.

## How to get to it (user POV)

- Launch the TUI (`npm run dev` in a real terminal, or the harness renders `<App/>`).
- Press Tab to switch views; `j`/`k` to move; `l` to expand a project; Enter to open a task; Space to cycle status.

## Driving it with the e2e harness

Preconditions:

- The test imports `bootApp` and `FIXTURES` from `__tests__/e2e/helpers.tsx` and disposes in `finally`.
- Seeds: `Alpha Project` collapsed, `Write parser tests` (todo), `Review dashboard` (in-progress).

- **Boot.** `const h = bootApp(FIXTURES)`. `h.frame()` contains `DTASK`, `Dashboard`, `Alpha Project`, `Write parser tests`, `Upcoming / In Progress (by DueDate) (2)`, and the footer `Tab:Switch  ↑↓/jk:Navigate`.
- **Switch to Explorer.** `await h.press('\t')`. Frame contains `Explorer` and `Project Tree`, shows `▶ Alpha Project` collapsed with no task tree rows yet (task titles appear only in the focused project's detail-pane Tasks list, without tree tags such as `[focus]`).
- **Expand.** `await h.press('l')`. Frame shows `▼ Alpha Project`, `○ Write parser tests [focus]`, `◐ Review dashboard`.
- **Open task.** `await h.press('j', '\r')`. Detail shows `Write parser tests`, `○ todo  created: 2026-01-01`, and `Cover frontmatter parsing`.
- **Cycle once.** `await h.press(' ')`. `h.readFile('task-e2e-a')` matches `/^status: in-progress$/m` with no `completedAt:` line; after `await h.press('k', 'j')` the frame shows `◐ Write parser tests [focus]`.
- **Cycle to done.** `await h.press(' ')` again. The file matches `/^status: done$/m` and `/^completedAt: \d{4}-\d{2}-\d{2}T.+$/m`; the untouched `task-e2e-b` file still says `status: in-progress`.
- **New task with due date.** In Explorer press `n`, type a title, Enter; the frame shows `due (YYYY-MM-DD, Enter=skip):`. Type `2026-09-01` and Enter: the new task file has `dueDate: 2026-09-01`. Empty Enter at the due prompt creates the task with no `dueDate:` line; Esc there creates no file. An invalid date such as `2026-02-30` shows `Invalid date: 2026-02-30` and stays at the due prompt with no file created. Covered by `__tests__/e2e/due-date.test.tsx`.
- **Edit description.** On a focused task press `E`; the frame shows `edit description: <current description>`. Type more text (global keys such as `q`/`r`/`/`/`?`/Tab go to the input, never to global actions), then Enter: the task file's `## Description` section and the detail panel both show the new text. Empty Enter (backspace everything first) clears the description. Esc cancels with the file byte-identical. If the description contains a newline, `E` opens no prompt: the frame shows `Multi-line descriptions can't be edited here — use Obsidian or Ctrl+E` and the file is unchanged. Help (`?`) lists `e` as Edit title and `E` as Edit description. Covered by `__tests__/e2e/description-edit.test.tsx`.
- **Proof.** Save the frames after boot, expand, open, and both cycles plus both file versions under `artifacts/<run-id>/dashboard/` (local only, gitignored — quote key output in the PR/report, do not commit). Run with `npx vitest run __tests__/e2e/verify-dashboard.test.tsx`.

## Gotchas

- The harness is in-process: instances must run sequentially (`dispose()` before the next `bootApp`), because the store is a singleton and `DTASK_PROJECTS_DIR` is process-global.
- Expanding uses `l` (the `→`/`h` fold keys are Explorer-relative); pressing `j` before expanding moves past the project row, not into its tasks.
- Frame text is fixed-width terminal output at the harness width; assert stable substrings (titles, symbols, status words), not full-frame equality.
- Do not press `q` in the harness — quit targets process exit in a real terminal; `dispose()` is the harness teardown.
