> ARCHIVED (2026-12-16): This document is superseded and kept for history only. Do not use it as a specification. Current sources of truth are `docs/requirements.md`, `DESIGN.md`, and `docs/adr/`.

# 요구사항 명세 — Gap Analysis

> `docs/requirements.md` 기준으로 식별된 7가지 미비점에 대한 분석 및 개선 제안.

---

## 1. TUI 기능 범위 불명확

### 문제점

TUI에 대한 설명이 5.1 레이아웃 (아스키 그림)과 5.4~5.5의 3~4줄 설명이 전부.
구체적으로 **어떤 조작이 어떤 UI 패턴으로 동작하는지** 정의가 없음.

| 항목 | 현재 상태 | 문제 |
|------|----------|------|
| 프로젝트 카드 구성 | "milestone 진행상황 포함" | 진행률 표시 방식? risk indicator 표시? 없음 |
| Explorer 상세 패널 | "제목, 상태, 설명, 서브태스크, 연결 참조" | 리스크는? 마일스톤은? |
| 생성/삭제/수정 UI | 정의 없음 | 인라인? 모달? 하단 프롬프트? 전체 화면 전환? |
| 마일스톤 상태 변경 | 정의 없음 | Space로 순환? 별도 명령어? |
| 리스크 추가/삭제 | 정의 없음 | TUI에서 지원하는가? CLI 전용인가? |

### 보완이 필요한 부분

- 각 뷰(Dashboard/Explorer)에서 **어떤 기능까지 가능한지** 경계 정리
- CRUD 동작의 **UI 패턴 통일** (일관된 사용자 경험)
- TUI에서 **지원하지 않는 기능** 명시 (의도적인 스코프 아웃)

### 변경 제안

```markdown
### 5.x 인터페이스별 기능 매트릭스

| 기능 | TUI Dashboard | TUI Explorer | CLI |
|------|:---:|:---:|:---:|
| 프로젝트 목록 조회 | ✅ 카드 형태 | ✅ 트리 형태 | ✅ |
| 프로젝트 생성 | ❌ | ❌ | ✅ |
| 프로젝트 삭제 | ❌ | ✅ 키맵 d | ✅ |
| 마일스톤 상태 변경 | ❌ | ✅ Space 순환 | ❌ |
| 리스크 추가/삭제 | ❌ | ❌ | ❌ (store 전용) |
| ... | | | |
```

5.4/5.5 섹션을 각 뷰의 **위젯 단위**로 세분화:

```markdown
### 5.4 Dashboard 뷰 구성
- **ProjectCard**: 프로젝트명, milestone 진행률 ( n/m 완료), risk 개수
  - 클릭(Enter): → Explorer 해당 프로젝트 포커스
- **InProgressSection**: status === 'in-progress'인 태스크
  - 각 행: 심볼 + 제목 + 태그
  - Space: 상태 순환
- **UpcomingSection**: status === 'todo'인 태스크
- **DoneSection**: status === 'done'인 태스크 (기간별 분류)

### 5.5 Explorer 뷰 구성
- **ProjectTree** (좌측)
  - 프로젝트 접기/펼치기 (←/→ 또는 h/l)
  - 태스크 목록 표시
  - n: 새 태스크 (인라인 입력 프롬프트)
  - d: 선택한 태스크/프로젝트 삭제 (확인 프롬프트)
- **DetailPanel** (우측)
  - 태스크: 제목, 상태, 설명, 서브태스크 (체크박스), wikilink 참조
  - 프로젝트 선택시: 설명, 마일스톤 목록, 리스크 목록, 태스크 목록
  - e: 인라인 편집 모드 (제목 또는 설명)
```

---

## 2. FR과 인터페이스(TUI/CLI) 매핑 부재

### 문제점

현재 FR 테이블(2.1~2.5)은 기능만 나열하고 **해당 기능이 어떤 접점을 통해 제공되어야 하는지** 전혀 명시하지 않음.
개발자가 "이 FR을 구현하라"고 했을 때 TUI를 만들어야 할지 CLI를 만들어야 할지 알 수 없음.

### 보완이 필요한 부분

- 모든 FR에 `Interface` 컬럼 추가 (TUI / CLI / Both)
- TUI 전용 기능과 CLI 전용 기능을 구분하는 기준 필요
- store 전용(아직 UI 없음) 기능 표시

### 변경 제안

FR 테이블에 `Interface` 컬럼 추가:

```markdown
| ID | 요구사항 | Interface | 설명 |
|----|---------|:---------:|------|
| FR-01 | 프로젝트 생성 | CLI | ... |
| FR-05 | 마일스톤 관리 | TUI+CLI | ... |
| FR-07 | 리스크 관리 | Store | ... |
```

Interface 값:
- **CLI** — commander 명령어로만 가능
- **TUI** — TUI 화면에서만 가능
- **Both** — 양쪽 다 가능
- **Store** — 내부 API만 존재, 아직 UI 없음

### Review
- Store: None(Code only)로 수정

---

## 3. 사용자 시나리오(User Story) 부재

### 문제점

"대상 사용자"만 정의되어 있고 **누가, 언제, 어떤 순서로 이 도구를 사용하는지**에 대한 맥락이 없음.
이 맥락이 없으면:
- Dashboard에 무엇을 먼저 보여줄지 결정 불가
- 키맵 우선순위 결정 불가 (자주 쓰는 동작에 짧은 키 할당)
- 불필요한 기능 스코프아웃 판단 불가

### 보완이 필요한 부분

- 2~3개의 전형적인 사용자 시나리오 작성
- "아침 루틴", "회의 중", "일일 정리" 같은 시간 기반 시나리오

### 변경 제안

```
## 1.x 사용자 시나리오

### 아침 루틴 (10분)
1. `dtask` 실행 → Dashboard 확인
2. 오늘 할 일(In Progress) 확인
3. 새로운 task가 생겼으면 `n` → 프로젝트 선택 → 제목 입력
4. 완료된 task에 Space 눌러서 상태 변경
5. `q`로 종료

### 프로젝트 리뷰 (30분, 주간)
1. `dtask project list`로 전체 프로젝트 현황
2. `dtask project show <id>`로 특정 프로젝트 상세
3. 마일스톤 진행률 확인
4. 리스크 현황 점검
5. `dtask milestone update <id> <index> done`으로 완료 처리
```

### Review
- 사용자 시나리오와 AI 시나리오를 분리하면 좋을 듯
- 사용자 시나리오는 TUI와 Obsidian을 사용하는 시나리오
- AI 시나리오는 CLI를 사용하는 시나리오로 작성
  - 예외 case
  - CRUD 에 필요한 항목들
  - 사실 시나리오 보다는 skills로 만들 수 있는 기능들의 나열 정도면 적합할 듯

---

## 4. 데이터 제약 조건 미정의

### 문제점

데이터 관계의 경계 조건이 문서화되지 않아 개발 중 일관성이 깨질 위험이 있음.

### 보완이 필요한 부분

| 질문 | 현재 상태 |
|------|----------|
| task는 반드시 project에 속해야 하는가? | ❓ 미정의 (프론트매터에 `project:` 옵셔널) |
| project 삭제시 task의 `project` 필드는? | 구현은 삭제, 명세는 없음 |
| orphan task(소속 project 없는 task) 허용? | ❓ 미정의 |
| 부모 task 삭제시 자식 task는? | ❓ 미정의 |
| 파일명 규칙은? | ❓ 미정의 |
| 동일 프로젝트 내 task ID 중복 방지? | ❓ 미정의 (generateId는 랜덤) |

### 변경 제안

```
## 4.x 데이터 제약 조건

| 조건 | 규칙 |
|------|------|
| Task-Project 관계 | task는 0 또는 1개의 project에 속함 (orphan 허용) |
| Project-Task 관계 | project는 0..N개의 task를 가짐 |
| 삭제 전파 | project 삭제시 소속 task도 함께 삭제 |
| 부모-자식 관계 | 부모 task 삭제시 자식의 parent 필드만 제거 (자식은 유지) |
| 파일명 | `{type}-{id8}.md` (proj-, task- 접두사) |
| ID 중복 | 생성시 랜덤 문자열, 충돌시 재시도 (구현은 미적용) |
```

---

## 5. 상태 천이 규칙 부재

### 문제점

상태 간 전이가 가능한지/불가능한지 정의되지 않아서 구현과 의도 사이에 간극 발생 가능.

### 보완이 필요한 부분

- Task 상태: 순환인가 (`todo → in-progress → done → todo`)? 비순환인가 (`done`에서 정지)?
- Milestone 상태: `future → active → done` 단방향? 되돌리기 가능?
- Risk: severity만 있고 `status(open/mitigated/closed)`가 필요한가?
- MilestoneChange 기록 트리거 조건

### 변경 제안

```markdown
### 4.x 상태 천이 규칙

**Task status:**
```
todo ──→ in-progress ──→ done
  ↑                        │
  └───────── ← ────────────┘  (순환 허용)
```
Space 키로 순환. 단, 의도치 않은 done→todo 전환을 막기 위해
단축키 두 번 연속 또는 확인 프롬프트 고려.

**Milestone status:**
```
future ──→ active ──→ done
   ↑                    │
   └──── ← ────────────┘  (되돌리기 허용, 변경 이력 기록)
```

**Risk:** severity 분류만 (status 필드 없음).
필요시 v2에서 open/mitigated/closed 추가 검토.
```

### Review
- Risk status: open, progress, closed
- Task status: 순환
- Milestones: Task의 상태와 동일. todo progress done 순환.
- MilestonesChange: cli로 edit한 경우. 단, edit 시 사유 반드시 기재 필요함.

---

## 6. 우선순위(P0/P1) 구분 없음

### 문제점

모든 FR이 동등한 가중치로 나열되어 있어 **MVP 스코프 판단**이 불가능.
"이 기능이 없어도 출시할 수 있는가?"에 대한 기준이 없음.

### 보완이 필요한 부분

- 각 FR에 우선순위 레이블(P0~P2) 추가
- P0: 반드시 있어야 하는 기능 (launch blocker)
- P1: 있어야 하지만 일단 스킵 가능
- P2: Nice to have

### 변경 제안

```markdown
| ID | 요구사항 | Priority | Interface |
|----|---------|:--------:|:---------:|
| FR-01 | 프로젝트 생성 | P0 | CLI |
| FR-07 | 리스크 관리 | P2 | Store |
| FR-15 | 전역 검색 | P1 | TUI |
```

우선순위 기준:
- **P0**: 프로젝트/태스크 CRUD, 기본 TUI 네비게이션
- **P1**: 검색, 마일스톤, 서브태스크
- **P2**: 리스크, 외부 편집기, 마일스톤 변경 이력

### Review
- UI, UX, CLI 먼저
- UI, UX: User(사람)이 Project와 task 진행사항을 편하게 확인하기 위한 용도.
- CLI: AI(LLM)을 이용하여 업무를 task 단위로 분류하고 해당 task를 생성하기 위한 용도로 사용됨.
- TUI의 기능은 간단한 task 생성 또는 진행사항 변경을 먼저 구현. 그 후 추가 edit 기능 구현
- User는 Obsidian과 TUI로 전환하며 프로젝트 관리에 집중할 수 있도록. 
---

## 7. CLI 명세와 실제 구현 불일치

### 문제점

현재 `docs/requirements.md` 5.6절의 CLI 명령어가 실제 구현과 다름:

| 항목 | 명세 (doc) | 실제 (구현) |
|------|-----------|------------|
| 바이너리명 | `task-manager` | `dtask` |
| milestone 명령어 | 없음 | `milestone list/add/update` |
| risk 명령어 | 없음 | 없음 (store 전용) |
| subtask 명령어 | 없음 | `subtask add/toggle` |
| project 명령어 | `show` | `show` (동일) |
| task 명령어 | `status` 인자 지정 | `status` 인자 지정 (동일) |

### 보완이 필요한 부분

- CLI 명령어 트리 전체를 문서화 (commander 기준)
- 실제 구현된 명령어와 doc 싱크
- `dtask --help` 출력을 문서에 포함시키거나 참조

### 변경 제안

5.6절 내용을 실제 구현 기반으로 전면 교체:

```markdown
### 5.6 CLI 명령어 형식

```
$ dtask --help                    # 전체 도움말
$ dtask project list              # 프로젝트 목록
$ dtask project create <name>     # 프로젝트 생성
$ dtask project show <id>         # 프로젝트 상세 (milestone, risk, task 목록)
$ dtask project delete <id>       # 프로젝트 삭제
$ dtask task list [projectId]     # 태스크 목록 (projectId 생략시 전역)
$ dtask task create <projectId> <title>
$ dtask task show <id>            # 태스크 상세 (subtask 포함)
$ dtask task status <id> <status> # 상태 변경
$ dtask task delete <id>          # 태스크 삭제
$ dtask milestone list <projectId>
$ dtask milestone add <projectId> <date> <title>
$ dtask milestone update <projectId> <index> <status>
$ dtask subtask add <taskId> <text>
$ dtask subtask toggle <taskId> <index>
$ dtask                           # 인자 없음 → TUI 모드
```
```
