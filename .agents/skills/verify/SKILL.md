---
name: verify
description: 사용자가 하듯이 dtask를 조작하라. CLI 명령(npx tsx src/cli/index.ts)을 DTASK_PROJECTS_DIR 격리와 함께 쓰고, Ink TUI는 기존 e2e harness(__tests__/e2e/helpers.tsx bootApp)를 통해 조작하며, stdout, 렌더링된 프레임, 디스크의 markdown 파일로 동작을 증명하라. 이 저장소에서 CLI, TUI 뷰/키, 검색, 태스크/프로젝트 영속성에 대한 사용자 대면 변경을 검증할 때 사용하라.
---

# dtask 검증

dtask에는 사용자 표면이 두 가지 있다. commander CLI(`src/cli/index.ts`, 에이전트 표면)와 Ink TUI(`src/tui/App.tsx`, 사람 표면)다. 둘 다 같은 Obsidian 호환 markdown 스토어를 읽고 쓴다. 빌드 단계도 서버도 없다. `tsx`가 TypeScript를 직접 실행한다.

**기능 지도 먼저:** `.agents/skills/verify/features/README.md`를 읽고, 그다음 증명하려는 기능의 파일을 읽어라. 편리한 진입점 하나만 조작하는 증명은 지도에 다른 진입점이 있을 때 불완전하다. 조작할 수 없었던 각 진입점은 이유와 함께 보고하라.

## 실행

### CLI (계속 살려둘 프로세스 없음)

각 CLI 호출은 새 프로세스이며 시작할 때 디스크에서 스토어를 불러온다(`src/core/store.ts`의 `getStore()`). 실행은 의존성을 한 번 설치(`npm install`)한 뒤 각 명령을 격리한 데이터 디렉터리로 실행하는 것이다.

```bash
export DTASK_PROJECTS_DIR="$(mktemp -d)"   # 절대 빼지 마라: 기본값은 ./projects (실제 사용자 데이터)
npx tsx src/cli/index.ts project create "Verify Alpha" -d "verification fixture"
npx tsx src/cli/index.ts project list
```

준비 완료는 `project list`가 0으로 종료되는 것이다. 빈 디렉터리에서는 `No projects found.`를 출력하고 디렉터리(`ensureProjectsDir`)를 만든다. 명령어 외에 별도 시딩(seeding)은 없다. 여정은 자체 프로젝트/태스크를 만들거나 아래 픽스처 파일을 사용한다.

### TUI (자동화: 인프로세스 harness; 수동: 실제 터미널)

자동화 증명은 기존 harness를 사용한다. 이 harness는 `ink-testing-library`로 실제 `<App/>`를 렌더링하고 stdin에 실제 키 입력을 쓰며, 결과 프레임과 `mkdtemp` 디렉터리의 markdown 파일을 읽는다(`__tests__/e2e/helpers.tsx`, `bootApp(FIXTURES)`). vitest로 실행하라(아래 "조작" 참조).

수동 스모크만 해당한다. 실제 TTY에서 `DTASK_PROJECTS_DIR=<scratch> npm run dev`를 실행해 `DTASK` / `Dashboard` 프레임을 기대하고, `q`로 종료한다. 자동화 harness 안에서는 `q`를 누르지 마라. 그것은 언마운트가 아니라 프로세스 종료를 겨냥한다.

스토어는 프로세스 전체 싱글턴이고 `DTASK_PROJECTS_DIR`은 프로세스 전역이므로, 인프로세스 harness 인스턴스는 **순차적으로** 실행해야 한다. `bootApp(...)` … `h.dispose()` … 다음 인스턴스 순이다. CLI 프로세스에는 그런 제한이 없다. 서로 다른 데이터 디렉터리로 CLI를 병렬로 조작해도 된다.

## 점검

읽기 전용 검사 한 번으로 "이 체크아웃을 조작해 볼 가치가 있는가?"에 답할 수 있다.

```bash
bash .agents/skills/verify/scripts/doctor.sh
```

이 검사는 Node + `tsx`가 실행되는지, `dtask --help`가 0으로 종료되는지, 새 임시 디렉터리에 대한 `project list`가 `./projects`가 아닌 임시 디렉터리에 환경 격리가 적용됐음을 증명하는 `No projects found.`를 출력하는지 확인한다. 이상해 보일 때마다, 그리고 증명 실행 전에 가장 먼저 실행하라.

## 조작

### CLI 조작법

- `DTASK_PROJECTS_DIR`을 실행용 새 `mkdtemp -d`로 설정하라. 아래의 모든 명령은 문자 그대로다. 명령마다 stdout/stderr/종료 코드를 캡처하라.
- stdout에서 ID를 파싱하라. `Created project: <id> (<title>)`, `Created task: <id> (<title>)`. ID는 무작위(`generateId`)이므로 절대 하드코딩하지 마라.
- 명령어: `project list|create <name> [-d desc]|show <id>|delete <id>`, `task list [projectId]|create <projectId> <title> [-d desc]|show <id>|status <id> <todo|in-progress|done>|delete <id>`, `milestone list <projectId>|add <projectId> <date> <title>|update <projectId> <index> <future|active|done>`, `subtask add <taskId> <text>|toggle <taskId> <index>`.
- 잘못된 상태, 잘못됐거나 범위를 벗어난 인덱스, 없는 ID는 stderr에 오류를 쓰고 0이 아닌 코드로 종료한다. stderr 텍스트와 종료 코드를 함께 단언하라. 성공한 명령은 종료 코드 0을 유지한다.
- `project show`는 프로젝트에 리스크가 있을 때 `## Risk` 섹션에서 `Risks:`를 출력한다. CLI에는 리스크 추가 명령이 없다(FR-07은 코드만 있다). 따라서 리스크 여정은 먼저 프로젝트 markdown에 `## Risk` 줄을 시딩한다.

### TUI 조작법 (기존 harness, 새 harness 코드 없음)

`__tests__/e2e/tui-to-disk.test.tsx`의 패턴을 따르라. `__tests__/e2e/helpers.tsx`의 `bootApp(FIXTURES)`는 임시 디렉터리에서 `Alpha Project`에 태스크 `Write parser tests`(todo)와 `Review dashboard`(in-progress)를 시딩한다. 키는 그 테스트가 쓰는 리터럴과 동일하게 `h.press(...)`로 입력한다. Tab `'\t'`, Enter `'\r'`, 위/아래 `'k'`/`'j'`, 확장 `'l'`, 공백 `' '`, 그리고 검색/입력을 위한 인쇄 가능 문자 하나씩이다. `h.frame()` 내용과 `h.readFile(id)` markdown으로 단언하라. 파일이 진실이다(예: `/^status: done$/m`, `/^completedAt: \d{4}-/`). 항상 `finally`에서 `h.dispose()`를 호출하라.

증명 테스트는 `__tests__/e2e/verify-<feature>.test.tsx`로 작성하고 정확히 그 파일만 실행하라.

```bash
npx vitest run __tests__/e2e/verify-dashboard.test.tsx
```

## 증거

기준은 이것이다. 실제 사용자 경로를 실행하고, 행동**과** 그 결과 상태를 캡처하며, 화면에 보이는 것과 함께 디스크 부수 효과를 확인하라.

- CLI 증명: 전체 트랜스크립트(명령어, stdout, stderr, 종료 코드)와 명령이 쓴/삭제한 markdown 파일. 변경은 **두 번째 독립 뷰**가 동의할 때만 증명된다. 이후 CLI 명령(새 프로세스에서 `show`/`list`)이거나 파일 내용 자체다.
- TUI 증명: 키 입력 순서 전후 프레임**과** `readFile` 내용. 화면만으로 단언하면 자동 저장(NFR-03: 모든 변경은 즉시 디스크에 닿는다)을 증명하지 못한다.
- 삭제 증거: `deleteFileFromDisk`는 `unlinkSync`로 파일을 unlink하고 이미 없는 파일도 허용한다(`src/storage/crud.ts`). 삭제한 ID의 경로가 존재하지 않음을 단언하고, 두 번째 CLI 프로세스나 디스크 목록으로 그 ID가 목록에도 없음을 확인하라.
- 영속성 경로에 모킹 없음: harness는 임시 디렉터리에서 실제 스토어, 파서, 파일시스템을 사용한다. 모킹은 프로덕션 코드가 이미 분리한 경계에서만 하라.
- 증명 산출물은 `.agents/skills/verify/artifacts/<run-id>/` 아래 로컬에 보관하라. `<run-id>`는 `YYYYMMDD-HHMMSS-<feature>`다(gitignored이므로 실행 트랜스크립트/프레임을 커밋하지 마라. 대신 핵심 출력과 재현 명령을 PR/보고에 인용하라). 파일 이름은 기능과 단계로 정하라. 예: `cli-crud/transcript.txt`, `cli-crud/task-after-status.md`, `dashboard/final-frame.txt`. 모든 산출물에는 사용한 기능 파일과 진입점을 함께 적어라.

## 정리

- CLI: `rm -rf "$DTASK_PROJECTS_DIR"` — 이 실행이 `mkdtemp`로 만든 정확한 임시 디렉터리만 지워라. `./projects`나 실행이 만들지 않은 디렉터리는 절대 지우지 마라. 종료할 서버 프로세스는 없다. 프로세스 이름으로 절대 죽이지 마라.
- TUI harness: `h.dispose()` (언마운트하고, 스토어 싱글턴을 리셋하고, 환경을 복원하고, 임시 디렉터리를 제거한다).
- `__tests__/e2e/` 아래에 만든 임시 증명 테스트는 출력을 로컬 산출물에 캡처한 뒤에만 제거하라. 로컬에 유지하라(gitignored이므로 커밋하지 마라). 정리는 인스턴스와 임시 상태를 제거한다. `artifacts/<run-id>/`의 로컬 증거는 **절대로** 제거하지 않는다.

## 헬퍼

- `bash .agents/skills/verify/scripts/doctor.sh` — 읽기 전용 준비 점검(위 참조). 실행 파일이다. 자체 임시 디렉터리를 만들고 제거한다.
- `__tests__/e2e/helpers.tsx` — `bootApp(fixtures)` / `FIXTURES` / `Harness` (`frame`, `press`, `waitForFrame`, `readFile`, `fileExists`, `listFiles`, `dispose`). 재사용하라. 병렬 TUI harness는 쓰지 마라.
- `__tests__/e2e/tui-to-disk.test.tsx` — dashboard→explorer 상태 순환, 검색 점프, `n` 태스크 생성의 동작 예시다. 키 리터럴과 단언 형태를 복사하라.

앱이 바뀔 때 기능 지도를 정직하게 유지하라: `/maintain-verification-skill`.
