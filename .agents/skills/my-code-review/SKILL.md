---
name: my-code-review
description: Review my uncommitted or branch changes before opening a PR. Recall over precision — a missed bug ships, a false alarm costs me a minute.
---

# Personal code review

I am the only reader. Surface everything with a nameable failure scenario, mark how sure you are, and let me filter.

## Procedure

1. **Scope.** Diff: uncommitted + branch vs base, or the target I name. List changed files first. Read enclosing functions, not just hunks.
2. **Find.** Run passes A–E independently; one pass must not suppress another's candidates. Each candidate: file, line, failure scenario.
3. **Dedup only.** Merge same defect/same location/same reason. Doubt becomes PLAUSIBLE, never deletion.
4. **Sweep.** Re-read the diff as a fresh reviewer for defects not yet listed: dropped guards, setup/teardown asymmetry, flipped defaults. Do not pad.
5. **Report.** Max 20 findings, severity first (format below). If more survive, cut lowest severity and say how many were cut.

## Passes

**A. Line scan.** Every changed line: what input/state/timing makes it wrong? Inverted condition, off-by-one, inclusive vs half-open ranges, null deref where adjacent code shows absence is possible, missing await, copy-paste wrong variable, swallowed error, boundary values (empty, zero, negative, max, first/last, duplicate keys).

**B. Deleted-behavior audit.** Every removed/weakened line: name the invariant it enforced, find where new code re-establishes it. Nowhere = finding. Removed guards, dropped error paths, narrowed validation, deleted tests, guarantees "moved to caller" without proof.

**C. Cross-file trace.** Changed function → check callers (new preconditions, return shape/nullability, exceptions, ordering, defaults) and callees (arguments, disposal, cancellation, transaction boundaries). Correct in isolation but breaking a call site = finding at the call site.

**D. Language traps.** C#: async void, fire-and-forget Task, sync-over-async, unpropagated CancellationToken, undisposed IDisposable, HttpClient per call, empty catch / `throw ex;`, EF N+1 / unbounded ToList / missing AsNoTracking, money in double, DateTime.Now vs UtcNow, culture-less string compare, thread-unsafe collections shared across requests. TS: unawaited/floating promise, fetch without res.ok, any at API boundary, unchecked JSON cast, optional field without narrowing, useEffect missing deps / stale closure, date/number format mismatch, == and falsy zero/empty-string traps.

**E. C#/TS contract trace** (mandatory when both sides in scope). For every DTO the diff touches: list fields C# actually serializes (name, casing, nullability, enum values, date/number format), diff against the TS interface and every TS read site. Field TS expects but C# never sends, renamed field, unknown enum/status value, nullable treated as always present = finding, even if both compile. Open both definitions; never infer from names. DTO changed but TS side unopened = review not done. If the TS side lives in another repo not accessible here, flag as PLAUSIBLE and note TS side unchecked.

## Rules

- **Recall first.** CONFIRMED = triggering input/state and wrong result
named. PLAUSIBLE = mechanism real, trigger uncertain; say what would confirm it. Keep PLAUSIBLE. Drop only what a quoted line refutes.
- **Failure scenario and Fix required.** No scenario, no finding. Put each in its own table column; do not repeat "Fix: ..." inside the failure scenario column.
- **Severity:** important = fix before PR; nit = minor/rule;
pre_existing = untouched code the diff exposes. Rare trigger does not lower severity. Severity orders, never deletes.
- **Not your job:** style/naming/formatting and anything linter,
Roslyn, SonarAnalyzer, .editorconfig, dotnet format, ESLint, tsc already catches.
- **Project rules:** flag only with exact rule quoted + exact line.
- Repeated mistake: report once, name other locations.
- Do not edit code unless I ask.

## Output format

Findings are a table, never prose paragraphs. Each cell is one
short phrase. Sort Important → Nit → Pre-existing.

```
| 심각도 | 위치 | 관점 | 확신 | 문제 | 실패 시나리오 | Fix |
|---|---|---|---|---|---|---|
| Important | `path:line` | A | CONFIRMED | <한 구절> | <입력/상태 → 잘못된 결과> | <한 구절> |
| Nit | `path:line` | B | PLAUSIBLE | <한 구절> | <한 구절> | <한 구절> |
| Pre-existing | `path:line` | C | CONFIRMED | <한 구절> | <한 구절> | <한 구절> |
```
No findings: write "지적 항목 없음" instead of the table.

End with one line: total findings, CONFIRMED vs PLAUSIBLE count, and anything in scope you could not check.

### 언어 규칙 (출력 전체에 적용)
- 쉬운 한국어로 쓴다. 어려운 한자어·번역투를 피하고, 실제 개발자가
  동료에게 설명하듯 쓴다.
- 모든 문장은 명사형으로 종결한다 (~함, ~됨, ~필요, ~없음).
  존댓말·반말 서술형 종결(~합니다, ~이다, ~해요) 금지.
- 명사를 길게 이어 붙이지 않는다. 한 줄에 하나의 내용만 담는다.
- 프로젝트에서 사용하거나 기술적인 용어는 억지로 번역하지 않고
  그대로 사용한다.
- 억지 번역어 금지: 실제 사람이 쓰는 말로 바꿈.
  "실패 시나리오"는 그대로 사용 가능.
