# 하위 태스크와 wikilink 참조

태스크는 본문에 인라인 체크리스트 하위 태스크를 갖고, `[[wikilink]]`으로 다른 태스크 파일을 참조할 수 있다. CLI 상세 뷰와 TUI 모두 이들을 표시하고, 프로젝트의 `## Tasks` 목록은 구성원 태스크 파일을 링크한다.

## 하위 기능

- `inline-subtasks-show`는 태스크의 Subtasks 섹션 아래에 `- [ ]` / `- [x]` 체크리스트 항목을 표시한다.
- `inline-subtasks-cli-edit`는 `subtask add`와 `subtask toggle`로 인라인 하위 태스크를 추가하고 토글한다.
- `milestones-cli`는 `milestone add`, `milestone list`, `milestone update`로 프로젝트 마일스톤을 추가하고, 목록을 보고, 갱신한다.
- `milestone-set-date`는 `milestone set-date`로 사유와 함께 마일스톤 날짜를 바꾸고, 이전 날짜·새 날짜·사유를 `## Milestone Changes` 이력에 기록한다.
- `file-links-show`는 링크된 파일 하위 태스크와, 대상을 불러올 수 없을 때 ID로 표시하는 깨진 참조를 표시한다.
- `project-task-links`는 프로젝트의 wikilink 목록에서 가져온 구성원 태스크를 `project show`에 표시한다.

## 사용자 관점에서의 진입 방법

- 하위 태스크가 있는 태스크에 대해 `dtask task show <id>`를 실행한다.
- `dtask subtask add <taskId> <text>`와 `dtask subtask toggle <taskId> <index>`를 실행한다.
- `dtask milestone list <projectId>`, `dtask milestone add <projectId> <date> <title>`, `dtask milestone update <projectId> <index> <status>`를 실행한다.
- `dtask milestone set-date <projectId> <index> <YYYY-MM-DD> <reason...>`를 실행한다(날짜 변경 사유는 필수다).
- 구성원 태스크가 있는 프로젝트에 대해 `dtask project show <id>`를 실행한다.
- TUI Explorer를 열고 태스크를 선택해 상세 패널에 하위 태스크와 참조를 본다.

## CLI와 e2e harness로 조작하기

전제조건:

- CLI: `DTASK_PROJECTS_DIR`는 새 임시 디렉터리다. 파일 하위 태스크 픽스처는 markdown 파일을 먼저 써서 시딩하라(CLI에는 하위 태스크 링크 명령이 없다. 아래 "주의할 점" 참조).
- Harness: 본문에 인라인 체크리스트와 `## Subtasks` 아래의 `- [[child-id]]` 줄을 모두 가진 태스크가 있는 픽스처 집합으로 `bootApp`을 실행한다.

- **인라인 하위 태스크 (CLI).** 본문에 다음을 포함하는 태스크 파일을 써라. `## Subtasks`, `- [ ] first step`, `- [x] second step`. `npx tsx src/cli/index.ts task show <id>`를 실행하라. stdout에 `first step`과 `second step`을 열거하는 `Subtasks:` 섹션이 표시된다.
- **인라인 하위 태스크 편집 (CLI).** 프로젝트와 태스크를 만든 뒤 `subtask add "$TID" "First step"`, `subtask add "$TID" "Second step"`, `subtask toggle "$TID" 0`을 실행하라. 각 명령은 `0`으로 종료하고 `Added subtask to ...` 또는 `Toggled subtask 0 → done`을 출력한다. `task show "$TID"`에 `● First step`과 `○ Second step`이 표시되고, `$DTASK_PROJECTS_DIR/$TID.md`에 `- [x] First step`과 `- [ ] Second step`이 포함된다.
- **Milestone 명령 (CLI).** `milestone add "$PID" 2026-08-01 "Launch"`를 실행하라(종료 코드 `0`). 그다음 `milestone list "$PID"`가 `[0] ○ 2026-08-01: Launch`를 출력한다. `milestone update "$PID" 0 active`를 실행하라(종료 코드 `0`, `Updated milestone 0 → active` 출력). 새 `milestone list "$PID"`가 `[0] ◐ 2026-08-01: Launch`를 출력하고, `$DTASK_PROJECTS_DIR/$PID.md`에 `- [>] 2026-08-01: Launch`와 `## Milestone Changes`가 포함된다.
- **Milestone set-date (CLI).** 바로 앞 불릿이 남긴 active 마일스톤에 대해 `milestone set-date "$PID" 0 2026-09-15 vendor delay`를 실행하라. 종료 코드는 `0`이고 `Updated milestone 0 → 2026-09-15`를 출력한다. 새 `milestone list "$PID"`는 `[0] ◐ 2026-09-15: Launch`를 출력하고 이전 날짜 `2026-08-01`은 포함하지 않는다. `$DTASK_PROJECTS_DIR/$PID.md`에 `- [>] 2026-09-15: Launch`가 포함되고, `## Milestone Changes`의 이력 줄(설명 형태: `<제목> 일정이 <이전 날짜>에서 <새 날짜>로 변경됨 (사유: <reason>)`)에 `Launch`, `2026-08-01`, `2026-09-15`, `vendor delay`가 모두 포함된다. 같은 날짜 `2026-09-15`로 다시 실행하면 여전히 `Updated milestone 0 → 2026-09-15`를 출력하지만 파일은 바이트 단위로 바뀌지 않는다(no-op). 불가능한 날짜(`2026-02-30`), 잘못된/범위를 벗어난 인덱스, 없는 프로젝트, 사유 누락은 stderr에 오류를 출력하고 0이 아닌 코드로 종료하며 `Updated milestone`을 출력하지 않고 파일도 바꾸지 않는다.
- **인라인 하위 태스크 (harness).** 같은 픽스처를 부팅한 상태로 Explorer에서 태스크를 열어라(`\t`, 확장 `l`, 필요하면 `j`/`\r`). 상세 프레임에 두 체크리스트 텍스트가 모두 포함된다.
- **파일 링크 (CLI).** 부모 픽스처는 `## Subtasks` 아래에 `- [[task-child]]`를 열거하고 `task-child.md`가 존재한다. `task show <parent-id>`가 자식 제목과 `[task-child]`가 있는 `File subtasks:` 섹션을 출력한다. `task-child.md`가 없으면 대신 원본 ID를 출력한다. 그 깨진 참조 렌더링이 단언할 관찰 가능한 동작이다.
- **프로젝트 링크.** `npx tsx src/cli/index.ts project show <pid>`가 `Tasks (N):` 뒤에 상태 심볼과 함께 각 구성원 제목을 출력한다. 이는 프로젝트의 `## Tasks` wikilink가 이끈다.
- **잘못된 상태와 인덱스 (CLI).** `milestone update "$PID" 0 bogus`, `milestone update "$PID" abc active`, `milestone update "$PID" 9 active`, `subtask toggle "$TID" abc`는 stderr에 오류를 출력하고 0이 아닌 코드로 종료한다. 없는 프로젝트나 태스크 ID도 0이 아닌 코드로 종료한다.
- **증명.** 픽스처 파일, `task show`/`project show` 트랜스크립트, harness 상세 프레임을 `artifacts/<run-id>/subtasks/` 아래에 저장하라(현지 한정, gitignored이다. 커밋하지 마라).

## 주의할 점

- `subtask add|toggle`은 인라인 체크리스트 하위 태스크만 편집한다. 파일 하위 태스크 링크(`[[wikilink]]` 부모와 자식 관계)에는 여전히 CLI 명령이 없다. markdown에 시딩하라.
- 마일스톤 상태는 `future`, `active`, `done`을 받는다. 마일스톤과 하위 태스크 인덱스는 0부터 시작하는 음이 아닌 정수이며, 범위를 벗어난 값은 0이 아닌 코드로 종료한다. `milestone set-date`는 유효한 `YYYY-MM-DD` 날짜와 빈 값이 아닌 사유를 요구한다.
- 잘못된 상태, 잘못된 인덱스, 없는 ID는 stderr에 오류를 쓰고 0이 아닌 코드로 종료한다. 성공한 명령은 종료 코드 `0`을 유지한다.
- `## Subtasks` 본문 섹션이 없는 태스크 파일은 빈 하위 태스크 목록으로 파싱된다. 그러면 `task show`는 해당 섹션을 완전히 생략한다. 출력이 없는 것은 실패가 아니다.
- harness `FIXTURES` 시드에는 하위 태스크가 없다. 공용 시드를 편집하는 대신 이러한 여정에는 사용자 정의 픽스처 레코드를 `bootApp`에 넘겨라.
