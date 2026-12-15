# pstack usefulness metrics (pre-registered 2026-12-15)

Defined before the batch work starts, so scoring cannot be retrofitted to the outcome. The user is using pstack for the first time in this run; the question is whether poteto-mode-guided orchestration demonstrably helps on this repo.

## Metrics

| ID | Metric | How measured (evidence) | Baseline (Phase 0) |
|----|--------|--------------------------|--------------------|
| M1 | Resolution rate | Items closed with a merged PR / 12 | 0/12 (skills + 1 unmerged fix branch existed) |
| M2 | False-positive discipline | Held items with written evidence-based rationale / held items; target: every held item has a rationale citing file:line or a reproduced probe | n/a |
| M3 | First-attempt gate pass | Batches passing typecheck+tests+checker on first worker report, no coordinator rework round-trip / batches | Baseline batch 0.4: 1/1 (detailed coordinator spec, no poteto-mode) |
| M4 | Rework loops | Mean coordinator follow-up `send`s per batch before acceptance | Baseline 0.4: 0 |
| M5 | Evidence completeness | Worker reports containing all required artifacts (command outputs, artifact paths, commit hashes) / reports | Baseline 0.4: complete |
| M6 | Log fidelity | Procedure-log entries backed by a linked issue/PR/commit/artifact / total entries | n/a (log starts this run) |
| M7 | Wall-clock per batch | Orca dispatch start → `worker_done` (receipt timestamps); reported per batch, no target — compared poteto-guided vs baseline batch 0.4 qualitatively | Baseline 0.4 duration unrecorded (first timed batches start now) |
| M8 | Regressions introduced | Post-merge failures attributable to a batch (test/checker red on master after merge) | 0 so far |

## pstack-specific signals (judged per batch, evidence in procedure log)

| ID | Signal | What counts as evidence |
|----|--------|------------------------|
| P1 | Routing correctness | poteto-mode matched the right playbook/worker instructions for the batch type without coordinator correction |
| P2 | Principle usefulness | Worker reports citing a named principle (e.g. prove-it-works, test-behavior) in a decision that changed the work |
| P3 | Skill reuse | Existing pstack/project skills actually invoked by workers (verify, task-link-integrity, tdd/review playbooks) vs coordinator re-specifying everything |
| P4 | First-use friction | Corrections/clarifications the coordinator had to make about pstack mechanics (paths, invocation, sheet loading) — counted honestly, including the Phase-0 path discovery |

## Scoring (final, 2026-12-16)

Scale: 0 = harmful/no evidence, 3 = baseline-equivalent, 5 = clearly better than baseline with evidence.

| ID | Score | Evidence |
|----|-------|----------|
| M1 Resolution | 4/5 | 11/12 closed: #1/#8 PR #15, #2 PR #17, #3/#4 PR #18, #5 PR #13+#14, #6 PR #14, #7/#10 PR #20, #9 closed by coordinator after PR #14/#15/#16/#20, #12 PR #19. #11 was held open by design (ADR 0009 Proposed) — not 5/5 because the scope decision itself was unresolved at scoring time. **Post-final addendum (2026-12-16):** owner ratified Option A (commit `6e0d374`, ADR 0009 accepted, #11 closed as decided), so disposition is now 12/12; score rationale unchanged because deferred-surface deletion execution remains v2 work outside this run. |
| M2 False-positive discipline | 5/5 | Every hold carries written rationale: #11 deletion (ADR 0009 + issue comment), `private:true` kept after npm-link probe (PR #17), cleanup sweep holds `addFileSubtask`/`addRisk`/`removeRisk`/`updateTaskDescription`/`getData`/`resetStore` with FR/checker reasons (PR #19), TTY-proof gap stated in transcript (PR #17), FR-23/FR-05 left partial in spec rather than edited away (PR #20). Zero silently dropped items. |
| M3 First-attempt gates | 4/5 | Every batch's first report was gate-green (typecheck/test/checker/CI). Deductions: CLI batch's first report omitted required poteto evidence; merged-master integration exposed the store.test flake between batches (fixed PR #16 before further batches). |
| M4 Rework loops | 3/5 | Counted coordinator follow-ups: 1 (CLI poteto evidence), 1 (integration flake dispatch). Provider-quota replacements (TUI ×2, entry ×2) are coordination overhead recorded separately in the log. Low code-rework, high environment churn. |
| M5 Evidence completeness | 4/5 | All batch reports ended complete (gates, PRs, commits, artifact paths). Deduction: first CLI report incomplete; `metrics.md` absent from worker worktrees by design (coordinator-owned, untracked during the run), so workers could not read the metric definitions they were scored against. |
| M6 Log fidelity | 5/5 | `procedure-log.md` entries link issue/PR/commit/dispatch for every phase and batch, including failures (quota deaths, flake, fetch error) — no silent gaps found on re-read. |
| M7 Wall-clock | 2/5 (weak evidence) | Dispatch→done durations were not instrumented with timestamps per batch, so no speed claim vs baseline is defensible. Observed only: all batches completed within the same working session including CI waits; quota deaths added dead time of unknown length. |
| M8 Regressions | 4/5 | No product regression merged: CI green on every PR, local full suites green after each merge (167→176→189→178 as dead tests removed). The one integration failure was test-infra flake (shared fixed temp dir), fixed in PR #16. Not 5/5 because the flake reached merged master briefly (2/3 full runs red) before detection. |
| P1 Routing correctness | 4/5 | Playbooks cited per batch fit the work: Feature (CLI, entry, docs), Bug-fix (data-core), Refactoring (cleanup), tests-first cadence (TUI). Deduction: docs batch routed by hand under a no-subagents constraint, thinner evidence. |
| P2 Principle usefulness | 5/5 | PR bodies tie named principles to changed decisions repeatedly: CLI batch (6 principles), data-core (6), entry continuation (4), cleanup (4), docs (4) — e.g. laziness kept `private:true`, boundary-discipline placed validation at CLI/storage boundaries, prove-it-works forced second-process disk checks. |
| P3 Skill reuse | 5/5 | Workers invoked verify + task-link-integrity on every batch plus karpathy-guidelines, deslop, unslop, technical-writing and principle leaf skills where relevant; coordinators specs pointed at skills instead of re-specifying procedures. |
| P4 First-use friction | 2/5 | High friction, mostly environment not guidance: free-usage quota killed 4 worker attempts, Gemini `notSignedIn`, opencode2 launch-time `--model` refused, `new-child` + `--model` refused (worktrees had to be pre-created), evaluation files absent from worker bases. pstack mechanics themselves (sheet loading, skill invocation, playbook routing) needed no correction after Phase 0. |

**Verdict:** poteto-mode's measurable value in this run is traceability and discipline — decomposition into verifiable units, principle-linked decisions, evidence-complete reports (P2/P3/M2/M5) — not raw speed: the Phase-0 baseline worker without poteto-mode also passed its gates first try from a detailed spec (M3 baseline 1/1), and M7 has no timing evidence to claim otherwise. Environment/tooling friction (P4: provider quota, model-selection quirks) was the largest cost and is attributable to the host setup, not to poteto guidance quality. For a first-time pstack user: worth adopting for non-trivial work, provided the model/quota path is sorted out first.
