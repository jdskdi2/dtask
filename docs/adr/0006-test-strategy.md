---
status: accepted
date: 2026-12-03
decision-makers: [Doo]
---

# 테스트 전략 — Unit / UI / E2E 3계층 + 의미 있는 커버리지 50%

## Context and Problem Statement

dtask는 현재 6개의 vitest 단위 테스트 파일(581줄)만 가지고 있으며, 커버리지는 측정하지 않는다(`@vitest/coverage-v8` 미설치, `vitest.config.ts`에 threshold 없음). TUI는 Ink v7 + React 19 기반이라 단위 테스트만으로는 키 입력 → 화면 갱신 → 파일 저장까지의 실제 흐름을 검증할 수 없다. 사용자 요구는 다음과 같다.

* 자동화 테스트를 언제든 실행할 수 있어야 한다 (로직 + UI + E2E 모두 포함).
* Unit test line coverage 50% 이상을 유지하되, 숫자 채우기용 테스트가 아니라 의미 있는 테스트를 작성한다.
* 코디네이터가 실제 TUI를 열어서 직접 조작해 보는 테스트가 가장 중요하다.

## Decision Drivers

* **Meaningful over metric** — 커버리지 숫자를 맞추기 위한 trivial 테스트 배제
* **Reproducible** — 누구나 `npm run test:*` 한 번으로 같은 결과를 얻을 수 있어야 함
* **Cross-platform** — Windows(현재 환경), macOS, Linux에서 동일하게 동작
* **Low dependency cost** — 검증된 경량 도구만 추가
* **Real user flow** — 키 입력부터 파일 저장까지의 전체 흐름 검증

## Considered Options

* **vitest + ink-testing-library 3계층 (선택안)**
* **Playwright / node-pty 기반 실제 PTY E2E** — 가장 사실적이나 Windows에서 네이티브 빌드·셸 차이로 불안정
* **수동 테스트만 유지** — 재현 불가, 회귀 방지 불가

## Decision Outcome

Chosen option: "vitest + ink-testing-library 3계층". 단위 로직은 순수 함수/스토어/파서를 직접 검증하고, UI는 `ink-testing-library`로 컴포넌트를 렌더링해 키 입력과 출력 문자열을 검증하며, E2E는 임시 프로젝트 디렉터리에 실제 markdown 데이터를 두고 `App` 전체를 띄워 키 시퀀스 → 화면 → 디스크 파일까지 검증한다. 별도 PTY는 자동화 대상에서 제외하고, 실제 터미널 조작은 코디네이터가 Orca 터미널로 수행하는 수동 테스트로 둔다.

Coverage는 `@vitest/coverage-v8`로 측정하고 `lines: 50` threshold를 `vitest.config.ts`에 고정한다. 테스트는 `describe/it` 구조를 유지하며, 각 테스트는 실제 동작(파싱 결과, store 변경, 저장된 파일 내용, 화면 텍스트)을 검증한다.

### Consequences

* Good, because 추가 의존성이 `ink-testing-library`, `@vitest/coverage-v8` 정도로 제한적이다
* Good, because 모든 계층이 같은 vitest runner를 쓰므로 `npm test` 하나로 전체를 돌릴 수 있다
* Good, because 네이티브 PTY 없이도 키 입력 → 화면 → 파일 저장 전체 흐름을 재현할 수 있다
* Bad, because 실제 터미널의 ANSI 렌더링/리사이즈 동작은 자동화 테스트로 완전히 재현되지 않는다 (수동 테스트로 보완)
* Bad, because ink-testing-library가 React 19와 함께 동작하는지 의존성 버전 확인이 필요하다

### Confirmation

성공 기준: `npm run test:unit`, `npm run test:ui`, `npm run test:e2e`, `npm run test:coverage`가 모두 통과하고 line coverage가 50% 이상이며, 커버리지 threshold 미달 시 명령이 실패한다. 수동 테스트는 Orca 터미널에서 `npm run dev`를 실행해 실제 키 조작 후 화면과 저장 파일을 확인한다.

## Pros and Cons of the Options

### vitest + ink-testing-library 3계층

* Good, because 기존 vitest 구조를 그대로 확장한다
* Good, because Ink 컴포넌트를 실제로 렌더링해 출력 문자열을 검증할 수 있다
* Good, because 임시 디렉터리를 격리해 E2E가 실제 파일을 안전하게 읽고 쓴다
* Neutral, because 터미널 크기/색상 등은 테스트에서 고정 값으로 단순화한다
* Bad, because 실제 PTY의 키 코드 처리와 완전히 동일하지는 않다

### Playwright / node-pty 기반 실제 PTY E2E

* Good, because 실제 터미널 환경과 가장 가깝다
* Bad, because Windows에서 native 모듈 빌드와(conpty) 셸 차이로 CI가 불안정하다
* Bad, because 테스트 실행마다 터미널 프로세스를 띄워 느리고flate하기 어렵다

### 수동 테스트만 유지

* Good, because 추가 코드가 없다
* Bad, because 재현 불가, 회귀 방지 불가, 커버리지 측정 불가

## More Information

테스트 파일은 `__tests__/` 아래에 `*.test.ts` / `*.test.tsx`로 둔다. E2E는 임시 프로젝트 디렉터리를 `os.tmpdir()`에 만들고 테스트 종료 시 정리한다. 커버리지 보고서는 `coverage/`에 생성하고 `.gitignore`에 추가한다.
