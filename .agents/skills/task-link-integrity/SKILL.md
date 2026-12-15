---
name: task-link-integrity
description: src/core/store.ts에서 dtask의 프로젝트/태스크/부모 링크 무결성과 태스크 상태 규칙을 docs/requirements.md §4.4–4.5와 대조해 검증하라. 변경이 store.createTask/deleteTask/deleteProject/addFileSubtask/cycleTaskStatus/updateTaskStatus, src/core/types.ts의 parent/project/fileSubtaskIds/taskIds 필드, src/storage/parser.ts에서의 (역)직렬화, 또는 src/storage/crud.ts의 삭제/unlink/로드 동작에 닿을 때마다 사용하라.
---

# 태스크 링크 무결성 (형식 검증)

## 속성, 쉬운 말로

**속성:** 모든 스토어 연산 이후에 프로젝트, 태스크, 부모 태스크 사이의 모든 링크는 존재하는 대상을 가리키고, 링크의 양쪽이 일치한다. 프로젝트는 `project` 필드가 자신을 가리키는 태스크를 정확히 열거하고, 부모는 `parent` 필드가 자신을 가리키는 태스크를 정확히 열거한다. 태스크 상태는 `todo | in-progress | done`에 머물고, `todo → in-progress → done → todo`로 순환하며, `completedAt`은 상태가 `done`일 때 정확히 존재한다.

**깨지면 해로움:** dtask의 데이터는 사용자의 markdown 파일이다. 매달린 `parent:`나 낡은 `[[wikilink]]`는 Obsidian에서 그 그래프를 조용히 오염시키고, 잘못된 연쇄 삭제는 사용자가 여전히 필요로 하는 태스크를 지우거나 고아로 만들 수 있다. 테스트가 이런 경우에 닿는 경우는 드물다. 링크한 뒤 삭제하고 다시 불러오는 특정 순서가 필요하기 때문이다. 한 번의 호출만으로는 닿지 않는다.

요구사항 근거: `docs/requirements.md` §4.2(부모 `## Subtasks` wikilink가 진실 공급원이고 자식 `parent:`는 조회용 캐시다), §4.4(삭제 전파: 프로젝트를 삭제하면 그 태스크들을 삭제하고, 부모 태스크를 삭제하면 자식의 `parent` 필드만 제거한다), §4.5(상태 순환).

## 이 도구를 쓰는 이유

이 저장소의 이 TypeScript 코드에서 실행되는 SMT 기반 검증기는 없고, 손으로 쓴 TLA+ 모델은 `store.ts`를 실행하는 대신 모델링하므로 발산 위험이 곧 위험이다. 그래서 검사는 **실제 코드**(`getStore()`를 통한 `createStore`, 임시 디렉터리에서 `parser.ts`/`crud.ts`를 통한 실제 직렬화/파싱 왕복)를 생성한 연산 순서에 대해 실행하고 매 단계마다 불변식을 단언하며, 매번 디스크에서 다시 불러온다. 단계 원자성은 코드와 일치한다. 각 스토어 메서드는 반환하기 전에 동기적으로 영속한다.

비용: 양쪽 모드 모두 몇 초 안에 끝나고 새 의존성은 없다(`npx tsx`, 이미 devDependency다). 무작위 모드에는 결정적 시드가 있다.

## 실행 방법

저장소 루트에서 실행하라.

```bash
# 결정적 시나리오 (링크/삭제/재부모지정/순환 사례)
npx tsx .agents/skills/task-link-integrity/scripts/check-invariants.ts --scenarios

# 생성된 순서: --seed S는 시드 S..S+R-1을 실행하며 각 최대 --ops개 연산
npx tsx .agents/skills/task-link-integrity/scripts/check-invariants.ts --seed 1 --runs 100 --ops 30
```

종료 코드 `0`은 검사한 모든 순서가 지켰다는 뜻이다. 종료 코드 `1`은 실행/시나리오마다 첫 위반을 다음과 같이 출력한다.

```text
FAIL <label> [<invariant>] <detail>
  history: op -> op -> ...
```

이력은 스토어 연산 말로 표현한 반례(counterexample)다. 태스크/프로젝트 ID는 실행마다 다르다(`generateId`는 `Math.random`을 사용한다). 재현 가능한 부분은 연산 순서의 모양이다.

각 단계는 `DTASK_PROJECTS_DIR`로 새 `mkdtemp` 디렉터리에 대해 실행된다(`src/storage/crud.ts:projectsDir` 참조). 스크립트는 이전 환경 변수 값을 복원하고 임시 디렉터리를 삭제한다. `projects/`는 절대 건드리지 않는다.

### 불변식 이름

| 불변식 | 의미 |
|---|---|
| `project-taskids-exist` / `task-project-exists` | 어떤 목록이나 필드도 없는 프로젝트/태스크를 가리키지 않는다 |
| `project-task-bidirectional` | 프로젝트 `taskIds` ⇔ 태스크 `project` 필드, 양방향 |
| `task-parent-exists` / `file-subtasks-exist` | 어떤 자식도 없는 부모를 가리키지 않고 그 반대도 마찬가지다 |
| `parent-child-bidirectional` | 부모 `fileSubtaskIds` ⇔ 자식 `parent` 필드, 양방향 |
| `task-parent-not-self`, `*-unique` | 자기 자신을 부모로 삼지 않고, 목록 항목 중복이 없다 |
| `task-status-enum`, `completedat-iff-done` | 상태는 유효한 값이다. `completedAt`은 `done`일 때만 존재한다 |
| `cycle-transition`, `set-status-transition` | `cycleTaskStatus`/`updateTaskStatus`가 예상 상태에 착지한다(무작위 모드 사후조건) |

## 커버리지 기록

커밋 `d27a1867358bf83362eec540be5095829ab409ae` 시점에 마지막으로 동기화된 것이 확인됐다. 검사기가 새 커밋의 코드를 여전히 설명한다고 확인한 뒤에만 이 커밋을 앞으로 옮겨라(양쪽 모드를 재실행하라). 이 커밋 이후 대상 파일 중 하나라도 바뀌었다면 재확인하기 전까지 검증은 낡은 것으로 취급하라.

대상 코드:

- `src/core/store.ts` — `createProject`, `deleteProject`, `createTask`, `deleteTask`, `addFileSubtask`, `cycleTaskStatus`, `updateTaskStatus`, `addInlineSubtask`, `toggleInlineSubtask`. 매 단계 이후 `resetStore()`/`getStore()`로 다시 불러오는 동작은 `loadAllFromDisk`도 다룬다.
- `src/storage/parser.ts` — `parent:`, `project:`, `## Tasks`, `## Subtasks` 필드에 대한 `serializeTask`/`serializeProject`와 `parseTask`/`parseProject`(다시 불러오기로 실행된다).
- `src/storage/crud.ts` — `DTASK_PROJECTS_DIR`, 삭제 시 쓰기/unlink(`deleteFileFromDisk`는 `unlinkSync`로 파일을 제거하고 `ENOENT`를 무시한다. 로더는 없는 파일을 없을 것으로 본다), `loadAllFromDisk`.
- `src/core/types.ts` — `Task.parent/project/fileSubtaskIds/status/completedAt`, `Project.taskIds`.

대상 연산: 프로젝트/태스크 생성, 파일 하위 태스크 링크 추가, 상태 순환/설정, 인라인 하위 태스크 추가/토글, 태스크 삭제, 프로젝트 삭제.

대상 아님: 마일스톤과 리스크 연산. 제목/설명 갱신. 연산 사이에 Obsidian에서 파일을 손으로 편집하는 것(외부 편집은 다시 불러오기로만 보이고 생성되지 않는다). 같은 디렉터리를 동시에 편집하는 dtask 프로세스 둘. 부모 순환(`addFileSubtask A->B` 다음 `B->A`는 양방향 검사를 통과한다. 요구사항이 명시하지 않으므로 비순환성은 단언하지 않는다). `--ops` 단계를 넘는 상한이나 생성 순서가 만드는 입력보다 큰 입력.

## 실패 읽기: 실제 버그 vs 모델링 오류

이력이 대상 연산만 사용하고 위반한 불변식이 위 §4.2/§4.4/§4.5로 거슬러 올라갈 때는 **코드의 실제 버그**로 취급하라. 이력의 용어로 보고하라("A, B를 만들고, A->B로 링크하고, A를 삭제했다 → B.parent가 여전히 A를 가리킨다").

다음 경우에는 먼저 **모델링 오류**를 의심하라. 검사기가 제약하는 대로 스토어 API로는 만들 수 없는 순서일 때(검사기는 기존 프로젝트에만 태스크를 만들고 서로 다른 기존 태스크만 링크한다). 예상한 불변식이 위 표에 없을 때(예: 비순환성, 또는 프로젝트 `## Tasks` 목록에 없는 항목을 손으로 쓴 파일의 `project` 필드 일치 여부. 디스크에서 다시 불러온 뒤 로더는 적힌 목록을 신뢰하고 §4.2는 wikilink 목록을 진실 공급원으로 삼는다).

심각도용 도달 가능성 메모: `deleteTask`/`deleteProject`는 CLI와 TUI에서 도달 가능하고, 링크를 운반하는 파일은 Obsidian에서 손으로 만들 수 있으므로 링크 후 삭제 실패는 오늘날 사용자가 도달할 수 있다. `addFileSubtask`는 현재 `src/`에 호출자가 없다(스토어 API/코드 전용, FR-14). 따라서 재부모지정 실패는 호출자가 생기기 전까지 API 계약 위반이다.

## 검증 결과 (위 커밋 기준)

`--scenarios`는 **6/6 통과**를 보고한다.

- `delete-child` — 자식을 삭제하면 부모의 `fileSubtaskIds`에서 메모리와 디스크 모두에서 제거된다.
- `delete-parent` — 부모를 삭제하면 살아남은 자식들의 `parent` 필드를 지우면서 자식 태스크는 유지한다.
- `reparent-child` — 재부모지정은 옛 부모의 `fileSubtaskIds`에서 자식을 제거하고 새 부모 아래 양쪽에 자식을 열거한다.
- `delete-project-of-parent` — 프로젝트를 삭제하면 다른 프로젝트에 있는 살아남은 자식들의 `parent`를 지운다.
- `cycle-status` — 상태가 `todo → in-progress → done → todo`로 순환하며 `completedAt` 일관성을 유지한다.
- `delete-project-cascade` — 프로젝트를 삭제하면 그 구성원 태스크와 파일을 제거하면서 다른 프로젝트는 그대로 둔다.

무작위 모드 `npx tsx .agents/skills/task-link-integrity/scripts/check-invariants.ts --seed 1 --runs 100 --ops 30`는 `PASS random runs=100 opsPerRun<30 steps=3000 seeds=1..100`을 보고한다.

이전 핸드오프 발견 사항(`delete-parent`, `delete-project-of-parent`, `reparent-child`)은 커밋 `ccee18883cc2d3c063d0446372ff509c437ef4ab`에서 제품 코드로 수정됐다. 검사기 불변식과 시나리오는 바뀌지 않았다. 현재 동기화 커밋은 `deleteFileFromDisk`가 파일을 unlink하도록 바꾸며, 없는 파일은 없는 것으로 다시 불러오므로 검사기 양쪽 모드는 계속 통과한다.

## 동작이 의도적으로 바뀔 때 검증 갱신하기

1. 약속 자체가 바뀌면 제품 코드와 요구사항을 먼저 바꿔라(저장소 워크플로는 `AGENTS.md` 참조).
2. 불변식 표와 `check-invariants.ts`를 새 약속에 맞게 갱신하라. 빨간 실행을 초록으로 만들려고만 편집하지 마라.
3. 양쪽 모드를 재실행하고, 닿은 파일에 대해 커버리지 기록을 다시 확인하고, 동기화 커밋을 옮겨라.
4. 의도한 변경이 연산이나 필드를 제거하면, 조용히 무동작이 되도록 두는 대신 해당 시나리오와 무작위 연산을 삭제하라.

미검사 변경 이후에도 이 스킬을 계속 맞춰 나가라: `/maintain-formal-verification-skill`.
