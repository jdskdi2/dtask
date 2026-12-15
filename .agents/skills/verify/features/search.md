# Search overlay

A user presses `/` from either view, types a query, watches matching tasks and projects update live, and presses Enter to jump to the matched task — where further changes save normally.

## Sub-features

- `search-open` opens the search prompt from the Dashboard.
- `search-live` filters results as each character is typed, with match counts for tasks and projects.
- `search-jump` opens the matched task in the Explorer detail panel on Enter.
- `search-then-edit` changes the jumped-to task's status and persists it.

## How to get to it (user POV)

- Press `/` on the Dashboard or in the Explorer.
- Type the query; use `j`/`k` to move in results; Enter to open; Esc to leave search.

## Driving it with the e2e harness

Preconditions:

- `bootApp(FIXTURES)` as in `dashboard-explorer.md`; the Dashboard is the starting view.
- Fixture match for the query `Review`: task `Review dashboard` in project `Alpha Project`.

- **Open search.** `await h.press('/')`. Frame contains `search> _`, `search active`, and `No matches` before typing.
- **Type query.** Press each character of `Review` separately (`for (const ch of 'Review') await h.press(ch)`). Frame shows `search> Review_`, `Tasks (1)`, `Projects (0)`, `Alpha Project/Review dashboard`, and `1 matches`.
- **Jump.** `await h.press('\r')`, then `await h.waitForFrame(f => f.includes('Explorer') && f.includes('in-progress  created: 2026-01-01'))`. Frame shows `Project Tree`, `▼ Alpha Project` expanded, and the `Review dashboard` detail with `Check layout`.
- **Edit after jump.** `await h.press(' ')`. `h.readFile('task-e2e-b')` matches `/^status: done$/m` and still contains `# Review dashboard`; `task-e2e-a` still says `status: todo`. After `await h.press('k', 'j')` the frame shows `● Review dashboard`.
- **Proof.** Save the open-search frame, the typed-results frame, the jumped-to detail frame, and the final task file under `artifacts/<run-id>/search/` (local only, gitignored — quote key output in the PR/report, do not commit). Run with `npx vitest run __tests__/e2e/verify-search.test.tsx`.

## Gotchas

- Characters must be pressed one at a time; a multi-character write is typed as keys but timing can split the rendered count.
- The prompt renders a trailing `_` cursor (`search> Review_`); assert that exact shape or strip the cursor before comparing.
- Esc-clears-search (FR-18) is implemented in the UI but not covered by the existing e2e test; drive it explicitly (`h.press('\u001B')`) if you claim it — otherwise report it as not driven.
- Search matches titles, descriptions, and tags in memory; a query matching only a tag still counts as a task match — pick fixture queries whose expected counts you have verified in the frame.
