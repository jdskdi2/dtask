# dtask 테스트 계획

## 1. 목적과 원칙

이 문서는 요구사항(FR)이 어떤 테스트로 검증되는지, 새 구현 조각을 어떤
기준으로 검증할지를 정한다. 전략의 근거는 ADR 0006
(`docs/adr/0006-test-strategy.md`)이다.

| 원칙 | 내용 |
|------|------|
| 3계층 | Unit(순수 함수·store·parser·CLI), UI(`ink-testing-library` 렌더링·키 입력·출력 문자열), E2E(임시 디렉터리에 실제 markdown을 두고 App 전체로 키 시퀀스 → 화면 → 디스크 파일 검증) |
| 의미 있는 커버리지 | line coverage 50% 이상 유지. 숫자 채우기용 trivial 테스트 금지 |
| 실제 동작 검증 | 파싱 결과, store 변경, 저장된 파일 내용, 화면 텍스트를 검증한다. mock 호출 여부만으로 끝내지 않는다 |
| 재현 가능성 | 누구나 `npm run test:*` 한 번으로 같은 결과를 얻는다. E2E는 `os.tmpdir()` 임시 디렉터리를 격리해 쓰고 종료 시 정리한다 |
| 수동 보완 | 실제 터미널의 ANSI 렌더링·리사이즈는 자동화로 재현되지 않으므로 실제 터미널 조작으로 보완한다 |

## 2. FR-테스트 대응표

상태 기준: **검증됨** = 요구사항의 핵심 동작을 자동화 테스트가 직접 검증,
**부분** = 일부 경로·표면만 검증, **미검증** = 구현은 있으나 전용 테스트 없음,
**미구현** = 아직 구현되지 않음(v2).

| FR | 요구사항 | 검증 테스트 파일 | 상태 |
|----|----------|------------------|------|
| FR-01 | 프로젝트 생성 | `__tests__/unit/cli.test.ts`, `__tests__/store.test.ts` | 검증됨 |
| FR-02 | 프로젝트 목록 조회 | `__tests__/ui/dashboard.test.tsx`, `__tests__/unit/cli.test.ts`(빈 목록만) | 부분 |
| FR-03 | 프로젝트 상세 조회 | `__tests__/unit/cli.test.ts`(project show), `__tests__/e2e/explorer-project-detail.test.tsx` | 검증됨 |
| FR-04 | 프로젝트 삭제 | `__tests__/store.test.ts`, `__tests__/unit/cli.test.ts` | 검증됨 |
| FR-05 | 마일스톤 관리 | `__tests__/unit/cli.test.ts`(task-마일스톤 연결·자동 완료·재개·수동 override·날짜 변경 참조 갱신 포함), `__tests__/store.test.ts`, `__tests__/parser.test.ts`(milestone 필드 round-trip) | 검증됨 |
| FR-06 | 마일스톤 변경 이력 | `__tests__/store.test.ts`, `__tests__/parser.test.ts` | 검증됨 |
| FR-07 | 리스크 관리 | `__tests__/unit/cli.test.ts`(risk describe: 추가·목록·상태 전이·역방향 거부), `__tests__/store.test.ts`(추가·삭제), `__tests__/parser.test.ts` | 검증됨 |
| FR-08 | 태스크 생성 | `__tests__/unit/cli.test.ts`, `__tests__/store.test.ts`, `__tests__/e2e/tui-to-disk.test.tsx` | 검증됨 |
| FR-09 | 태스크 목록 조회 | `__tests__/store.test.ts`, `__tests__/unit/cli.test.ts`(빈 목록·없는 프로젝트만) | 부분 |
| FR-10 | 태스크 상세 조회 | `__tests__/unit/cli.test.ts`(task show), `__tests__/ui/explorer.test.tsx` | 부분 |
| FR-11 | 태스크 상태 변경 | `__tests__/store.test.ts`, `__tests__/ui/explorer.test.tsx`, `__tests__/e2e/tui-to-disk.test.tsx` | 검증됨 |
| FR-12 | 태스크 삭제 | `__tests__/store.test.ts`, `__tests__/unit/cli.test.ts`, `__tests__/ui/explorer.test.tsx` | 검증됨 |
| FR-13 | 인라인 서브태스크 | `__tests__/store.test.ts`, `__tests__/unit/cli.test.ts` | 검증됨 |
| FR-14 | 파일 서브태스크 | `__tests__/store.test.ts`, `__tests__/parser.test.ts`, `__tests__/unit/crud.test.ts` | 검증됨 |
| FR-15 | 태스크 연결 참조 | 없음(wikilink 저장·파싱은 FR-14 테스트가 검증, TUI 표시 전용 테스트 없음) | 미검증 |
| FR-16 | 전역 검색 | `__tests__/ui/app.test.tsx`, `__tests__/fuzzyMatch.test.ts`(제목 검색 중심, 설명·태그 케이스 없음) | 부분 |
| FR-17 | 실시간 필터링 | `__tests__/ui/app.test.tsx` | 검증됨 |
| FR-18 | 검색 취소 | `__tests__/ui/app.test.tsx` | 검증됨 |
| FR-19 | Dashboard 뷰 | `__tests__/ui/dashboard.test.tsx`, `__tests__/ui/app.test.tsx` | 검증됨 |
| FR-20 | Explorer 뷰 | `__tests__/ui/explorer.test.tsx`, `__tests__/e2e/explorer-project-detail.test.tsx` | 검증됨 |
| FR-21 | 뷰 전환 | `__tests__/ui/app.test.tsx`, `__tests__/e2e/tui-to-disk.test.tsx` | 검증됨 |
| FR-22 | 키보드 조작 | `__tests__/ui/*.test.tsx`, `__tests__/e2e/tui-ops.test.tsx`(주요 키만, 전 기능 아님) | 부분 |
| FR-23 | 인라인 편집 | `__tests__/ui/explorer.test.tsx`(제목), `__tests__/e2e/description-edit.test.tsx`(설명) | 검증됨 |
| FR-24 | 외부 편집기 연동 | 없음(도움말 문구 확인만, 실제 `$EDITOR` 실행 검증 없음) | 미검증 |
| FR-25 | 도움말 | `__tests__/ui/app.test.tsx` | 검증됨 |
| FR-26 | 수동 리프레시 | `__tests__/store.test.ts`(refreshFromDisk), `__tests__/ui/app.test.tsx`(r 키 호출) | 부분 |
| FR-27 | CLI 프로젝트 명령어 | `__tests__/unit/cli.test.ts`(list는 빈 목록만 검증) | 부분 |
| FR-28 | CLI 태스크 명령어 | `__tests__/unit/cli.test.ts`(status 정상 변경·list 내용 검증 약함) | 부분 |
| FR-29 | CLI 마일스톤 명령어 | `__tests__/unit/cli.test.ts` | 검증됨 |
| FR-30 | CLI 서브태스크 명령어 | `__tests__/unit/cli.test.ts` | 검증됨 |
| FR-31 | TUI 진입 | `__tests__/unit/entry.test.ts`(no TTY 시 help), `__tests__/ui/app.test.tsx` | 부분 |
| FR-32 | CLI JSON 출력 | unit/cli.test.ts (--json describe) | 검증됨 |
| FR-33 | task 이동·이름 변경 | `__tests__/unit/cli.test.ts`(move/rename describe: 이동·orphan·동일 프로젝트·한글 slug·실패 시 무변경) | 검증됨 |
| FR-34 | CLI 리스크 명령어 | `__tests__/unit/cli.test.ts`(risk describe: 정상/빈 목록/실패 시 무변경/JSON) | 검증됨 |
| 1.4 | 완료 task 표시 정책 | `__tests__/dateUtils.test.ts`(7일 경계·modified fallback), `__tests__/ui/dashboard.test.tsx`(최근 done 표시·오래된 done 숨김·Explorer 유지) | 검증됨 |
| 1.4 | 동시 편집 보호 | `__tests__/unit/crud.test.ts`(외부 편집·rename·삭제·refresh), `__tests__/store.test.ts`(commit 전체 거부·삭제 거부), `__tests__/ui/app.test.tsx`(상태바 오류) | 검증됨 |
| 1.4 | 프로젝트 상태·아카이브 | `__tests__/parser.test.ts`(status round-trip·파일 타입 판정), `__tests__/unit/cli.test.ts`(project status describe), `__tests__/ui/dashboard.test.tsx`(archived 숨김) | 검증됨 |
| 1.4 | task 우선순위 | `__tests__/parser.test.ts`(priority round-trip), `__tests__/unit/cli.test.ts`(priority describe), `__tests__/ui/dashboard.test.tsx`(상태→우선순위→마감일 정렬) | 검증됨 |

요약: 검증됨 23, 부분 9, 미검증 2, 미구현 0 (FR-01~FR-34).

## 3. 슬라이스 테스트 기준

구현 조각(슬라이스)마다 구현 전에 테스트 계획을 먼저 세우고, PR 본문에
검증 결과를 명시한다.

| 구분 | 기준 |
|------|------|
| 사전 계획 | 조각마다 정상 / 경계 / 실패 케이스를 먼저 나열한다. 실패 케이스는 잘못된 입력 시 파일이 바뀌지 않는 것까지 검증한다 |
| 계층 선택 | 로직·저장 규칙은 Unit, 화면·키 동작은 UI, 키 → 화면 → 디스크 흐름은 E2E로 검증한다 |
| 데이터 변경 | 파일 구조·포맷·마이그레이션이 걸린 변경은 실데이터 사본으로 스모크 테스트를 필수로 한다. 원본 데이터로 직접 시험하지 않는다 |
| 회귀 | 기존 테스트 전체 통과가 기본이다. 레이아웃·포맷 가정 때문에 테스트를 고치면 PR 본문에 이유를 적는다 |
| PR 본문 | 실행한 명령, 통과 수, 신규 테스트 수, 실데이터 스모크 여부를 명시한다 |
| 경고 0 | typecheck 0 error, 테스트 0 fail·0 warning, line coverage 50% 이상(AGENTS.md 필수 규칙) |

## 4. 플랫폼 범위

| 플랫폼 | 상태 |
|--------|------|
| Linux | CI(Ubuntu)에서 전체 테스트 실행. 검증됨 |
| macOS | CI 없음. 로컬 실행 시에만 확인 가능 |
| Windows | **미검증.** CI에 Windows job이 없고, 경로·파일명·줄바꿈 관련 동작이 자동화로 확인되지 않는다 |

향후 계획:

- 경로·파일명·줄바꿈이 걸린 변경(파일 구조, slug, rename 등)은 Windows 확인
  항목을 PR 본문에 따로 적는다. 확인 항목: 경로 구분자, 파일명 금지 문자,
  긴 경로(MAX_PATH), CRLF 파일 로딩, 한글 파일명.
- Windows CI job 추가를 검토한다. 추가 전까지 Windows 관련 변경은 수동
  확인 결과를 PR에 남긴다.

## 5. 실행 방법

| 명령 | 범위 |
|------|------|
| `npm test` | 전체 테스트 (Unit + UI + E2E) |
| `npm run test:unit` | UI·E2E 제외한 단위 테스트 |
| `npm run test:ui` | `__tests__/ui` |
| `npm run test:e2e` | `__tests__/e2e` |
| `npm run test:coverage` | 전체 + 커버리지. `vitest.config.ts` threshold: line coverage 50% 미만이면 실패 |
| `npm run check` | typecheck + test:coverage + docs:build 로컬 게이트 |
