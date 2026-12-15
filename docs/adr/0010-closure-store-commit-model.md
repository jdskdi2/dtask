---
status: accepted
date: 2026-12-16
decision-makers: [Doo]
---

# Closure 기반 스토어와 commit 모델

## 맥락과 문제 정의

ADR 0001은 Proxy 기반 스토어를 채택했다. `src/core/store.ts`에는 Proxy가 존재하지 않는다. 배포된 스토어는 closure 객체이며, 그 persist 단계와 notify 단계에는 코드와 일치하는 단일 기록이 필요하다. 이 ADR은 0001을 대체한다.

## 결정 요인

* 외부 상태 라이브러리 없음
* `useSyncExternalStore(store.subscribe, store.getVersion)`를 통한 React와의 동기화
* 한 번의 mutation은 영향받는 파일을 한 번 쓰고, 그다음 리스너에게 한 번 알린다
* 타입은 구현에서 파생된 상태를 유지한다 (`Store = ReturnType<typeof createStore>`)

## 고려한 선택지

* **commit을 갖는 Closure 스토어 (선택됨, 구현됨)** — `createStore()`는 일반 객체를 반환한다. closure 변수가 `data`, `loadErrors`, `version`, 리스너 집합을 보유한다.
* **Proxy 스토어 (ADR 0001)** — 제안됐으나 `src`에 구현되지 않았다
* **Zustand** — 앱에 불필요한 의존성이 늘어나므로 ADR 0001에서 거부됐다

## 결정 결과

선택한 선택지: "commit을 갖는 Closure 스토어". 이는 `src/core/store.ts`의 모델이며, persist와 notify를 한곳에 두기 때문이다.

### 결과

* 좋은 점이다. mutation과 파일 쓰기 사이에 Proxy 트랩이나 외부 라이브러리가 없기 때문이다.
* 좋은 점이다. `commit(projectIds, taskIds)`가 id를 중복 제거하고, `modified`를 갱신하고, 해당 파일을 쓰고, `emit()`을 한 번 호출하기 때문이다.
* 좋은 점이다. `emit()`이 `version`을 올리고 각 리스너를 한 번씩 호출하기 때문이다. React는 `getVersion`으로 새 버전을 읽는다.
* 나쁜 점이다. 호출자가 영향받는 올바른 id를 `commit`에 넘겨야 하기 때문이다. id를 빠뜨리면 쓰기와 알림이 모두 누락된다.
* 중립이다. 삭제는 `deleteFileFromDisk`로 파일을 직접 unlink한 뒤, 연결된 갱신을 commit하기 때문이다.

### 확인

`src/core/store.ts`의 mutation은 먼저 `data`를 바꾸고, 그다음 영향받는 프로젝트와 태스크 id로 `commit`을 한 번 호출한다. `refreshFromDisk`와 `createProjectFromDir`는 디스크에서 다시 불러오고 쓰기 없이 `emit()`을 호출한다. `getStore()`는 처음 사용할 때 싱글턴을 만든다. `resetStore()`는 테스트를 위해 이를 지운다.

## 선택지의 장단점

### commit을 갖는 Closure 스토어

* 좋은 점이다. 호출자에게 반환되는 객체가 일반 메서드만 갖고 숨은 트랩이 없기 때문이다.
* 좋은 점이다. 한 번의 `commit` 호출이 쓰기 후 알림 순서를 소유하기 때문이다.
* 나쁜 점이다. 영향받는 id 목록을 각 호출 지점에서 수동으로 넘겨야 하기 때문이다.

### Proxy 스토어

* 좋은 점이다. 속성 쓰기가 자동으로 알릴 수 있기 때문이다.
* 나쁜 점이다. 코드에 현재 closure 모델이 필요로 하지 않는 트랩 로직이 필요하기 때문이다.

### Zustand

* 좋은 점이다. 미들웨어와 devtools가 있기 때문이다.
* 나쁜 점이다. 이 규모의 스토어를 위해 의존성이 늘어나기 때문이다.

## 추가 정보

이 ADR은 [0001](0001-proxy-based-state-store.md)을 대체하고, [0004](0004-file-save-strategy.md)가 단일 `save()` 메서드로 기술한 persist 단계를 기록한다. 0004의 자동 저장과 수동 새로고침(`r` 키) 결정은 변경되지 않았다.
