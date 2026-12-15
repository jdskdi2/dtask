# dtask 검증 지도

이 디렉터리는 dtask의 사용자 대면 동작을 검증하기 위한 유지보수 대상 원본이다. 앱을 조작하기 전에 이 인덱스를 읽고, 그다음 맞는 기능 파일을 조작법으로 사용하라.

## 기준선 전제조건

- `bash .agents/skills/verify/scripts/doctor.sh`를 실행하고 `DOCTOR OK`를 요구하라.
- CLI 여정은 `DTASK_PROJECTS_DIR`을 실행용 새 `mkdtemp -d`로 설정한다. 기본 데이터인 `./projects`는 절대 조작하지 마라.
- TUI 여정은 `__tests__/e2e/helpers.tsx`의 `bootApp(FIXTURES)`를 사용한다. 프로젝트 `Alpha Project`(`proj-e2e-one`)와 태스크 `Write parser tests`(todo, 태그 `focus`), `Review dashboard`(in-progress)가 임시 디렉터리에 있으며, 인스턴스 사이에 `dispose()`를 두고 순차적으로 조작한다.
- ID는 stdout에서 캡처하라(`Created project: <id>`, `Created task: <id>`). ID는 무작위다.

## 조작 규약

- 각 조작법은 전제조건에 달리 적지 않는 한 기준선 상태에서 시작하라.
- 모든 명령은 문자 그대로 취급하라. 인용한 이름과 플래그는 바꾸지 마라.
- CLI 행동은 실행의 `DTASK_PROJECTS_DIR`과 함께 `npx tsx src/cli/index.ts ...`로 실행한다.
- TUI 행동은 `bootApp` harness로 실행한다. `h.press(...)` 키 리터럴, `h.frame()` 단언, `h.readFile(id)`로 디스크 결과를 확인한다.
- 시딩 데이터는 실행의 임시 디렉터리를 통해서만 복원하거나 버려라. 정리 중에는 증명 산출물을 제거하지 마라(로컬에 있고 gitignored이다. 커밋하지 마라).

## 증명과 건너뜀 보고

- 최종 화면만이 아니라 사용자 행동과 그 결과 상태를 캡처하라.
- CLI 증명에는 명령어, stdout, stderr, 종료 코드와 쓴 markdown 파일을 포함하라.
- TUI 증명에는 전후 프레임과 `readFile` 내용을 포함하라.
- 변경은 두 번째 독립 뷰가 동의할 때만 증명된다(이후 CLI 프로세스, 다시 그린 프레임, 파일 자체).
- 모든 산출물에는 사용한 기능 ID와 진입점을 함께 기록하라(로컬 `.agents/skills/verify/artifacts/<run-id>/`에 보관하며 gitignored이다. 트랜스크립트를 커밋하는 대신 핵심 출력을 PR/보고에 인용하라).
- 도달할 수 없는 경로는 시도한 명령어와 충족되지 않은 전제조건과 함께 보고하라. 건너뛴 진입점을 다른 경로로 검증한 것처럼 보고하지 마라.

## 기능 항목 계약

각 기능 파일은 H1 제목과 사용자 눈에 보이는 동작을 설명하는 단락 하나로 시작한다. 그다음 순서대로 정확히 네 개의 H2 섹션을 사용한다.

1. `하위 기능`은 각 동작마다 한 줄씩 짧은 ID를 열거한다.
2. `사용자 관점에서의 진입 방법`은 모든 사용자 진입점을 열거한다.
3. `<harness>로 조작하기` 섹션은 `전제조건:`으로 시작하고, 각 사용자 행동에 정확한 명령어와 관찰 가능한 결과를 짝지은 레이블이 붙은 불릿을 사용한다.
4. `주의할 점`은 검증 실행을 낭비하게 하거나 무효로 만들 수 있는 함정을 열거한다.

구현 세부사항은 지도에서 빼라. 사용자 경로, 안정 핸들, 필요한 상태, 명령어, 관찰 가능한 증명만 적어라.

## 기능

- [CLI 프로젝트/태스크 CRUD](./cli-project-task-crud.md)는 CLI를 통한 프로젝트 생성/목록/상세/삭제와 태스크 생성/목록/상세/상태/삭제를 다루며, 프로젝트 리스크와 디스크 증명을 포함한다.
- [Dashboard와 Explorer](./dashboard-explorer.md)는 e2e harness를 통한 TUI 부팅, Tab 뷰 전환, 트리 확장, 태스크 상세, Space 상태 순환을 다룬다.
- [검색 오버레이](./search.md)는 두 뷰 모두에서의 `/` 검색, 실시간 일치 개수, Enter로 태스크 점프, 점프 후 저장되는 상태 변경을 다룬다.
- [하위 태스크와 링크](./subtasks-and-links.md)는 CLI/TUI에 표시되는 인라인 하위 태스크와 `[[wikilink]]` 파일 링크를 다루며, CLI milestone과 subtask 명령도 포함한다.
