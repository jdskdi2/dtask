# dtask — 요구사항 명세

## 1. 프로젝트 개요

터미널에서 동작하는 태스크 매니저.
Obsidian과 호환되는 markdown 파일을 데이터 저장소로 사용하며,
TUI (Terminal UI)와 CLI 두 가지 방식으로 조작할 수 있다.

**대상 사용자:**
- 터미널 기반 작업을 선호하는 개발자
- Obsidian을 지식 관리 도구로 사용하는 사람
- git으로 작업 내역을 관리하려는 사용자

**사용 방식:**

이 도구는 두 가지 사용 방식으로 설계된다:

- **Human (TUI + Obsidian):** 사람이 직접 TUI를 통해 프로젝트/태스크 진행 상황을 확인하고, 간단한 생성/변경을 수행한다. 세부 편집이나 문서 작업은 Obsidian에서 markdown을 직접 편집하는 것을 전제로 한다.
- **AI (CLI + Skills):** LLM 에이전트가 CLI 명령어를 이용하여 CRUD 작업을 수행한다. AI 시나리오는 사용자 시나리오와 달리 skills 형태로 구현되며, 일괄 처리나 예외 케이스 대응에 적합하다.

### 1.1 사용자 시나리오 (Human)

```
### 아침 루틴 (10분)
1. `dtask` 실행 → Dashboard 확인
2. 오늘 할 일(In Progress) 확인
3. 새로운 task가 생겼으면 Explorer로 이동 → n → 프로젝트 선택 → 제목 입력
4. 완료된 task에 Space 눌러서 상태 변경
5. q로 종료

### 주간 프로젝트 리뷰 (30분)
1. Dashboard에서 전체 프로젝트 현황 파악 (milestone 진행률, risk 개수)
2. Explorer에서 특정 프로젝트 선택 → 상세 확인
3. 마일스톤 진행률 / 리스크 현황 점검
4. 필요시 Obsidian에서 markdown 직접 편집하여 내용 보강
```

### 1.2 AI 시나리오 (CLI + Skills)

LLM이 수행하는 CRUD 작업이며, 실제 시나리오는 `.agents/skills/` 에서 정의한다.

```
# CLI 명령어를 통한 AI 작업 예시
dtask project create "신규 프로젝트"              # 프로젝트 생성
dtask task create <projectId> "할 일" -d "상세"   # 태스크 생성
dtask task status <taskId> done                   # 상태 변경
dtask task list <projectId>                       # 태스크 목록 확인
```

### 1.3 v1 범위 (ADR 0009)

**v1 코어:** P0 CRUD(프로젝트/태스크), 전역 검색, 마일스톤·리스크·서브태스크 데이터의 읽기 전용 표시.

**v2 이연:** `GitHubStats`와 `github`/`localDir` 필드, FR-05/06/07 쓰기 경로, 기타 P1/P2 쓰기 표면. 이연된 표면의 현행 코드는 유지하되 v1 범위에서는 보증하지 않으며, 유지·게이팅·삭제 결정은 v2에서 별도로 한다. (ADR 0009, owner 승인 2026-12-16)

### 1.4 v2 결정 (2026-12-19 승인)

실사용에서 확인된 명세 빈칸에 대한 결정. 구현은 이 결정을 따른다.

| 항목 | 결정 |
|------|------|
| 파일 구조 | 프로젝트별 폴더 + 파일명에 제목 포함. 예: `skills-레포/project.md`, `skills-레포/task-xxxxxx-제목.md`. ID는 파일명에 유지해 링크 안정성 확보 |
| task-마일스톤 연결 | task frontmatter에 `milestone` 참조. 연결된 task가 전부 done이면 마일스톤 완료로 자동 판정, 수동 override 허용 |
| risk 쓰기 경로 | CLI 먼저 (`risk add/list/update`, milestone 명령과 같은 형태). TUI는 표시만 |
| task 우선순위 | `priority: high\|medium\|low` 3단계. Dashboard 정렬의 상태 다음 기준 |
| 프로젝트 상태 | `status: active\|done\|archived`. Dashboard 기본 화면에서 archived 숨김 |
| task 이동·이름 변경 | `task move <id> <projectId>`, `task rename <id> <제목>` CLI 추가. rename은 파일명까지 변경 |
| CLI JSON 출력 | 전 명령 공통 `--json` 플래그. AI 계약으로 명시 |
| 동시 편집 | 쓰기 전 파일 변경 여부 확인, 바뀌었으면 덮어쓰지 않음. 자동 리프레시(watch)는 이후 검토 |
| 완료 task 정리 | 자동 삭제 없음. Dashboard는 done 최근 1주만 표시, 오래된 done은 Explorer에서만 표시 |
| 백업·동기화 | 데이터 폴더를 git 레포로 운용하는 방식을 공식 운용으로 명시. 도구 내 동기화 기능 없음 |
| dueDate 필드 | `due: YYYY-MM-DD` 선택 필드로 필드 명세에 추가 |

---

## 2. 기능 요구사항

### 2.1 프로젝트 관리

| ID | 요구사항 | Priority | Interface | 설명 |
|----|---------|:--------:|:---------:|------|
| FR-01 | 프로젝트 생성 | P0 | CLI | 이름과 설명을 입력하여 새 프로젝트 생성 |
| FR-02 | 프로젝트 목록 조회 | P0 | TUI+CLI | 모든 프로젝트를 개요 형태로 조회 |
| FR-03 | 프로젝트 상세 조회 | P0 | TUI+CLI | 특정 프로젝트의 마일스톤, 리스크, 태스크 목록 확인 |
| FR-04 | 프로젝트 삭제 | P0 | TUI+CLI | 프로젝트와 소속 태스크 전체 삭제 |
| FR-05 | 마일스톤 관리 | P1 | TUI+CLI | 프로젝트 내 마일스톤 추가/완료/날짜변경 |
| FR-06 | 마일스톤 변경 이력 | P2 | None (Code only) | 마일스톤 일정 변경 내역 자동 기록 |
| FR-07 | 리스크 관리 | P2 | CLI | 프로젝트 내 리스크(Severity + Status) 추가/삭제. v2에서 CLI 쓰기 경로 제공 (1.4) |

### 2.2 태스크 관리

| ID | 요구사항 | Priority | Interface | 설명 |
|----|---------|:--------:|:---------:|------|
| FR-08 | 태스크 생성 | P0 | TUI+CLI | 프로젝트에 속한 태스크 생성 |
| FR-09 | 태스크 목록 조회 | P0 | TUI+CLI | 프로젝트별/전체 태스크 목록 조회 |
| FR-10 | 태스크 상세 조회 | P0 | TUI+CLI | 태스크 내용, 상태, 서브태스크 확인 |
| FR-11 | 태스크 상태 변경 | P0 | TUI+CLI | todo → in-progress → done 순환 변경 |
| FR-12 | 태스크 삭제 | P0 | TUI+CLI | 개별 태스크 삭제 |
| FR-13 | 인라인 서브태스크 | P1 | TUI+CLI | 태스크 본문 내 체크리스트 서브태스크 |
| FR-14 | 파일 서브태스크 | P1 | None (Code only) | 태스크 간 부모-자식 관계 설정 ([[wikilink]]) |
| FR-15 | 태스크 연결 참조 | P1 | TUI | 태스크 간 [[wikilink]] 참조 표시 |

### 2.3 검색

| ID | 요구사항 | Priority | Interface | 설명 |
|----|---------|:--------:|:---------:|------|
| FR-16 | 전역 검색 | P1 | TUI | 모든 태스크/프로젝트의 제목, 설명, 태그 검색 |
| FR-17 | 실시간 필터링 | P1 | TUI | 입력할 때마다 결과가 갱신되는 검색 |
| FR-18 | 검색 취소 | P1 | TUI | 검색 모드를 벗어나면 원래 화면 복원 |

### 2.4 사용자 인터페이스

| ID | 요구사항 | Priority | Interface | 설명 |
|----|---------|:--------:|:---------:|------|
| FR-19 | Dashboard 뷰 | P0 | TUI | 프로젝트 카드, 진행중/예정/완료 태스크 섹션 표시 |
| FR-20 | Explorer 뷰 | P0 | TUI | 좌측 트리 + 우측 상세 패널 구성 |
| FR-21 | 뷰 전환 | P0 | TUI | Tab 키로 Dashboard ↔ Explorer 전환 |
| FR-22 | 키보드 조작 | P0 | TUI | 방향키/단축키로 모든 기능 조작 가능 |
| FR-23 | 인라인 편집 | P2 | TUI | TUI 내에서 태스크 제목/설명 직접 수정 |
| FR-24 | 외부 편집기 연동 | P2 | TUI | Ctrl+E로 $EDITOR를 이용한 파일 편집 |
| FR-25 | 도움말 | P0 | TUI | ? 키로 키맵 도움말 표시 |
| FR-26 | 수동 리프레시 | P0 | TUI | r 키로 파일 변경사항 다시 읽기 |

### 2.5 CLI 인터페이스

| ID | 요구사항 | Priority | Interface | 설명 |
|----|---------|:--------:|:---------:|------|
| FR-27 | CLI 프로젝트 명령어 | P0 | CLI | project list/create/show/delete |
| FR-28 | CLI 태스크 명령어 | P0 | CLI | task list/create/show/status/delete |
| FR-29 | CLI 마일스톤 명령어 | P1 | CLI | milestone list/add/update |
| FR-30 | CLI 서브태스크 명령어 | P1 | CLI | subtask add/toggle |
| FR-31 | TUI 진입 | P0 | CLI | 인자 없이 실행 시 TUI 모드 |
| FR-32 | CLI JSON 출력 | P1 | CLI | 전 명령 공통 `--json` 플래그, 기계 판독 가능한 출력 (1.4) |
| FR-33 | task 이동·이름 변경 | P1 | CLI | `task move`, `task rename` (rename은 파일명까지 변경) (1.4) |
| FR-34 | CLI 리스크 명령어 | P1 | CLI | risk list/add/update (1.4) |

---

## 3. 비기능 요구사항

| ID | 요구사항 | 설명 |
|----|---------|------|
| NFR-01 | Obsidian 호환 | 생성된 markdown 파일이 Obsidian에서 열리고 편집 가능해야 함 |
| NFR-02 | 파일 저장소 | 모든 데이터는 markdown 파일로 저장 (git-friendly). 데이터 디렉터리는 `DTASK_PROJECTS_DIR` 환경변수가 있으면 그 경로, 없으면 이미 존재하는 `./projects`, 그 외에 `$XDG_CONFIG_HOME/dtask/projects` (없으면 `~/.config/dtask/projects`) 순으로 결정한다 |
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
- **Risk**: 프로젝트에 영향을 줄 수 있는 위험 요소. 심각도(High/Medium/Low)와 상태(Open/Progress/Closed)로 관리.

### 4.2 파일 포맷

모든 데이터는 Obsidian 호환 markdown 파일로 저장된다.
파일은 frontmatter(YAML)와 본문(markdown)으로 구성된다.
데이터 디렉터리는 `DTASK_PROJECTS_DIR` 환경변수가 있으면 그 경로를, 없으면 이미 존재하는 `./projects`를, 그 외에 `$XDG_CONFIG_HOME/dtask/projects`(없으면 `~/.config/dtask/projects`)를 사용한다.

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
- [ ] High: 결제 모듈 서드파티 API 의존성
- [p] Medium: 디자이너 리소스 부족
- [x] Low: CI 속도 (해결됨)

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
- 리스크: `- [status] <Severity>: <description>` 형태 (Severity: High|Medium|Low, status: ` `=open / `p`=progress / `x`=closed)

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
| status | 'active' \| 'done' \| 'archived' | 아니오 | 프로젝트 상태. archived는 Dashboard 기본 화면에서 숨김 (1.4) |

**project.md 본문 섹션:**

| 섹션 | 설명 |
|------|------|
| `# Title` | 프로젝트 이름 |
| `## Description` | 프로젝트 설명 |
| `## Milestones` | `- [ ] yyyy-mm-dd: title` 형태의 마일스톤 목록 |
| `## Milestone Changes` | `- yyyy-mm-dd: description` 형태의 변경 이력 |
| `## Risk` | `- [status] High/Medium/Low: description` 형태의 리스크 목록 (status: ` ` open / `p` progress / `x` closed) |
| `## Tasks` | `- [[task-id]]` 형태의 소속 태스크 링크 |

**task.md 추가 필드:**

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| status | 'todo' \| 'in-progress' \| 'done' | 예 | 작업 상태 |
| due | date (YYYY-MM-DD) | 아니오 | 마감일. Dashboard 정렬·표시에 사용 |
| priority | 'high' \| 'medium' \| 'low' | 아니오 | 우선순위 3단계 (1.4) |
| milestone | string | 아니오 | 소속 마일스톤 참조. 전부 done이면 마일스톤 자동 완료 판정 (1.4) |
| project | string | 아니오 | 소속 project ID (조회 최적화용) |
| parent | string | 아니오 | 부모 task ID (파일 서브태스크인 경우) |

### 4.4 데이터 제약 조건

| 조건 | 규칙 |
|------|------|
| Task-Project 관계 | task는 0 또는 1개의 project에 속함 (orphan 허용) |
| Project-Task 관계 | project는 0..N개의 task를 가짐 |
| 삭제 전파 | project 삭제시 소속 task도 함께 삭제 |
| 부모-자식 관계 | 부모 task 삭제시 자식의 `parent` 필드만 제거 (자식 task는 유지) |
| 파일명 | 프로젝트별 폴더 + 제목 포함. `프로젝트폴더/project.md`, `프로젝트폴더/task-{id}-제목.md` (1.4) |
| ID 중복 | 생성시 랜덤 문자열 (Math.random().toString(36).substring(2, 8)), 충돌시 재시도 |

### 4.5 상태 천이 규칙

**Task status:** 순환 허용
```
todo ──→ in-progress ──→ done
  ↑                        │
  └───────── ← ────────────┘
```

**Milestone status:** 단계별 진행. 변경시 MilestoneChange에 사유 자동 기록 (CLI edit 시 사유 필수).
```
future ──→ active ──→ done
   ↑                     │
   └────── ← ────────────┘  (되돌리기 허용)
```

**Risk status:** 단방향. severity와 별개로 관리.
```
open ──→ progress ──→ closed
```
변경 이력은 별도 기록하지 않음.

---

## 5. 사용자 인터페이스 요구사항

### 5.1 TUI 레이아웃

화면은 Header / 본문 영역(Content) / Footer 세 영역으로 구성되는 strict three-band stack이다:

```
┌─ Header (1 line) ──────────────────────────────────────────┐
│ DTASK  Dashboard   search: /                              │  ← Header (title + active tab)
├─ Content (fills height, scrolls independently) ────────────┤
│                                                             │
│  ┌──────────────────────┬────────────────────────────────┐ │
│  │ Project Cards (left) │ Task Sections (right)           │ │
│  │ ▼ Web                │ In Progress (2)                 │ │
│  │   Mobile             │  ◐ 홈페이지 [feature]           │ │
│  │   Backend            │  ◐ 로그인 [bugfix]              │ │
│  │   Blog               │ ──────────────                  │ │
│  │  ○ 07-15 기획 완료   │ Upcoming (3)                    │ │
│  │  ○ 07-30 알파 출시   │  ○ API 문서 [docs]             │ │
│  │  ○ High: API 의존성  │ Done This Week (1)              │ │
│  │                      │  ● 회원가입                     │ │
│  └──────────────────────┴────────────────────────────────┘ │
│  (≥72 cols: 2-col / <72 cols: 1-col collapse)               │
├─ Footer (1 line) ──────────────────────────────────────────┤
│ Tab:Switch  ↑↓/jk:Navigate  Space:Status  Enter:Open  r:Refresh  /:Search│  ← Footer
└─────────────────────────────────────────────────────────────┘
```

- **Header**: 상단 1줄, 배경 채움 없음. 좌측에 SW 제목 `DTASK`를 포인트 색(`secondary`)으로, 그 우측에 활성 뷰 탭 이름(Dashboard/Explorer)을 `textMuted`로 표시. 검색 모드는 `search> ` 프롬프트를 `textMuted`로 표시.
- **Footer**: 하단 1줄, Content와 `border` 상단 룰로 분리. 에러는 `danger`로 표시.
- **Content**: Dashboard / Explorer / Help 중 하나. width ≥ 72일 때 Dashboard 2-col(좌 project cards / 우 task sections), < 72일 때 1-col로 collapse. Explorer는 width ≥ 60일 때 tree(좌)+detail(우), < 60일 때 detail이 tree 아래로 stack.

**Search mode일 때 (같은 Header 위치):**

```
┌─ Header (1 line) ──────────────────────────────────────────┐
│ search> API                                                 │  ← Header (search)
├─ Content ──────────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Tasks (3)                                               │ │
│ │  ○ Web/API 문서                    ○ todo               │ │
│ │  ◐ Web/API 설계                   ◐ in-progress         │ │
│ │  ○ Backend/API 서버 구축           ● todo               │ │
│ │ Projects (1)                                            │ │
│ │  ○ Web                          "api" in description    │ │
│ │                                                         │ │
│ │ 4 matches                     ↑↓ j/k navigate  Enter    │ │
│ └─────────────────────────────────────────────────────────┘ │
├─ Footer (1 line) ──────────────────────────────────────────┤
│ search active                                    Esc:clear  │  ← Footer
└─────────────────────────────────────────────────────────────┘
```
```

### 5.2 키맵

| Key | Dashboard | Explorer |
|-----|-----------|----------|
| Tab | 뷰 전환 | 뷰 전환 |
| ↑/k ↓/j | 섹션 스크롤 | 트리 네비게이션 |
| ←/h →/l | - | 폴드/언폴드 |
| Enter | 프로젝트 선택 → Explorer 이동 / 태스크 상태 순환 | 상세 패널 열기 |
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

Task, Milestone, Risk는 같은 3단계 심볼을 쓴다 (`src/core/symbols.ts` 기준).

| 단계 | Task | Milestone | Risk |
|------|------|-----------|------|
| `○` | todo | future | open |
| `◐` | in-progress | active | progress |
| `●` | done | done | closed |

**Project folder:**
- `▼` = 펼쳐짐
- `▶` = 접힘

GitHub PR 개수는 `◆`로 표시한다.

### 5.4 Dashboard 뷰 구성

Dashboard는 **프로젝트 개요 + 태스크 현황**을 한눈에 보여준다.
화면은 2×2 grid(위 2칸 / 아래 2칸)로 구성되며, 위쪽 좌우 비율은 5:5, 아래쪽 좌우 비율은 4:6, 상하 비율은 3:7이다.
width ≥ 72일 때 2-col(좌우 나란히), < 72일 때 1-col로 collapse된다.
각 칸은 사각 카드 테두리 없이, 좌우 칸 사이에 세로 구분선만 그린다.

#### 위쪽 왼쪽: Project List

- **ProjectList** — 프로젝트 이름 목록
  - ↑↓: 선택 변경 → 우측 Milestones/Risk 즉시 갱신
  - Enter: 해당 프로젝트의 Explorer 뷰로 이동

#### 위쪽 오른쪽: Project Milestones, Risk

- 선택된 프로젝트의 Milestones와 Risks 표시
  - Milestones: `○ 07-25 Catalog` 형태 (심볼 + 날짜 + 제목)
  - Risks: `○ High: 결제 API 의존성` 형태 (심볼 + Severity + 설명)

#### 아래쪽 왼쪽: Today / This Week / Last Week

완료일(`completedAt`) 기준 주차 계산은 ISO 주(월요일 시작)를 사용한다.

**Today**
- 오늘 날짜 기준, `status === 'in-progress'`인 태스크
- 오늘 `completedAt`이 찍힌 `done` 태스크

**This Week**
- 이번 주(월~일)에 `completedAt`이 속한 `done` 태스크
- 이번 주 마감(`dueDate`)이 있거나 진행 중인 태스크

**Last Week**
- 지난 주(월~일)에 `completedAt`이 속한 `done` 태스크

각 항목 포맷: `심볼 제목` (dueDate가 있으면 우측에 표시)

#### 아래쪽 오른쪽: 전체 Task list (DueDate 정렬)

- `status !== 'done'`인 전체 태스크 (`todo`, `in-progress`만)
- 정렬 기준:
  1. `dueDate`가 있는 태스크: `dueDate` 오름차순 (가까운 마감일 순)
  2. `dueDate`가 없는 태스크: 뒤쪽에 배치
- 완료된 태스크는 표시하지 않음
- 각 항목 포맷: `심볼 제목 [dueDate]`
- 제목: `Upcoming / In Progress (by DueDate)`

### 5.5 Explorer 뷰 구성

Explorer는 **좌측 트리 + 우측 상세 패널**로 구성된다.

- **ProjectTree** (좌측)
  - 프로젝트 접기/펼치기 (←/→ 또는 h/l)
  - 태스크 목록 표시
  - n: 새 태스크 (인라인 입력 프롬프트)
  - d: 선택한 태스크/프로젝트 삭제 (확인 프롬프트)
- **DetailPanel** (우측)
  - 태스크 선택시: 제목, 상태, 설명, 서브태스크 (체크박스), wikilink 참조
  - 프로젝트 선택시: 설명, 마일스톤 목록 (`○/◐/●`), 리스크 목록 (`○/◐/●`), 태스크 목록
  - e: 인라인 편집 모드 (제목만. 설명 편집은 TUI에서 아직 지원하지 않는다)

### 5.6 CLI 명령어 형식

```
$ dtask                                # TUI 모드 실행
$ dtask --help                         # 전체 도움말

$ dtask project list                   # 프로젝트 목록
$ dtask project create <name>          # 프로젝트 생성
$ dtask project show <id>              # 프로젝트 상세
$ dtask project delete <id>            # 프로젝트 삭제

$ dtask task list [projectId]          # 태스크 목록 (projectId 생략시 전역)
$ dtask task create <projectId> <title>
$ dtask task show <id>                 # 태스크 상세
$ dtask task status <id> <status>      # 상태 변경
$ dtask task delete <id>               # 태스크 삭제

$ dtask milestone list <projectId>
$ dtask milestone add <projectId> <date> <title>
$ dtask milestone update <projectId> <index> <status>

$ dtask subtask add <taskId> <text>
$ dtask subtask toggle <taskId> <index>
```

### 5.7 인터페이스별 기능 매트릭스

| 기능 | TUI Dashboard | TUI Explorer | CLI |
|------|:---:|:---:|:---:|
| 프로젝트 목록 조회 | ✅ 좌측 리스트 | ✅ 트리 형태 | ✅ |
| 프로젝트 생성 | ✅ N 키 | ✅ N 키 | ✅ |
| 프로젝트 삭제 | ❌ | ✅ 키맵 d | ✅ |
| 프로젝트 상세 조회 | ✅ 우측 pane (milestones + risks) | ✅ 상세 패널 | ✅ risks 포함 |
| 태스크 목록 조회 | ✅ 섹션별 분류 | ✅ 트리 내 표시 | ✅ |
| 태스크 생성 | ❌ | ✅ 인라인 프롬프트 | ✅ |
| 태스크 상태 변경 | ✅ Space (선택된 태스크) | ✅ Space | ✅ |
| 태스크 삭제 | ❌ | ✅ 키맵 d | ✅ |
| 태스크 상세 조회 | ❌ | ✅ 상세 패널 | ✅ |
| 마일스톤 조회 | ✅ 우측 pane | ✅ 프로젝트 선택시 | ✅ |
| 마일스톤 상태 변경 | ❌ | ❌ | ✅ |
| 리스크 조회 | ✅ 우측 pane | ✅ 프로젝트 선택시 | ✅ `project show` (읽기 전용) |
| 리스크 추가/삭제 | ❌ | ❌ | ❌ (store API만 존재) |
| 인라인 편집 | ❌ | ✅ e 키 (제목만) | ❌ |
| 외부 편집기 | ❌ | ✅ Ctrl+E | ❌ |
| 검색 | ✅ | ✅ | ❌ |
| 도움말 | ✅ ? 키 | ✅ ? 키 | ✅ --help |

---

## 6. 제약 조건

| 항목 | 조건 |
|------|------|
| 런타임 | Node.js 18+ |
| 언어 | TypeScript 5 (strict mode) |
| TUI 프레임워크 | Ink v7 + React 19 (`^19.2.0`, package.json 기준) |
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
| 데이터 디렉터리 없음 | 결정된 디렉터리(`DTASK_PROJECTS_DIR` > 기존 `./projects` > `$XDG_CONFIG_HOME/dtask/projects` 또는 `~/.config/dtask/projects`)를 최초 로드시 자동 생성 |
| md 파일 형식 오류 | 에러 메시지를 StatusBar에 표시, 해당 파일 스킵 |
| 존재하지 않는 task 참조 (broken wikilink) | 흐리게 표시 |
| 긴 경로/파일명 | Windows MAX_PATH 대비 (260자 제한) |
| 빈 프로젝트 | "No tasks" 메시지 표시 |
| 파일 읽기 실패 / 권한 오류 | 에러 메시지 출력, 해당 파일 스킵, 계속 실행 |
| 동시 편집 충돌 | 쓰기 전 파일 변경 여부를 확인하고, 바뀌었으면 덮어쓰지 않음 (1.4). TUI는 r 키 수동 리프레시 |
| 디스크 쓰기 실패 | 콘솔 에러 출력, 메모리 데이터는 유지 (재시도 기회 제공) |
