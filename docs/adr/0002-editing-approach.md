---
status: accepted
date: 2026-07-09
decision-makers: [Doo]
---

# 편집 방식 — 인라인 편집과 외부 편집기 병행

> Correction note (2026-12-16): `src/tui/views/ExplorerView.tsx` and a `TextInput` component in `DetailPanel.tsx` do not exist. `src/tui/views/Explorer.tsx` handles `e` (title edit only, via `store.updateTaskTitle`) and Ctrl+E (via `spawnSync` plus `refreshFromDisk`). `src/tui/components/DetailPanel.tsx` is display only. The store has `updateTaskDescription`, but no TUI description edit UI exists yet (FR-23 remains partial). The inline plus external editor direction below is unchanged.

## Context and Problem Statement

dtask는 터미널 기반 태스크 매니저로, 사용자가 태스크의 제목, 설명, 상태를 빠르게 수정할 수 있어야 한다.
Ink TUI 환경에서 마우스 없이 키보드만으로 효율적인 편집이 가능해야 하며, 마크다운 프론트매터 파일을 진실 공급원으로 유지해야 한다.
간단한 상태 변경에서부터 본문 전체 수정까지 다양한 편집 깊이를 지원하는 방식을 결정해야 한다.

## Decision Drivers

* 최소 외부 의존성 — 리치 텍스트 에디터, 폼 라이브러리 등을 도입하지 않음
* 키보드 중심 워크플로 — 모든 편집 동작이 키보드로만 가능해야 함
* TUI 일관성 — 편집 경험이 터미널 환경에 자연스럽게 녹아들어야 함
* 파일 포맷을 진실 공급원으로 유지 — 편집 후 즉시 디스크에 자동 저장

## Considered Options

* **인라인 편집 + 외부 편집기** — Detail 패널에서 'e' 키로 읽기/편집 모드 전환, Ctrl+E로 `$EDITOR` 실행
* **모달 편집** — 편집 전용 모달/다이얼로그를 띄워 수정 (vim의 `:edit` 방식)
* **전체화면 편집 뷰** — 전용 전체 터미널 편집 화면으로 전환
* **외부 편집기 전용** — 인라인 편집 없이 항상 `$EDITOR`로만 편집

## Decision Outcome

Chosen option: "인라인 편집 + 외부 편집기", because 잦은 작은 수정(상태 전환, 제목/설명 변경)에는 인라인 편집이 빠르고, 큰 내용 변경에는 외부 편집기가 적합한 계층적 접근을 제공함.

### Consequences

* Good, because Space 키로 상태 전환, 'e' 키로 제목/설명 수정, Ctrl+E로 전문 편집까지 편집 깊이별 최적 경로를 제공함
* Good, because TextInput 컴포넌트(~20줄)만 있으면 인라인 편집이 구현 가능해 의존성이 거의 들지 않음
* Good, because DetailPanel은 편집 모드 전환만 담당하고, 저장 트리거는 store의 단일 save 메서드로 일원화됨
* Bad, because 인라인 편집 중 외부 편집기를 열면 두 편집 맥락이 충돌할 수 있어 DetailPanel에서 Ctrl+E 처리 시 편집 모드를 먼저 종료해야 함
* Bad, because 파일 감시가 없으므로 외부 편집 후 'r' 키 수동 리프레시가 필요하다는 점을 사용자가 인지해야 함

### Confirmation

인라인 편집 모드 전환은 `src/tui/views/ExplorerView.tsx`에서 'e' 키를 감지해 DetailPanel의 `isEditing` 상태를 토글하고, 실제 편집 UI는 `src/tui/components/DetailPanel.tsx` 내에서 TextInput 컴포넌트로 제목/설명을 렌더링한다. Ctrl+E 처리와 외부 편집기 실행 로그도 DetailPanel에서 관리된다.

## Pros and Cons of the Options

### 인라인 편집 + 외부 편집기

* Good, because 편집 깊이(상태/필드/전문)에 따라 적절한 도구를 선택할 수 있음
* Good, because TextInput 하나로 구현이 완료되어 유지보수 부담이 낮음
* Good, because 인라인 편집은 TUI 맥락을 유지한 채 빠른 수정이 가능함
* Bad, because 인라인 편집이 브라우저 환경만큼 성숙하지 않아 한글 입력 등에서 Ink 제약이 있을 수 있음

### 모달 편집

* Good, because DetailPanel과 편집 영역이 분리되어 UI 충돌이 없음
* Bad, because 작은 수정에도 모달 진입/종료라는 추가 오버헤드가 발생함
* Bad, because 모달 컴포넌트를 추가로 구현해야 함

### 전체화면 편집 뷰

* Good, because 넓은 편집 공간을 제공함
* Bad, because 뷰 전환 로직(view stack)이 복잡해짐
* Bad, because Ink의 가상 DOM 특성상 전체화면 텍스트 편집기의 부드러운 렌더링을 보장하기 어려움
* Bad, because 인라인 수정에도 항상 전체화면 편집기로 진입해야 함

### 외부 편집기 전용

* Good, because 구현이 가장 단순함 ('e' 키 매핑 불필요, TextInput 불필요)
* Bad, because 모든 수정에 터미널을 벗어나는 경험이 필요함
* Bad, because 제목만 수정해도 $EDITOR가 실행되어 워크플로가 느려짐
* Bad, because 외부 편집기 학습 곡선이 편집의 기본 진입 장벽이 됨

## More Information

이 ADR은 docs/requirements.md의 "편집 방식" 섹션에 명시된 세 가지 편집 모드(상태 전환, 인라인 편집, 외부 편집기)의 설계 근거가 된다.
추후 Ink의 TextInput이 개선되거나 대체 입력 라이브러리가 도입되면 인라인 편집의 사용자 경험이 개선될 수 있다.
