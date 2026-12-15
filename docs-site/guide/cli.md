# CLI 작업 흐름

스크립트, 일괄 처리, AI 에이전트 호출용. `npm run cli --`로 실행:

```bash
npm run cli -- project list
```

전체 인자는 [CLI 명령 레퍼런스](../reference/cli.md).

## 프로젝트/작업 생성

```bash
npm run cli -- project create "Web" -d "사이트 개편"
npm run cli -- project list
```

`project create`가 새 프로젝트 ID를 출력하고, 이후 명령에 그 ID를 씁니다. `task create` 첫 인자는 프로젝트 ID:

```bash
npm run cli -- task create <projectId> "로그인 페이지 구현" -d "OAuth 지원"
npm run cli -- task list <projectId>
```

`task list`에서 프로젝트 ID 생략 시 전체 작업.

## 조회/수정

```bash
npm run cli -- project show <projectId>
npm run cli -- task show <taskId>
npm run cli -- task status <taskId> in-progress
```

`project show`: 제목/ID/설명/시각/마일스톤/리스크/작업. `task show`: 제목/ID/상태/부모/설명/인라인·파일 하위. `task status`는 `todo`, `in-progress`, `done`만.

마일스톤과 인라인 하위 작업도 CLI로 다룰 수 있습니다.

```bash
npm run cli -- milestone add <projectId> 2026-08-15 "베타 출시"
npm run cli -- milestone list <projectId>
npm run cli -- milestone update <projectId> 0 active
npm run cli -- subtask add <taskId> "하위 작업"
npm run cli -- subtask toggle <taskId> 0
```

## 정리

```bash
npm run cli -- task delete <taskId>
npm run cli -- project delete <projectId>
```

프로젝트 삭제는 작업까지 삭제. ID 확인 후 실행.

## TUI와 함께

CLI 쓰기도 즉시 디스크에 기록됩니다. TUI가 열려 있으면 `r`로 새로고침해서 CLI 변경을 확인.
