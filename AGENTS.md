# dtask — Task Manager (TUI + CLI)

## 프로젝트 개요

Obsidian 호환 markdown 파일을 데이터 저장소로 사용하는 태스크 매니저.
Ink v7 기반 TUI + commander CLI, 상태관리 라이브러리 없이 closure 기반 store를 쓴다 (ADR 0010).

## 기술 스택

| 항목 | 대상 |
|------|------|
| TUI | Ink v7 + React 19 (`^19.2.0`) |
| CLI | commander |
| Markdown 파싱 | 직접 구현 (정규식) |
| 실행 | tsx (빌드 불필요) |
| 테스트 | vitest |
| 타입 | TypeScript 5 (strict mode) |
| 패키지매니저 | npm |

## 디렉토리 구조

```
dtask/
├── src/
│   ├── cli/            # commander commands
│   ├── tui/            # Ink components, views, hooks
│   ├── core/           # Domain models, store, types
│   └── storage/        # FrontmatterParser, CRUD
├── projects/           # 실제 markdown 데이터 저장소
├── __tests__/
├── .agents/skills/     # Codex skills
├── AGENTS.md
└── docs/requirements.md
```

## 명령어

```bash
npm run dev          # 개발 모드
npm test             # vitest 실행
npm run check        # typecheck + test:coverage + docs:build (아래 필수 규칙의 로컬 게이트)
npx tsx src/cli/index.ts   # 직접 실행
```

`npm run check`는 필수 규칙 중 로컬에서 재설치 없이 돌릴 수 있는 게이트 셋을 순서대로 실행한다. typecheck 0 error, coverage 테스트 통과와 커버리지 기준, docs 빌드 경고 0을 한 번에 확인한다. `npm install` 시점의 경고(설치 cwd 문제 포함)와 원격 CI annotation은 이 명령에 포함되지 않으며 별도로 확인한다.

## 코딩 컨벤션

- **타입:** TypeScript strict mode, `any` 사용 금지
- **모듈:** named export 우선, default export 지양
- **파일명:** PascalCase (컴포넌트/클래스), camelCase (유틸)
- **임포트:** `@/` alias 없음, 상대경로 사용
- **테스트:** `__tests__/` 루트와 `__tests__/unit/`에 `.test.ts`, `__tests__/ui/`와 `__tests__/e2e/`에 `.test.tsx`로 작성, `describe/it` 사용
- **스타일:** 외부 UI 라이브러리 최소화 (Ink 외 모든 UI 직접 구현)

## Documents

1. Requirement: docs/requirements.md
   - Requirement 문서는 AI 임의로 추가, 수정, 삭제하지 않는다.
   - Requirement 문서의 추가, 수정, 삭제가 필요한 경우 사용자에게 명확한 이유와 변경 방향을 제시하고 승인을 받은 후 적용해야한다.
2. ADR: docs/adr/**
   - Architecture Decision 관련 변경 시 ADR 문서를 먼저 추가한다.
3. Design: DESIGN.md

## Workflow
1. 기능의 추가, 수정, 삭제 시 Requirement 문서를 먼저 업데이트 후 코드를 수정 한다. 
2. 디자인의 변경 시 DESIGN.md 문서를 먼저 업데이트 후 디자인 변경을 한다.
3. Architecture Decision 관련 변경 시 ADR 문서를 먼저 생성하거나 업데이트 후 코드를 수정한다.

경량 경로: 이미 명세된 동작에 대한 버그 수정과 테스트 전용 변경은 requirements를 먼저 수정하지 않아도 진행할 수 있다. 명세를 바꾸는 작업은 계속 requirements-first와 owner 승인을 거친다. 위의 필수 규칙(빌드 경고 0)은 경량 경로에서도 그대로 적용된다.

## 필수 규칙 (MUST)

- **빌드 경고 0 (zero build warnings):** 모든 빌드·테스트·CI는 항상 경고 0으로 유지한다. 하나라도 나오면 통과시키지 않는다.
  - `npm run typecheck`: tsc 0 error
  - `npm run test:coverage`: 0 warning, 0 fail, line coverage ≥ 50%
  - `npm run docs:build`: 0 warning
  - `npm install`: 설정 가능한 `npm warn` 0 (esbuild install script는 `.npmrc allow-scripts`, audit/fund는 `--no-audit --no-fund`; vitepress/glob 같은 transitive deprecation은 상류에서만 해결)
  - GitHub Actions: annotation 0, Node20 폐기 경고 없는 최신 action 버전 사용
  - 줄바꿈: `.gitattributes`로 `* text=auto eol=lf`
- 별개로 `npm audit` 보안 취약점은 빌드 경고와 다름. 현재 vitepress→vite→esbuild transitive 3건이며, `npm audit fix --force`는 vitest@4/coverage@5로 깨지므로 임의로 올리지 않는다 (사용자 판단).

## 설계 결정 (변경 전 반드시 숙지)

1. **상태관리:** 외부 라이브러리 없이 closure 기반 store (ADR 0010). store는 모든 데이터를 메모리에 보유하고, mutation은 commit 한 번으로 관련 파일을 저장한 뒤 emit한다.
2. **Markdown:** Obsidian 호환 frontmatter + 본문. 정규식 기반 직접 파싱 (react-markdown/remark 불필요).
3. **파일 저장:** 모든 변경 즉시 디스크 저장 (auto-save). 파일 감시 없음, r 키로 수동 리프레시.
4. **뷰 전환:** Tab 키로 Dashboard ↔ Explorer 전환. 각 View는 독립 컴포넌트.
5. **검색:** `/` 키 → in-memory fuzzy matching, 외부 바이너리 사용 안 함.
6. **편집:** `e` 키로 in-place 편집 모드, `Ctrl+E`로 외부 `$EDITOR` 오픈.
7. **심볼:** task/milestone/risk 공통 `○` todo·future·open / `◐` in-progress·active·progress / `●` done·done·closed (`src/core/symbols.ts` 기준)
8. **파일 포맷:** project.md + task.md, `[[wikilink]]` 참조, 양방향 설계 (부모 `## Subtasks`가 진실공급원, 자식 `parent` 필드는 조회 최적화용)

## Skills 라우팅

1. karpathy-guideline
   - 모든 코딩/리뷰/리팩터링 작업 시 karpathy-guideline 호출
2. adr
   - Create, manage, and review Architectural Decision Records (ADRs)
   - ADR 작성이 필요한 경우 먼저 "ADR 작성을 제안합니다."라고 말하세요.

## 참고

1. `docs/requirements.md`: Requirements, Detail specification
2. `docs/adr`: Architectural Decision Records
