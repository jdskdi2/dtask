# dtask — Task Manager (TUI + CLI)

## 프로젝트 개요

Obsidian 호환 markdown 파일을 데이터 저장소로 사용하는 태스크 매니저.
Ink v7 기반 TUI + commander CLI, 상태관리 라이브러리 없이 Proxy 기반 store.

## 기술 스택

| 항목 | 대상 |
|------|------|
| TUI | Ink v7 + React 18 |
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
npx tsx src/cli/index.ts   # 직접 실행
```

## 코딩 컨벤션

- **타입:** TypeScript strict mode, `any` 사용 금지
- **모듈:** named export 우선, default export 지양
- **파일명:** PascalCase (컴포넌트/클래스), camelCase (유틸)
- **임포트:** `@/` alias 없음, 상대경로 사용
- **테스트:** `__tests__/*.test.ts` 에 작성, `describe/it` 사용
- **스타일:** 외부 UI 라이브러리 최소화 (Ink 외 모든 UI 직접 구현)

## 설계 결정 (변경 전 반드시 숙지)

1. **상태관리:** 외부 라이브러리 없이 Proxy 기반 store. store는 모든 데이터를 메모리에 보유, 파일 변경시 갱신.
2. **Markdown:** Obsidian 호환 frontmatter + 본문. 정규식 기반 직접 파싱 (react-markdown/remark 불필요).
3. **파일 저장:** 모든 변경 즉시 디스크 저장 (auto-save). 파일 감시 없음, r 키로 수동 리프레시.
4. **뷰 전환:** Tab 키로 Dashboard ↔ Explorer 전환. 각 View는 독립 컴포넌트.
5. **검색:** `/` 키 → in-memory fuzzy matching, 외부 바이너리 사용 안 함.
6. **편집:** `e` 키로 in-place 편집 모드, `Ctrl+E`로 외부 `$EDITOR` 오픈.
7. **심볼:** milestone (✓/●/○), task status (● todo / ● in-progress / ✓ done)
8. **파일 포맷:** project.md + task.md, `[[wikilink]]` 참조, 양방향 설계 (부모 `## Subtasks`가 진실공급원, 자식 `parent` 필드는 조회 최적화용)

## Skills 라우팅

`.agents/skills/` 디렉토리의 skill은 프로젝트 전역에 적용됩니다.
각 skill의 SKILL.md description에 따라 자동으로 로드됩니다.

| Skill | 트리거 |
|-------|--------|
| karpathy-guidelines | 모든 코딩/리뷰/리팩터링 작업 |

새 skill 추가시:
1. `.agents/skills/<name>/SKILL.md` 생성
2. SKILL.md frontmatter의 `description`에 트리거 조건 명시
3. 상단 표에 라우팅 정보 추가

## 참고

전체 요구사항은 `docs/requirements.md` 참조. 이 AGENTS.md는 요구사항의 핵심만 요약한 것이므로, 상세 설계/스펙은 반드시 해당 문서를 먼저 읽을 것.
