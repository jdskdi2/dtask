---
status: accepted
date: 2026-07-09
decision-makers: [Doo]
---

# Proxy 기반 상태 관리 스토어

> Correction note (2026-12-16): Superseded by [0010](0010-closure-store-commit-model.md). No Proxy store exists in `src/core/store.ts`. The store is a closure object returned by `createStore()`, with a listener set plus a version counter behind `subscribe`/`getVersion` for `useSyncExternalStore`. React is `^19.2.0` in package.json, not 18. The body below is kept as the original proposal record.

## Context and Problem Statement

dtask는 Ink v7 + React 18 기반 TUI 태스크 매니저로, 전체 화면 상태(프로젝트 목록, 태스크 트리, 검색 결과 등)를 관리해야 한다.
외부 의존성을 최소화하는 것이 프로젝트의 핵심 제약 조건이며, 작은 규모의 앱에 적합한 상태 관리 방식을 선택해야 한다.

## Decision Drivers

* 외부 라이브러리 의존성 최소화
* 앱 규모가 작아 복잡한 상태 관리 도구가 필요하지 않음
* React의 최신 상태 관리 API(useSyncExternalStore)와 호환
* TypeScript 타입 안전성 보장

## Considered Options

* **Proxy + useSyncExternalStore** — JavaScript Proxy로 감싼 plain object를 store로 사용, useSyncExternalStore로 React와 연결
* **Zustand** — 경량 상태 관리 라이브러리. 저장소 크기 ~2KB
* **React Context + useReducer** — React 내장 API만 사용

## Decision Outcome

Chosen option: "Proxy + useSyncExternalStore", because 외부 의존성을 추가하지 않으면서도 React와의 통합이 자연스럽고, 앱 규모가 작아 라이브러리 도입의 이점이 미미함.

### Consequences

* Good, because 외부 상태 관리 라이브러리가 없으므로 의존성 수와 설치 시간, 보안 취약점 범위가 줄어듦
* Good, because Proxy를 통한 상태 접근이 자연스럽고 store 구조가 plain object 그대로라 이해하기 쉬움
* Good, because useSyncExternalStore는 React 18에서 안정화된 API로 외부 store와 React를 공식적인 방식으로 연결함
* Bad, because Zustand 대비 store 관련 보일러플레이트가 약간 더 필요함 (subscribe 로직, selector 등)
* Bad, because Redux DevTools 같은 디버깅 도구를 자연스럽게 사용할 수 없음

### Confirmation

store는 `src/core/store.ts`에 구현되며, Proxy를 통해 상태를 래핑하고 useSyncExternalStore로 React 컴포넌트와 연결한다.

## Pros and Cons of the Options

### Proxy + useSyncExternalStore

* Good, because 외부 의존성이 전혀 없음
* Good, because Proxy의 get/set trap으로 변경 감지와 구독을 단순하게 구현 가능
* Good, because React 18의 useSyncExternalStore로 React 외부 상태와 안전하게 동기화
* Bad, because Zustand가 제공하는 immer 미들웨어, devtools 미들웨어 등을 직접 구현해야 함

### Zustand

* Good, because ~2KB의 작은 번들 크기
* Good, because API가 단순하고 보일러플레이트가 적음
* Good, because immer, devtools, persist 등 다양한 미들웨어 생태계
* Bad, because 현재 앱 규모에서 라이브러리 도입의 이점이 미미함
* Bad, because 외부 의존성이 하나 추가됨

### React Context + useReducer

* Good, because React 내장 API로 추가 의존성 불필요
* Bad, because Context 값이 변경되면 모든 Consumer가 리렌더링되어 최적화가 어려움
* Bad, because 여러 store(Context)가 필요해지면 Provider 중첩이 깊어짐
* Bad, because 외부 파일 변경(fs watch)에 의한 store 갱신을 React 생명주기 밖에서 처리해야 함

## More Information

이 ADR은 docs/requirements.md의 제약 조건 섹션에 명시된 "상태 관리 — 직접 구현 — Redux/Zustand 등 외부 라이브러리 사용 금지" 규칙의 근거가 된다.
