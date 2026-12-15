# CLI 프로젝트 및 태스크 CRUD

사용자는 터미널에서 프로젝트와 그 태스크를 생성하고, 목록을 보고, 살펴보고, 상태를 다시 정하고, 삭제할 수 있다. 모든 연산은 Obsidian 호환 markdown으로 영속되며, 이후 명령(새 프로세스)이 다시 읽는다.

## 하위 기능

- `project-create-list`는 프로젝트를 만들고 이후 프로세스에서 목록에 표시한다.
- `project-show`는 마일스톤, 리스크, 태스크를 포함한 프로젝트 상세를 표시한다.
- `task-create-list-show`는 프로젝트에 태스크를 만들고 목록과 ID로 다시 읽는다.
- `task-due-date`는 `--due YYYY-MM-DD`로 태스크를 만들고, `task show`에 `DueDate:`를 표시하며, 잘못된 형식이나 불가능한 날짜를 파일 생성 없이 stderr에서 거부한다.
- `task-status`는 todo/in-progress/done을 설정하고 잘못된 상태 텍스트를 거부한다.
- `project-task-delete`는 태스크를 삭제한 뒤 그 태스크들과 함께 프로젝트를 삭제하며, 두 번째 뷰로 증명한다.

## 사용자 관점에서의 진입 방법

- 터미널에서 `dtask project create <name> -d <description>`를 실행한다.
- `dtask project list`와 `dtask project show <id>`를 실행한다.
- `dtask task create <projectId> <title> -d <description> [--due YYYY-MM-DD]`를 실행한다.
- `dtask task list [projectId]`, `dtask task show <id>`, `dtask task status <id> <status>`를 실행한다.
- `dtask task delete <id>`와 `dtask project delete <id>`를 실행한다.

## CLI로 조작하기

전제조건:

- `bash .agents/skills/verify/scripts/doctor.sh`가 `DOCTOR OK`를 보고한다.
- `DTASK_PROJECTS_DIR`가 이 실행이 만든 새 빈 임시 디렉터리를 가리킨다.
- 그 디렉터리에 `Verify Alpha`라는 이름을 가진 프로젝트가 아직 없다.

- **프로젝트 생성.** `npx tsx src/cli/index.ts project create "Verify Alpha" -d "verification fixture"`를 실행하라. 종료 코드 `0`. stdout이 `Created project: proj-... (Verify Alpha)` 패턴과 일치한다. ID를 `PID`로 저장하라.
- **두 번째 프로세스에서 목록 확인.** `npx tsx src/cli/index.ts project list`를 실행하라. stdout에 `PID  Verify Alpha  [0/0 milestones]  (0 tasks)`가 포함된다.
- **태스크 생성.** `npx tsx src/cli/index.ts task create "$PID" "Verify task" -d "check the saved file"`을 실행하라. stdout이 `Created task: task-... (Verify task)` 패턴과 일치한다. ID를 `TID`로 저장하라.
- **다시 읽기.** `npx tsx src/cli/index.ts task list "$PID"`를 실행하라. `TID  Verify task`가 포함된다. `npx tsx src/cli/index.ts task show "$TID"`를 실행하라. `# Verify task`, `Status: ○ todo`, `check the saved file`이 표시된다. `npx tsx src/cli/index.ts project show "$PID"`를 실행하라. `Tasks (1)`에 `Verify task [todo]`가 열거된다.
- **디스크 부수 효과.** `$DTASK_PROJECTS_DIR/$TID.md`를 읽어라. frontmatter에 `id: $TID`, `status: todo`, `project: $PID`가 있다. 본문에 `# Verify task`가 있다. `$DTASK_PROJECTS_DIR/$PID.md`를 읽어라. `## Tasks` 섹션에 `- [[$TID]]`가 포함된다.
- **마감일.** `npx tsx src/cli/index.ts task create "$PID" "Dated task" --due 2026-09-01`을 실행하라. 새 `task show`가 `DueDate: 2026-09-01`을 출력하고 파일에 `dueDate: 2026-09-01`이 있다. `--due 2026-02-30`으로 실행하라. stderr에 `Invalid due date: 2026-02-30. Use: YYYY-MM-DD`가 출력되고 종료는 0이 아니며 새 태스크 파일이 나타나지 않는다.
- **상태 설정.** `npx tsx src/cli/index.ts task status "$TID" done`을 실행하라. stdout: `Updated task $TID → done`. 태스크 파일에 이제 `status: done`과 `completedAt:` 줄이 있다. 새 `task show`도 동의한다.
- **프로젝트 리스크.** CLI에는 리스크 추가 명령이 없다. `$DTASK_PROJECTS_DIR/$PID.md`에 `## Risk`와 함께 `- [ ] High: Payment API dependency`, `- [p] Medium: Designer shortage`, `- [x] Low: Slow CI`를 덧붙인 뒤 `project show "$PID"`를 실행하라. stdout에 `Risks:`와 `○ High:`, `◐ Medium:`, `● Low:` 줄이 포함된다.
- **잘못된 상태.** `npx tsx src/cli/index.ts task status "$TID" bogus`를 실행하라. stdout은 비어 있고 stderr에 `Invalid status: bogus. Use: todo, in-progress, done`이 출력되며 종료 코드는 0이 아니다. 파일은 여전히 `status: done`이다.
- **없는 ID.** 존재하지 않는 프로젝트나 태스크 ID로 명령을 실행하라. 예: `task show task-missing`이나 `task list proj-missing`. stderr에 `Task "task-missing" not found.` 또는 `Project "proj-missing" not found.`가 출력되고 종료 코드는 0이 아니다.
- **태스크 삭제.** `npx tsx src/cli/index.ts task delete "$TID"`를 실행하라. 새 `task list "$PID"`가 `No tasks found.`를 출력하고 `$DTASK_PROJECTS_DIR/$TID.md`에 있는 태스크 파일이 존재하지 않는다(unlink됨).
- **프로젝트 삭제.** `npx tsx src/cli/index.ts project delete "$PID"`를 실행하라. 새 `project list`가 `No projects found.`를 출력하고 `$DTASK_PROJECTS_DIR/$PID.md`가 존재하지 않는다.
- **증명.** 트랜스크립트(모든 명령과 stdout/stderr/종료 코드)와 생성 후 및 상태 변경 후 프로젝트/태스크 파일 사본을 `artifacts/<run-id>/cli-crud/` 아래에 저장하라(현지 한정, gitignored이다. 핵심 출력은 PR/보고에 인용하고 커밋하지 마라).

## 주의할 점

- `DTASK_PROJECTS_DIR` 없이 실행하면 CLI가 조용히 `./projects`를 사용한다. 거기서 증명하면 실제 사용자 데이터를 바꾼다.
- 없음, 잘못된 상태, 잘못된 인덱스 경로는 stderr에 쓰고 0이 아닌 코드로 종료한다. stderr 텍스트와 종료 상태를 함께 단언하라.
- 삭제는 파일을 unlink한다. 경로가 디스크에 없고 새 프로세스 목록에도 없음을 단언하라.
- ID는 생성마다 무작위다(`generateId`). 캡처한 ID를 보간하라. 리터럴 `proj-...` 값은 쓰지 마라.
