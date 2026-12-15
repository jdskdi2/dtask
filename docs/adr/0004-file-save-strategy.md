---
status: accepted
date: 2026-07-09
decision-makers: [Doo]
---

# 파일 저장 전략 — 즉시 자동 저장과 수동 리프레시

> Correction note (2026-12-16): There is no single `save()` method in `src/core/store.ts`. Mutations call the internal `commit(projectIds, taskIds)`, which writes the affected project and task files (deduplicated, `modified` date updated) and then calls `emit()` once. Deletions unlink the file directly, then commit the linked updates. See [0010](0010-closure-store-commit-model.md). The auto-save plus manual refresh decision below is unchanged.

## Context and Problem Statement

dtask는 Obsidian 호환 markdown 파일을 데이터 저장소로 사용하는 터미널 기반 태스크 매니저다. TUI와 CLI 두 가지 모드로 동작하며, 두 모드 모두 변경 사항을 디스크에 영구 저장해야 한다. 상태 변경이 발생할 때마다 파일을 어떻게 저장할 것인가? 저장 방식은 단순해야 하고, 사용자에게 예측 가능해야 하며, 외부 편집이나 Git과의 충돌을 최소화해야 한다.

## Decision Drivers

* **구현 단순성** — 디바운스, 큐, 충돌 해결 로직이 없어야 함
* **예측 가능성** — 사용자가 저장 시점을 항상 알 수 있어야 함
* **플랫폼 신뢰성** — 크로스플랫폼 파일 감시(fs.watch)의 알려진 불안정성을 회피해야 함
* **Git 친화성** — 모든 변경이 즉시 파일 단위로 반영되어 diff가 명확해야 함
* **양방향 안전성** — 앱 내 편집과 외부 편집이 충돌하지 않는 구조여야 함

## Considered Options

* **Auto-save + 수동 리프레시 (선택)** — 모든 변경마다 즉시 디스크에 쓰고, 외부 변경은 `r` 키로 수동 반영
* **fs.watch 자동 감시** — Node.js fs.watch 또는 chokidar로 파일 변경을 자동 감지하여 store에 반영
* **저장 버튼 방식 (Save on demand)** — 사용자가 명시적으로 저장(Ctrl+S 등)할 때만 디스크에 기록
* **주기적 저장 (Periodic auto-save)** — N초마다 혹은 디바운스 후 변경 사항을 모아서 저장

## Decision Outcome

Chosen option: "Auto-save + 수동 리프레시", because 구현이 가장 단순하고 레이스 컨디션 위험이 없으며, 사용자에게 저장 시점이 완전히 투명하기 때문이다. 외부 편집은 `r` 키로 명시적 갱신하며, 이는 의도된 디자인이다.

### Consequences

* Good, because 저장 관련 부가 로직(디바운스, 큐, 충돌 감지)이 전혀 없어 코드가 단순하고 버그 발생 가능성이 낮음
* Good, because 모든 변경이 즉시 디스크에 기록되므로 예기치 않은 종료에도 데이터 손실이 없음
* Good, because Git diff가 각 변경을 개별 파일 단위로 정확히 반영함
* Bad, because 잦은 I/O로 성능 병목이 발생할 가능성이 있음 (단, 태스크 매니저의 변경 빈도는 낮아 현실적 영향은 미미함)
* Bad, because 외부 편집(fs.watch 부재)을 `r` 키로만 반영해야 하므로, 여러 창에서 동시 편집 시 불편할 수 있음
* Bad, because 변경 횟수만큼 파일에 접근하므로 SSD 수명에 극히 미미한 영향

### Confirmation

store의 모든 mutation 메서드는 마지막에 `save()`를 호출한다. `src/core/store.ts`에서 save 함수가 각 변경 직후 동기적으로 실행됨을 확인할 수 있다.

## Pros and Cons of the Options

### Auto-save + 수동 리프레시

즉시 디스크 기록, `r` 키 수동 갱신.

* Good, because 디바운스나 큐 로직 없이 구현이 직관적임
* Good, because 저장 실패 시 호출 지점에서 즉시 오류를 반환하므로 에러 처리가 명확함
* Good, because fs.watch의 플랫폼별 불안정성(chokidar 의존성)을 회피함
* Bad, because 변경 한 번에 한 번의 I/O가 발생하여 대량 변경 시 비효율적

### fs.watch 자동 감시

Node.js fs.watch API나 chokidar로 파일 변경을 실시간 감지.

* Good, because 외부 편집 내용이 자동으로 반영되어 사용자 조작이 불필요함
* Bad, because fs.watch는 macOS에서 이벤트 중복/누락 문제, Windows에서 경로 이슈 등 플랫폼별 버그가 알려져 있음
* Bad, because chokidar를 추가하면 외부 의존성이 늘어남 (프로젝트 철학에 위배)
* Bad, because 내부 편집 → 파일 저장 → fs.watch 트리거 → store 갱신의 불필요한 순환 가능성

### 저장 버튼 방식 (Save on demand)

사용자의 명시적 저장 요청(Ctrl+S 등)이 있을 때만 디스크에 기록.

* Good, because I/O 횟수를 사용자가 직접 제어할 수 있음
* Bad, because 저장하지 않고 종료하면 작업 내용이 손실됨
* Bad, because TUI 환경에서 전통적인 저장 단축키(Ctrl+S)는 터미널의 출력 정지와 충돌할 수 있음
* Bad, because "저장했는지"에 대한 인지 부담이 사용자에게 전가됨

### 주기적 저장 (Periodic auto-save)

setInterval 기반 N초 간격 저장 혹은 변경 후 디바운스하여 한 번에 저장.

* Good, because 여러 변경을 모아서 한 번에 저장하므로 I/O 횟수가 줄어듦
* Bad, because 디바운스 타이밍과 저장 간격의 복잡성을 관리해야 함
* Bad, because 주기 사이에 크래시가 발생하면 데이터가 손실됨
* Bad, because 사용자가 "지금 저장되었는지" 직관적으로 알기 어려움

## More Information

이 결정은 프로젝트 시작 시점의 설계 원칙(단순성 우선, 의존성 최소화)에서 자연스럽게 도출되었다. Auto-save 전략은 AGENTS.md의 설계 결정 항목에 명시되어 있으며, 구체적인 구현은 `src/core/store.ts`의 mutation 메서드들이 `save()`를 호출하는 패턴으로 일관되게 적용된다.
