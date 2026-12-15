> ARCHIVED (2026-12-16): This document is superseded and kept for history only. Do not use it as a specification. Current sources of truth are `docs/requirements.md`, `DESIGN.md`, and `docs/adr/`.

# Task Manager — 종합 개발 계획

## 1. 기술 스택

| 계층 | 기술 | 이유 |
|------|------|------|
| **TUI** | Ink v7 + React 18 | Claude Code 검증, 컴포넌트 기반, Flexbox |
| **CLI** | commander | 표준 CLI 프레임워크 |
| **Markdown** | 직접 구현 (정규식 기반) | 의존성 최소화, 우리 포맷에 정확히 대응 |
| **실행** | tsx | TS 파일 직접 실행 (빌드 불필요) |
| **테스트** | vitest | 빠르고 호환성 좋음 |
| **타입** | TypeScript 5 | strict mode |

---

## 2. 디렉토리 구조

```
dtask/
├── src/
│   ├── cli/                       # CLI layer
│   │   ├── index.ts               # commander entry
│   │   ├── project.ts             # project commands
│   │   └── task.ts                # task commands
│   ├── tui/                       # TUI layer (Ink)
│   │   ├── App.tsx                # Root: view router (Dashboard/Explorer)
│   │   ├── views/
│   │   │   ├── DashboardView.tsx
│   │   │   └── ExplorerView.tsx
│   │   ├── components/
│   │   │   ├── StatusBadge.tsx
│   │   │   ├── TaskTree.tsx            # folding/unfolding tree
│   │   │   ├── DetailPanel.tsx
│   │   │   ├── MilestoneTimeline.tsx
│   │   │   ├── WeeklySummary.tsx
│   │   │   ├── StatusBar.tsx
│   │   │   ├── HelpModal.tsx
│   │   │   └── MarkdownRenderer.tsx  # 정규식 기반 md → Ink 컴포넌트
│   │   ├── hooks/
│   │   │   └── useKeymap.ts
│   │   └── theme.ts                 # pastel color palette
│   ├── core/                        # Domain logic
│   │   ├── models/
│   │   │   ├── Project.ts
│   │   │   ├── Task.ts
│   │   │   └── Milestone.ts
│   │   ├── store.ts                 # In-memory state
│   │   └── types.ts
│   ├── storage/                     # Persistence
│   │   ├── FrontmatterParser.ts     # 직접 구현 frontmatter 파서
│   │   ├── ProjectStorage.ts        # CRUD for projects
│   │   └── TaskStorage.ts           # CRUD for tasks
│   └── utils/
│       └── date.ts
├── projects/                      # 실제 데이터 저장소 (git-friendly)
├── __tests__/                     # 테스트
│   ├── markdown.test.ts
│   ├── store.test.ts
│   └── storage.test.ts
├── package.json
├── tsconfig.json
└── .gitignore
```

---

## 3. 데이터 모델

```typescript
// src/core/types.ts

type TaskStatus = 'todo' | 'in-progress' | 'done';

interface Frontmatter {
  id: string;
  created: string;    // ISO date
  modified: string;   // ISO date
  status: TaskStatus;
  tags: string[];
}

interface Project {
  id: string;
  title: string;
  frontmatter: Frontmatter;
  description: string;
  milestones: Milestone[];
  milestoneChanges: MilestoneChange[];
  taskIds: string[];   // 참조하는 task 목록
}

interface Task {
  id: string;
  title: string;
  frontmatter: Frontmatter;
  parent?: string;               // frontmatter에 저장. 부모 task id (subtask인 경우)
  description: string;
  projectId: string;
  subtasks: InlineSubtask[];     // inline subtasks
  referencedTasks: string[];     // [[wikilink]] 참조
}

interface InlineSubtask {
  done: boolean;
  text: string;
}

interface Milestone {
  date: string;    // YYYY-MM-DD
  title: string;
  done: boolean;
}

interface MilestoneChange {
  date: string;         // 변경이 기록된 날짜
  milestoneTitle: string;
  from: string;         // 이전 날짜
  to: string;           // 새 날짜
}
```

---

## 4. Markdown 파일 포맷 (Obsidian 호환)

### project.md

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
- [ ] 2026-08-15: 베타 출시

## Milestone Changes
- 2026-07-08: 알파 출시가 2026-07-25에서 2026-07-30로 변경됨

## Tasks
- [[task-abc123]]
- [[task-def456]]
```

### task.md

```markdown
---
id: task-abc123
created: 2026-07-08
modified: 2026-07-09
status: in-progress
tags: [task, feature]
parent: task-parent01       # 서브태스크인 경우
---

# 태스크 제목

## Description
태스크 상세 설명

## Subtasks
- [ ] 서브태스크 1
- [x] 서브태스크 2
```

**규칙:**
- inline subtask = `- [ ] text`
- file subtask = project.md의 `## Tasks` 아래 `[[task-id]]` 형태로 참조
- task가 subtask를 파일로 가지려면, 해당 task.md의 `## Subtasks`에 `- [[subtask-id]]` 형태로 기재
- **양방향 설계:** 자식 task의 frontmatter에 `parent` 필드로 부모 ID 기록. 진실공급원은 부모 쪽 `## Subtasks` 링크이며, `parent`는 조회 최적화용 참조

---

## 5. TUI 화면 구성

### 5.1 전체 레이아웃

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
| Tab | ←→ switch view | ←→ switch view |
| ↑/k ↓/j | scroll sections | navigate tree |
| ←/h →/l | - | fold/unfold |
| Enter | open project/task | open detail panel |
| Space | todo → in-progress → done 순환 (선택된 task) |
| N | new project | new project |
| n | - | new task |
| e | - | inline edit (제목/설명) |
| Ctrl+E | - | 외부 $EDITOR로 열기 |
| d | - | delete selected |
| r | refresh | refresh |
| / | search | search |
| ? | toggle help modal | toggle help modal |
| q / Ctrl+C | quit | quit |

### 5.3 심볼 표시

**Milestone:**
- `✓` = 완료 (done)
- `●` = 진행중 (active)
- `○` = 예정 (future)

**Task status:**
- `●` todo (dimmed gray)
- `●` in-progress (blue)
- `✓` done (green)

**Project folder:**
- `▼` = 펼쳐짐 (expanded)
- `▶` = 접힘 (collapsed)

---

## 6. CLI 명령어

```
task-manager                          # TUI 모드 실행
task-manager project list             # 프로젝트 목록 (table)
task-manager project create <name>    # 프로젝트 생성
task-manager project show <id>        # 프로젝트 상세
task-manager project delete <id>      # 프로젝트 삭제
task-manager task list [projectId]    # 태스크 목록 (table)
task-manager task create <projectId> <title> [--status todo]
task-manager task show <id>           # 태스크 상세
task-manager task status <id> <status> # 상태 변경
task-manager task delete <id>         # 태스크 삭제
```

---

## 7. 파스텔 톤 테마

| 토큰 | 색상 | 용도 |
|------|------|------|
| `primary` | `#B4D8E7` | 파스텔 블루 - 포커스, 활성 |
| `secondary` | `#D4B8E0` | 파스텔 퍼플 - 악센트 |
| `accent` | `#B8E0C4` | 파스텔 그린 - 완료, 성공 |
| `warning` | `#F0D4B4` | 파스텔 오렌지 - 주의 |
| `danger` | `#E8B4B4` | 파스텔 레드 - 삭제, 에러 |
| `text` | `#3A3A4A` | 다크 그레이 - 본문 |
| `textMuted` | `#8A8A9A` | 그레이 - 부가정보 |
| `bg` | `#F5F0EB` | 웜 화이트 - 배경 |
| `bgPanel` | `#FEFCF8` | 오프화이트 - 패널 배경 |
| `border` | `#D8D0C8` | 라이트 브라운 - 테두리 |
| `selected` | `#C8DFE8` | 라이트 블루 - 선택 항목 배경 |
| `statusTodo` | `#D0D0D0` | 라이트 그레이 |
| `statusInProgress` | `#B8D4E8` | 라이트 블루 |
| `statusDone` | `#B8E0C4` | 라이트 그린 |

---

## 8. 개발 단계

| Phase | 작업 | 산출물 | 예상 시간 |
|-------|------|--------|-----------|
| **1** | 프로젝트 초기화 | package.json, tsconfig, eslint | 1h |
| **2** | Core 모델 및 타입 | types.ts, Project.ts, Task.ts, Milestone.ts | 1h |
| **3** | Storage 계층 | FrontmatterParser, ProjectStorage, TaskStorage | 3h |
| **4** | State Store | store.ts (proxy 기반 상태관리) | 1h |
| **5** | CLI 명령어 | commander commands: project/task CRUD | 2h |
| **6** | TUI - App Shell | App.tsx, TabBar, StatusBar, theme, view routing | 2h |
| **7** | TUI - Explorer View | TaskTree (folding), DetailPanel (markdown 렌더링) | 3h |
| **8** | TUI - Dashboard View | MilestoneTimeline, WeeklySummary, StatusSections | 3h |
| **9** | 검색, 도움말, 버그수정 | / search, ? help modal, polish | 2h |
| | **총계** | | **~19h** |

---

## 9. 주요 설계 결정

### 9.1 상태 관리
- 외부 라이브러리 없이 **Proxy 기반 단순 store** 사용
- 이유: 앱 규모가 작고, React의 `useSyncExternalStore`와 궁합이 좋음
- store는 모든 project/task를 메모리에 보유, 파일 변경시 갱신

### 9.2 편집 방식

| 작업 | 키 | 방식 |
|------|-----|------|
| 상태 변경 | Space | 선택된 task: todo → in-progress → done 순환 |
| 인라인 편집 | e | **in-place 모드 전환** — Detail 패널 내에서 직접 수정 |
| 외부 편집기 | Ctrl+E | `$EDITOR` (vim/code)로 md 파일 열기 |

**인라인 편집 상세:**
- `e` 누르면 Detail 패널이 읽기모드 → 편집모드로 전환
- 제목 영역과 설명 영역이 **입력 가능한 텍스트 필드**로 변경
- Tab으로 제목 ↔ 설명 필드 이동
- Esc: 변경 취소, Ctrl+S: 저장
- 저장 즉시 disk auto-save + tree/dashboard 동시 갱신
- 필요한 구현: TextInput 컴포넌트 (20줄) + DetailPanel 모드 전환 (30줄)
- 외부 편집기 사용시 r 키로 수동 리프레시 (파일 감시 없음)

### 9.3 Markdown 렌더링 (Detail Panel)
- 지원 문법: `#` heading, `- [ ]` checklist, `**bold**`, `[[wikilink]]`, ` ```code`
- 정규식 기반 직접 구현 (react-markdown/remark 불필요)
- 코드 블록은 ``` 라인 카운터로 내부 `- [ ]` 오탐지 방지

### 9.4 파일 저장 전략
- 모든 변경은 즉시 디스크에 저장 (auto-save)

### 9.5 검색 방식
- **트리거:** `/` 키 → StatusBar 위치에 `search> ` 프롬프트 표시
- **동작:** 입력할 때마다 store의 모든 task 제목/설명/태그를 **in-memory fuzzy matching**
- **외부 의존성 제로:** 직접 구현 (50줄 내외), rg/fzf 같은 외부 바이너리 사용 안 함
- **범위:** task 제목 + 설명 + 태그, project 제목 + 설명
- **결과:** tree view가 실시간으로 매칭 항목만 필터링
- **취소:** Esc → 검색모드 종료, 원래 tree 복원
- **이동:** Enter → 첫번째 결과 focus

### 9.6 View 전환
- Tab 키로 Dashboard ↔ Explorer 전환
- 각 View는 독립된 React 컴포넌트, mount/unmount로 생명주기 관리
- 전환시 스크롤 위치 등 상태는 store에 유지

---

## 10. 에러 처리 및 예외 케이스

| 상황 | 처리 |
|------|------|
| projects/ 디렉토리 없음 | 최초 실행시 자동 생성 |
| md 파일 형식 오류 | 파싱 에러를 StatusBar에 표시, 파일 스킵 |
| project 없는 task 참조 | broken link 표시 (흐리게) |
| 긴 경로/파일명 | Windows MAX_PATH 대비 (\\?\ prefix) |
| 비어있는 project | "No tasks" 메시지 표시 |
