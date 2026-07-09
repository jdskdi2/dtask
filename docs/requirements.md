# dtask — 요구사항 명세

## 1. 프로젝트 개요

터미널에서 동작하는 태스크 매니저.
Obsidian과 호환되는 markdown 파일을 데이터 저장소로 사용하며,
TUI (Terminal UI)와 CLI 두 가지 방식으로 조작할 수 있다.

**대상 사용자:**
- 터미널 기반 작업을 선호하는 개발자
- Obsidian을 지식 관리 도구로 사용하는 사람
- git으로 작업 내역을 관리하려는 사용자

---

## 2. 기능 요구사항

### 2.1 프로젝트 관리

| ID | 요구사항 | 설명 |
|----|---------|------|
| FR-01 | 프로젝트 생성 | 이름과 설명을 입력하여 새 프로젝트 생성 |
| FR-02 | 프로젝트 목록 조회 | 모든 프로젝트를 개요 형태로 조회 |
| FR-03 | 프로젝트 상세 조회 | 특정 프로젝트의 마일스톤, 리스크, 태스크 목록 확인 |
| FR-04 | 프로젝트 삭제 | 프로젝트와 소속 태스크 전체 삭제 |
| FR-05 | 마일스톤 관리 | 프로젝트 내 마일스톤 추가/완료/날짜변경 |
| FR-06 | 마일스톤 변경 이력 | 마일스톤 일정 변경 내역 자동 기록 |
| FR-07 | 리스크 관리 | 프로젝트 내 리스크(High/Medium/Low) 추가/삭제 |

### 2.2 태스크 관리

| ID | 요구사항 | 설명 |
|----|---------|------|
| FR-08 | 태스크 생성 | 프로젝트에 속한 태스크 생성 |
| FR-09 | 태스크 목록 조회 | 프로젝트별/전체 태스크 목록 조회 |
| FR-10 | 태스크 상세 조회 | 태스크 내용, 상태, 서브태스크 확인 |
| FR-11 | 태스크 상태 변경 | todo → in-progress → done 순환 변경 |
| FR-12 | 태스크 삭제 | 개별 태스크 삭제 |
| FR-13 | 인라인 서브태스크 | 태스크 본문 내 체크리스트 서브태스크 |
| FR-14 | 파일 서브태스크 | 태스크 간 부모-자식 관계 설정 ([[wikilink]]) |
| FR-15 | 태스크 연결 참조 | 태스크 간 [[wikilink]] 참조 |

### 2.3 검색

| ID | 요구사항 | 설명 |
|----|---------|------|
| FR-16 | 전역 검색 | 모든 태스크/프로젝트의 제목, 설명, 태그 검색 |
| FR-17 | 실시간 필터링 | 입력할 때마다 결과가 갱신되는 검색 |
| FR-18 | 검색 취소 | 검색 모드를 벗어나면 원래 화면 복원 |

### 2.4 사용자 인터페이스

| ID | 요구사항 | 설명 |
|----|---------|------|
| FR-19 | Dashboard 뷰 | 프로젝트 카드, 진행중/예정/완료 태스크 섹션 표시 |
| FR-20 | Explorer 뷰 | 좌측 트리 + 우측 상세 패널 구성 |
| FR-21 | 뷰 전환 | Tab 키로 Dashboard ↔ Explorer 전환 |
| FR-22 | 키보드 조작 | 방향키/단축키로 모든 기능 조작 가능 |
| FR-23 | 인라인 편집 | TUI 내에서 태스크 제목/설명 직접 수정 |
| FR-24 | 외부 편집기 연동 | Ctrl+E로 $EDITOR를 이용한 파일 편집 |
| FR-25 | 도움말 | ? 키로 키맵 도움말 표시 |
| FR-26 | 수동 리프레시 | r 키로 파일 변경사항 다시 읽기 |

### 2.5 CLI 인터페이스

| ID | 요구사항 | 설명 |
|----|---------|------|
| FR-27 | CLI 프로젝트 명령어 | project list/create/show/delete |
| FR-28 | CLI 태스크 명령어 | task list/create/show/status/delete |
| FR-29 | TUI 진입 | 인자 없이 실행 시 TUI 모드 |

---

## 3. 비기능 요구사항

| ID | 요구사항 | 설명 |
|----|---------|------|
| NFR-01 | Obsidian 호환 | 생성된 markdown 파일이 Obsidian에서 열리고 편집 가능해야 함 |
| NFR-02 | 파일 저장소 | 모든 데이터는 프로젝트 루트의 markdown 파일로 저장 (git-friendly) |
| NFR-03 | 자동 저장 | 모든 변경사항은 즉시 디스크에 기록 |
| NFR-04 | 외부 의존성 최소화 | UI 프레임워크 외 외부 라이브러리 사용 최소화 |
| NFR-05 | 실행 단순성 | 빌드 없이 tsx로 직접 실행 가능해야 함 |
| NFR-06 | 크로스플랫폼 | Windows, macOS, Linux에서 동작 |
| NFR-07 | TUI 응답성 | 키 입력에 지연 없는 즉각 반응 |

---

## 4. 데이터 요구사항

### 4.1 개념 모델

- **Project**: 마일스톤과 리스크를 가진 작업 단위. 여러 Task를 포함.
- **Task**: 개별 작업 항목. 인라인 서브태스크와 파일 서브태스크(부모-자식 관계)를 가질 수 있음. 소속 Project를 frontmatter에 참조로 가짐.
- **Milestone**: 프로젝트의 날짜 기반 이정표. 완료/진행중/예정 상태를 가짐.
- **MilestoneChange**: 마일스톤 일정 변경 이력.
- **Risk**: 프로젝트에 영향을 줄 수 있는 위험 요소. High/Medium/Low 심각도로 분류.

### 4.2 파일 포맷

모든 데이터는 Obsidian 호환 markdown 파일로 저장된다.
파일은 frontmatter(YAML)와 본문(markdown)으로 구성된다.

**project.md:**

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
- [ ] 2026-07-15: 기획 완료
- [x] 2026-07-30: 알파 출시

## Milestone Changes
- 2026-07-08: 알파 출시가 2026-07-25에서 2026-07-30로 변경됨

## Risk
- High: 결제 모듈 서드파티 API 의존성
- Medium: 디자이너 리소스 부족

## Tasks
- [[task-abc123]]
- [[task-def456]]
```

**task.md:**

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

# 태스크 제목

## Description
태스크 상세 설명

## Subtasks
- [ ] 서브태스크 1
- [x] 서브태스크 2
```

**포맷 규칙:**
- 인라인 서브태스크: `- [ ] text` (checklist)
- 태스크-프로젝트 관계: project.md `## Tasks` 아래 `[[task-id]]` 형태가 진실공급원, task frontmatter의 `project:`는 조회 최적화용 참조
- 태스크 간 파일 서브태스크: 부모 task.md `## Subtasks`에 `- [[subtask-id]]`가 진실공급원, 자식 frontmatter의 `parent:`는 조회 최적화용 참조
- 리스크: `- <Severity>: <description>` 형태 (Severity: High, Medium, Low)

### 4.3 필드 명세

**Frontmatter 공통 필드:**

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| id | string | 예 | 고유 식별자 |
| created | date (ISO) | 예 | 생성일 |
| modified | date (ISO) | 예 | 수정일 |
| tags | string[] | 아니오 | 태그 목록 |

**project.md 추가 필드:**

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| (없음) | | | 모든 project 데이터는 본문 섹션으로 관리 |

**project.md 본문 섹션:**

| 섹션 | 설명 |
|------|------|
| `# Title` | 프로젝트 이름 |
| `## Description` | 프로젝트 설명 |
| `## Milestones` | `- [ ] yyyy-mm-dd: title` 형태의 마일스톤 목록 |
| `## Milestone Changes` | `- yyyy-mm-dd: description` 형태의 변경 이력 |
| `## Risk` | `- High/Medium/Low: description` 형태의 리스크 목록 |
| `## Tasks` | `- [[task-id]]` 형태의 소속 태스크 링크 |

**task.md 추가 필드:**

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| status | 'todo' \| 'in-progress' \| 'done' | 예 | 작업 상태 |
| project | string | 아니오 | 소속 project ID (조회 최적화용) |
| parent | string | 아니오 | 부모 task ID (파일 서브태스크인 경우) |

---

## 5. 사용자 인터페이스 요구사항

### 5.1 TUI 레이아웃

화면은 TabBar / 본문 영역 / StatusBar 세 영역으로 구성된다:

```
┌─────────────────────────────────────────────────────────────┐
│ [Dashboard] [Explorer]                    [?] Help [Q] Quit │  ← TabBar
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ── Dashboard View ──                                       │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐        │
│  │ ▼ Web Project│ │ ▼ Mobile App │ │ ▶ Backend API│        │
│  │ ✓ 07/15 기획 │ │ ● 08/01 프로│ │ no milestones│        │
│  │ ● 07/30 알파 │ │ ○ 08/20 출시│ │              │        │
│  │ ○ 08/15 베타 │ │              │ │              │        │
│  └──────────────┘ └──────────────┘ └──────────────┘        │
│                                                             │
│  ┌─ In Progress (2) ──┐ ┌─ Upcoming (3) ─────────────────┐ │
│  │ ● 홈페이지 [feature]│ │ ○ API 문서 [docs]             │ │
│  │ ● 로그인 [bugfix]   │ │ ○ 배포 스크립트 [devops]      │ │
│  ├─ Done This Week ────┤ ├─ Done Last Week ──────────────┤ │
│  │ ✓ 푸터 [feature]    │ │ ✓ 초기 세팅 [setup]           │ │
│  │ ✓ 네비게이션 [feature]│ │ ✓ 라우팅 [feature]           │ │
│  └─────────────────────┘ └───────────────────────────────┘ │
│                                                             │
│  ── Explorer View ──                                         │
│  ┌──────────────────┬──────────────────────────────────────┐│
│  │ ▼ Project Alpha  │  # Task Title                        ││
│  │   ▶ task-1       │  ──────────────────────              ││
│  │   ▶ task-2       │  Status: ● in-progress              ││
│  │   ▶ task-3       │                                      ││
│  │     - subtask    │  Body text from markdown...          ││
│  │ ▼ Project Beta   │                                      ││
│  │   ▶ task-4       │  ## Subtasks                         ││
│  │                  │  - [ ] subtask 1                     ││
│  ││ Project Tree  │ │  - [x] subtask 2                   ││
│  └──────────────────┴──────────────────────────────────────┘│
├─────────────────────────────────────────────────────────────┤
│ Tab:Switch  ↑↓/jk:Navigate  Space:Status  Enter:Open  r:Refresh  /:Search│  ← StatusBar
└─────────────────────────────────────────────────────────────┘
```

### 5.2 키맵

| Key | Dashboard | Explorer |
|-----|-----------|----------|
| Tab | 뷰 전환 | 뷰 전환 |
| ↑/k ↓/j | 섹션 스크롤 | 트리 네비게이션 |
| ←/h →/l | - | 폴드/언폴드 |
| Enter | 프로젝트/태스크 열기 | 상세 패널 열기 |
| Space | 선택된 태스크 상태 순환 |
| N | 새 프로젝트 | 새 프로젝트 |
| n | - | 새 태스크 |
| e | - | 인라인 편집 모드 전환 |
| Ctrl+E | - | 외부 $EDITOR 열기 |
| d | - | 선택 항목 삭제 |
| r | 리프레시 | 리프레시 |
| / | 검색 | 검색 |
| ? | 도움말 토글 | 도움말 토글 |
| q / Ctrl+C | 종료 | 종료 |

### 5.3 심볼

**Milestone:**
- `✓` = 완료
- `●` = 진행중
- `○` = 예정

**Task status:**
- `●` todo
- `●` in-progress
- `✓` done

**Project folder:**
- `▼` = 펼쳐짐
- `▶` = 접힘

### 5.4 Dashboard 뷰 구성

- 프로젝트 카드 목록 (milestone 진행상황 포함)
- In Progress 섹션 (현재 진행중인 태스크)
- Upcoming 섹션 (예정 태스크)
- Done This Week / Done Last Week 섹션

### 5.5 Explorer 뷰 구성

- 좌측: 프로젝트 트리 (접기/펼치기 가능)
- 우측: 선택된 태스크 상세 패널
- 상세 패널: 제목, 상태, 설명, 서브태스크, 연결 참조 표시

### 5.6 CLI 명령어 형식

```
task-manager                          # TUI 모드 실행
task-manager project list             # 프로젝트 목록
task-manager project create <name>    # 프로젝트 생성
task-manager project show <id>        # 프로젝트 상세
task-manager project delete <id>      # 프로젝트 삭제
task-manager task list [projectId]    # 태스크 목록
task-manager task create <projectId> <title>
task-manager task show <id>           # 태스크 상세
task-manager task status <id> <status> # 상태 변경
task-manager task delete <id>         # 태스크 삭제
```

---

## 6. 제약 조건

| 항목 | 조건 |
|------|------|
| 런타임 | Node.js 18+ |
| 언어 | TypeScript 5 (strict mode) |
| TUI 프레임워크 | Ink v7 + React 18 |
| CLI 프레임워크 | commander |
| 테스트 | vitest |
| 실행 | tsx (build 불필요) |
| 패키지 매니저 | npm |
| markdown 파싱 | 직접 구현 (정규식) — react-markdown/remark 사용 금지 |
| 검색 | 직접 구현 — rg/fzf 등 외부 바이너리 사용 금지 |
| 상태 관리 | 직접 구현 — Redux/Zustand 등 외부 라이브러리 사용 금지 |
| 외부 UI | Ink 외 모든 UI 컴포넌트 직접 구현 |

---

## 7. 예외 처리

| 상황 | 대응 |
|------|------|
| projects/ 디렉토리 없음 | 최초 실행시 자동 생성 |
| md 파일 형식 오류 | 에러 메시지를 StatusBar에 표시, 해당 파일 스킵 |
| 존재하지 않는 task 참조 | broken link 표시 (흐리게) |
| 긴 경로/파일명 | Windows MAX_PATH 대비 |
| 빈 프로젝트 | "No tasks" 메시지 표시 |
