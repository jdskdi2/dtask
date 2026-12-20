# CLI 명령 레퍼런스

CLI 이름 `dtask`, 설명 "Obsidian-compatible markdown task manager", 버전 `0.1.0`.

```bash
npm run cli -- <명령> [인자] [옵션]
npx tsx src/cli/index.ts <명령> [인자] [옵션]
dtask <명령> [인자] [옵션]        # bin 설치 시
```

전역: `--help`, `--version`.

## project — 프로젝트 관리

| 명령 | 설명 |
|------|------|
| `project list` | 전체 프로젝트. 줄마다 ID, 제목, `[상태]`, `완료/전체` 마일스톤, 작업 수. 없으면 `No projects found.` |
| `project create <name>` | 프로젝트 생성. `-d, --description <desc>`, `--status <status>`(`active`/`done`/`archived`). 출력 `Created project: <id> (<title>)` |
| `project status <id> <status>` | `active` / `done` / `archived`. archived는 Dashboard에서 숨기고 Explorer에서는 표시 |
| `project show <id>` | 제목/ID/설명/시각/마일스톤/리스크/작업. 없으면 `Project "<id>" not found.` |
| `project delete <id>` | 프로젝트 + 전체 작업 삭제. 출력 `Deleted project: <id>` |

## task — 작업 관리

| 명령 | 설명 |
|------|------|
| `task list [projectId]` | 작업 목록. ID 있으면 그 프로젝트만, 없으면 전체. 없으면 `No tasks found.` |
| `task create <projectId> <title>` | 작업 생성. `-d, --description <desc>`, `--due <date>`, `--milestone <ref>`(마일스톤 날짜 `YYYY-MM-DD`, 같은 날짜가 여럿이면 `YYYY-MM-DD:제목`), `--priority <level>`(`high`/`medium`/`low`). 프로젝트 없으면 안내 |
| `task show <id>` | 제목/ID/상태/부모/설명/인라인·파일 하위 |
| `task status <id> <status>` | `todo` / `in-progress` / `done`. 그 외 `Invalid status: ...` |
| `task priority <id> <level>` | `high` / `medium` / `low`, `none`이면 해제. Dashboard 정렬은 상태 → 우선순위 → 마감일 순 |
| `task move <id> <projectId>` | 다른 프로젝트로 이동(파일 위치·frontmatter·양쪽 목록 갱신). `none`이면 프로젝트 없는 orphan으로 이동 |
| `task rename <id> <title...>` | 제목 변경. 파일명 slug도 함께 바뀌고 ID와 `[[wikilink]]`는 유지 |
| `task milestone <id> <ref>` | 마일스톤 연결. `<ref>`는 날짜 또는 `날짜:제목`, `none`이면 연결 해제. 연결된 작업이 전부 done이면 마일스톤 자동 완료, 다시 열리면 active로 복귀. 수동 상태 변경은 다음 연결 작업 변경 전까지 유지 |
| `task delete <id>` | 작업 삭제 |

## milestone — 마일스톤 관리

| 명령 | 설명 |
|------|------|
| `milestone list <projectId>` | 프로젝트 마일스톤 목록. 인덱스 포함 |
| `milestone add <projectId> <date> <title>` | 마일스톤 추가 (`future` 상태) |
| `milestone update <projectId> <index> <status>` | 마일스톤 상태 변경 (`future`/`active`/`done`) |
| `milestone set-date <projectId> <index> <date> <reason...>` | 마일스톤 날짜 변경(사유 필수). 연결된 작업의 `milestone` 참조도 새 날짜로 갱신 |

## risk — 리스크 관리

| 명령 | 설명 |
|------|------|
| `risk list <projectId>` | 프로젝트 리스크 목록. 인덱스 포함. 없으면 `No risks found.` |
| `risk add <projectId> <severity> <description...>` | 리스크 추가 (`open` 상태). severity는 `high`/`medium`/`low`(대소문자 무관) |
| `risk update <projectId> <index> <status>` | 리스크 상태 변경 (`open`/`progress`/`closed`). 단방향이라 역방향 전이는 오류 |

## subtask — 인라인 하위 작업

| 명령 | 설명 |
|------|------|
| `subtask add <taskId> <text>` | 인라인 하위 작업 추가 |
| `subtask toggle <taskId> <index>` | 인라인 하위 작업 완료 상태 토글 |

## 출력 심볼

| 대상 | 상태 | 심볼 |
|------|------|------|
| Task | `todo` / `in-progress` / `done` | `○` / `◐` / `●` |
| Milestone | `future` / `active` / `done` | `○` / `◐` / `●` |
| Risk | `open` / `progress` / `closed` | `○` / `◐` / `●` |
| 인라인 하위 | 미완료 / 완료 | `○` / `●` |

글꼴 미지원 시 모양으로 구분: 빈 원 / 반원 / 채운 원. [상태 심볼](./symbols.md).
