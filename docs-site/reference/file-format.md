# Markdown 데이터 형식

모든 데이터는 데이터 디렉터리 아래(`DTASK_PROJECTS_DIR` 환경변수 > 이미 존재하는 `./projects` > `$XDG_CONFIG_HOME/dtask/projects` 또는 `~/.config/dtask/projects`). 각 파일은 YAML frontmatter + Markdown 본문. Obsidian으로 열거나 아무 텍스트 편집기로 수정 가능. 파일명 `{type}-{id8}.md`, 예 `proj-a1b2c3.md`, `task-d4e5f6.md`.

## 공통 frontmatter

| 필드 | 타입 | 설명 |
|------|------|------|
| `id` | string | 고유 ID. 없으면 파일명(확장자 제외) |
| `created` | date | 생성일. 없으면 오늘 |
| `modified` | date | 수정일. 없으면 오늘 |
| `tags` | string[] | 쉼표 구분, `tags: [task, feature]` |

ID는 `Math.random().toString(36).substring(2, 8)` 6자 + `proj-` / `task-` 접두사.

## project.md

```markdown
---
id: proj-abc123
created: 2026-07-08
modified: 2026-07-08
tags: [project]
---

# 프로젝트 이름

## Description
프로젝트 설명

## Milestones
- [ ] 2026-07-15: 요구사항 확정
- [>] 2026-07-30: Alpha 출시
- [x] 2026-06-30: 킥오프

## Milestone Changes
- 2026-07-08: Alpha 날짜 07-25 → 07-30 변경

## Risk
- [ ] High: 외부 API 의존
- [p] Medium: 디자인 인력 부족
- [x] Low: CI 속도 (해결)

## Tasks
- [[task-abc123]]
- [[task-def456]]
```

선택 frontmatter: `github`(저장소, Dashboard 통계), `localDir`(로컬 디렉터리).

| 섹션 | 형식 | 설명 |
|----|------|------|
| `# 제목` | h1 | 프로젝트 이름 |
| `## Description` | 자유 텍스트 | 설명 |
| `## Milestones` | `- [ ] YYYY-MM-DD: 제목` | `[ ]` future, `[>]` active, `[x]` done |
| `## Milestone Changes` | `- YYYY-MM-DD: 설명` | 변경 이력 |
| `## Risk` | `- [상태] High/Medium/Low: 설명` | `[ ]` open, `[p]` progress, `[x]` closed |
| `## Tasks` | `- [[task-id]]` | 소속 작업 링크 |

## task.md

```markdown
---
id: task-abc123
created: 2026-07-08
modified: 2026-07-09
status: in-progress
tags: [task, feature]
project: proj-abc123
parent: task-parent01
---

# 작업 제목

## Description
작업 설명

## Subtasks
- [ ] 하위 1
- [x] 하위 2
- [[task-child01]]
```

작업 전용 필드:

| 필드 | 타입 | 설명 |
|------|------|------|
| `status` | `todo` / `in-progress` / `done` | 파싱 시 `in_progress`→`in-progress`, 그 외 `todo` |
| `project` | string | 소속 프로젝트 ID (선택, 조회 최적화) |
| `parent` | string | 부모 작업 ID (파일 하위 시) |
| `dueDate` | string | 마감일, Dashboard 정렬 |
| `completedAt` | string | 완료일 |

`## Subtasks`는 `- [ ]`/`- [x]` 인라인 하위 + `- [[task-id]]` 파일 하위 혼용.

## wikilink과 관계 소스

- **소속 프로젝트**: project.md `## Tasks`의 `- [[task-id]]`가 진실 소스. task `project:`는 조회 최적화.
- **파일 하위 부모**: 부모 `## Subtasks`의 `- [[task-id]]`가 진실 소스. 자식 `parent:`는 조회 최적화.
- 프로젝트 없는 orphan 작업 가능. 프로젝트 0~N 작업.
- 프로젝트 삭제 → 작업 삭제. 부모 삭제 → 자식 `parent` 제거, 자식 유지.
- 존재하지 않는 wikilink는 ID 그대로 표시.

## 상태 전이

- **Task**: `todo → in-progress → done`, `todo`로 순환.
- **Milestone**: `future → active → done`, 되돌리기 가능. 변경은 `## Milestone Changes`.
- **Risk**: `open → progress → closed`, 단방향.

표시 심볼은 [상태 심볼](./symbols.md).

## 파일 수정 후

파일 변경 감시 안 함. TUI에서 `r`. 파싱 실패 파일 건너뛰고 Footer 에러. dtask가 직접 바꾼 건 즉시 기록.
