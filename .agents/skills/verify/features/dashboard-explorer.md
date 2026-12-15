# Dashboard 및 Explorer 탐색

사용자는 Dashboard에서 TUI를 부팅하고, Tab으로 Explorer 트리로 전환하고, 프로젝트를 확장하고, 태스크를 열고, Space로 그 상태를 순환한다. 모든 변경은 즉시 markdown에 저장된다.

## 하위 기능

- `dashboard-boot`는 시작할 때 헤더, 프로젝트 목록, 태스크 섹션을 표시한다.
- `view-switch`는 Tab으로 Dashboard ↔ Explorer를 토글한다.
- `explorer-open`은 프로젝트를 확장하고 사이드 패널에 태스크 상세를 연다.
- `status-cycle`은 Space로 todo → in-progress → done을 순환하고 각 단계를 영속한다.
- `new-task-due`는 `n`을 누르고 제목을 입력한 뒤, 선택사항으로 `due (YYYY-MM-DD, Enter=skip):`에서 마감일을 입력한다(빈 Enter는 건너뛰고, Esc는 생성을 취소하며, 잘못된 날짜는 오류와 함께 다시 묻고 아무것도 만들지 않는다).
- `description-edit`는 포커스한 태스크에서 `E`를 눌러 `edit description:`에서 한 줄 설명을 편집한다(Enter는 저장하고, 빈 Enter는 지우고, Esc는 취소한다). 여러 줄 설명은 안내 메시지와 함께 거부되고 아무것도 바꾸지 않는다.

## 사용자 관점에서의 진입 방법

- TUI를 실행한다(실제 터미널에서 `npm run dev`이거나 harness가 `<App/>`를 렌더링한다).
- Tab을 눌러 뷰를 전환하고, 이동에는 `j`/`k`를, 프로젝트 확장에는 `l`을, 태스크 열기에는 Enter를, 상태 순환에는 Space를 사용한다.

## e2e harness로 조작하기

전제조건:

- 테스트는 `__tests__/e2e/helpers.tsx`에서 `bootApp`과 `FIXTURES`를 가져오고 `finally`에서 dispose한다.
- 시드: `Alpha Project`는 접힌 상태, `Write parser tests`(todo), `Review dashboard`(in-progress).

- **부팅.** `const h = bootApp(FIXTURES)`. `h.frame()`에 `DTASK`, `Dashboard`, `Alpha Project`, `Write parser tests`, `Upcoming / In Progress (by DueDate) (2)`, 푸터 `Tab:Switch  ↑↓/jk:Navigate`가 포함된다.
- **Explorer로 전환.** `await h.press('\t')`. 프레임에 `Explorer`와 `Project Tree`가 포함되고, 아직 태스크 트리 행 없이 접힌 `▶ Alpha Project`가 표시된다(태스크 제목은 트리 태그 `[focus]` 같은 것 없이 포커스한 프로젝트의 상세 창 Tasks 목록에만 나타난다).
- **확장.** `await h.press('l')`. 프레임에 `▼ Alpha Project`, `○ Write parser tests [focus]`, `◐ Review dashboard`가 표시된다.
- **태스크 열기.** `await h.press('j', '\r')`. 상세에 `Write parser tests`, `○ todo  created: 2026-01-01`, `Cover frontmatter parsing`이 표시된다.
- **한 번 순환.** `await h.press(' ')`. `h.readFile('task-e2e-a')`가 `completedAt:` 줄 없이 `/^status: in-progress$/m` 패턴과 일치한다. `await h.press('k', 'j')` 후 프레임에 `◐ Write parser tests [focus]`가 표시된다.
- **완료로 순환.** 다시 `await h.press(' ')`. 파일이 `/^status: done$/m`과 `/^completedAt: \d{4}-\d{2}-\d{2}T.+$/m` 패턴과 일치한다. 건드리지 않은 `task-e2e-b` 파일은 여전히 `status: in-progress`이다.
- **마감일이 있는 새 태스크.** Explorer에서 `n`을 누르고 제목을 입력한 뒤 Enter를 누른다. 프레임에 `due (YYYY-MM-DD, Enter=skip):`가 표시된다. `2026-09-01`을 입력하고 Enter를 누른다. 새 태스크 파일에 `dueDate: 2026-09-01`이 있다. 마감 프롬프트에서 빈 Enter는 `dueDate:` 줄 없이 태스크를 만든다. 거기서 Esc는 파일을 만들지 않는다. `2026-02-30` 같은 잘못된 날짜는 `Invalid date: 2026-02-30`을 표시하고 파일을 만들지 않은 채 마감 프롬프트에 머문다. `__tests__/e2e/due-date.test.tsx`가 다룬다.
- **설명 편집.** 포커스한 태스크에서 `E`를 누른다. 프레임에 `edit description: <현재 설명>`이 표시된다. 더 많은 텍스트를 입력한다(전역 키 `q`/`r`/`/`/`?`/Tab은 전역 동작이 아니라 입력으로 간다). 그다음 Enter를 누른다. 태스크 파일의 `## Description` 섹션과 상세 패널에 모두 새 텍스트가 표시된다. 빈 Enter(먼저 모두 백스페이스한다)는 설명을 지운다. Esc는 파일을 바이트 단위로 동일하게 유지한 채 취소한다. 설명에 줄바꿈이 포함되면 `E`는 프롬프트를 열지 않는다. 프레임에 `Multi-line descriptions can't be edited here — use Obsidian or Ctrl+E`가 표시되고 파일은 바뀌지 않는다. 도움말(`?`)은 `e`를 Edit title로, `E`를 Edit description으로 열거한다. `__tests__/e2e/description-edit.test.tsx`가 다룬다.
- **증명.** 부팅, 확장, 열기, 두 번의 순환 후 프레임과 두 버전의 파일을 모두 `artifacts/<run-id>/dashboard/` 아래에 저장하라(현지 한정, gitignored이다. 핵심 출력은 PR/보고에 인용하고 커밋하지 마라). `npx vitest run __tests__/e2e/verify-dashboard.test.tsx`로 실행하라.

## 주의할 점

- harness는 인프로세스다. 인스턴스는 순차적으로 실행해야 한다(다음 `bootApp` 전에 `dispose()`). 스토어가 싱글턴이고 `DTASK_PROJECTS_DIR`이 프로세스 전역이기 때문이다.
- 확장은 `l`을 사용한다(축소/접기 키 `→`/`h`는 Explorer 상대적이다). 확장 전에 `j`를 누르면 태스크 안으로가 아니라 프로젝트 행을 지나쳐 이동한다.
- 프레임 텍스트는 harness 너비에 고정된 터미널 출력이다. 전체 프레임 일치가 아니라 안정적인 부분 문자열(제목, 심볼, 상태 단어)을 단언하라.
- harness에서는 `q`를 누르지 마라. 종료는 실제 터미널에서 프로세스 종료를 겨냥한다. `dispose()`가 harness 정리다.
