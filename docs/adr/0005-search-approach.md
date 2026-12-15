---
status: accepted
date: 2026-07-09
decision-makers: [Doo]
---

# 검색 방식 — 인메모리 퍼지 매칭 직접 구현

> Correction note (2026-12-16): `src/tui/hooks/useSearch.ts` does not exist, and there is no `hooks/` directory under `src/tui`. `fuzzyMatch` and `fuzzyScore` live in `src/tui/utils/fuzzyMatch.ts`. `src/tui/App.tsx` owns search state and calls `collectSearchMatches` in `src/tui/components/SearchOverlay.tsx`, which filters tasks and projects with `fuzzyMatch`. `StatusBar` only renders the footer. React is `^19.2.0` in package.json, not 18. The in-memory matching decision below is unchanged.

## Context and Problem Statement

dtask는 Ink v7 + React 18 + TypeScript strict mode 기반의 터미널 태스크 매니저다. Obsidian 호환 markdown 파일을 데이터 저장소로 사용하며, 모든 프로젝트와 태스크 데이터를 메모리에 보유한다. TUI에서 `/` 키를 누르면 검색 모드로 진입하는데, 사용자가 입력하는 모든 키스트로크에 실시간으로 일치 항목을 필터링해야 한다. 검색 대상은 태스크 제목·설명·태그, 프로젝트 제목·설명이다. 외부 바이너리나 검색 라이브러리에 의존하지 않으면서 즉각적인 피드백을 제공할 수 있는 검색 방식이 필요하다.

## Decision Drivers

* **Zero external dependencies** — 검색을 위해 새로운 npm 패키지를 추가하지 않음
* **Portability** — OS별 별도 설치가 필요한 외부 바이너리(fzf, ripgrep 등) 배제
* **Data locality** — 모든 데이터가 이미 메모리에 있으므로 별도 인덱싱이나 검색 엔진 불필요
* **Small data scale** — 최대 수백 개 항목으로 단순 문자열 매칭으로도 충분
* **Real-time responsiveness** — 매 키 입력마다 즉시 갱신되어야 함

## Considered Options

* **직접 구현 in-memory fuzzy matching (선택안)**
* **fuse.js** — 널리 쓰이는 JavaScript 퍼지 검색 라이브러리
* **ripgrep (rg) / fzf** — 외부 바이너리 기반 검색
* **minisearch** — 경량 full-text 검색 라이브러리

## Decision Outcome

Chosen option: "직접 구현 in-memory fuzzy matching", because 외부 의존성 없이 구현 가능하고, 데이터가 이미 메모리에 있으며, 검색 범위가 수백 건으로 작아 단순 문자열 매칭으로도 실시간 응답이 보장된다.

### Consequences

* Good, because npm 의존성이 늘어나지 않아 설치·빌드 시간과 취약점 범위를 최소화한다
* Good, because 외부 바이너리 의존성이 없어 Windows/macOS/Linux에서 동일하게 동작한다
* Good, because 맞춤형 매칭 로직(대소문자 무시, 부분 일치, 태그 우선 정렬 등)을 자유롭게 제어할 수 있다
* Bad, because fuse.js 등 검증된 라이브러리 대비 정확도(예: typo tolerance, scoring)에서 부족할 수 있다
* Bad, because 검색어와 완전히 다른 철자의 단어는 찾을 수 없다 (fuzzy distance 계산 없음)

### Confirmation

검색 구현체는 `src/tui/hooks/useSearch.ts`에 위치한다. 이 훅은 입력된 검색어에 대해 메모리 내 모든 태스크와 프로젝트를 순회하며 대소문자 구분 없는 부분 문자열 매칭을 수행한다. TUI의 StatusBar 컴포넌트가 이 훅을 호출하여 실시간 검색 결과를 TreeView에 반영한다.

## Pros and Cons of the Options

### 직접 구현 in-memory fuzzy matching

30~50줄의 커스텀 구현. 입력 문자열을 소문자로 변환 후 대상 필드(task.title, task.description, task.tags, project.title, project.description)에서 부분 일치를 검사한다.

* Good, because 외부 의존성 제로 — npm install 한 번으로 모든 기능 사용 가능
* Good, because 비즈니스 로직과 완전히 결합되어 있어 태그 우선 정렬 등 도메인 특화 로직 추가 용이
* Good, because 라이브러리 업데이트에 영향받지 않음
* Neutral, because 수백 건 이하 데이터에서는 모든 라이브러리 옵션과 성능 차이가 미미함
* Bad, because 고급 fuzzy 기능(오타 보정, 음성 인덱싱, 가중치 기반 랭킹)이 없음
* Bad, because 대규모 데이터셋으로 확장시 직접 최적화 필요

### fuse.js

인기 있는 JavaScript 퍼지 검색 라이브러리. 기본적인 typo tolerance, scoring 제공.

* Good, because 설정만으로 기본적인 fuzzy 매칭 사용 가능
* Good, because threshold 조절로 매칭 엄격도 제어 가능
* Neutral, because ~15KB 용량으로 번들에 부담은 크지 않음
* Bad, because 불필요한 의존성 — 현재 요구사항 대비 과함
* Bad, because 라이브러리 업데이트에 따른 인터페이스 변경 리스크

### ripgrep (rg) / fzf

외부 바이너리를 호출하여 검색. 각각 Rust로 작성된 고속 검색 도구.

* Good, because 매우 빠름 — 수백만 건 데이터도 밀리초 단위 검색
* Good, because fzf는 인터랙티브 UI 기본 제공
* Bad, because 사용자 시스템에 별도 설치 필요 — dtask 설치 절차 복잡화
* Bad, because Node.js 프로세스에서 하위 프로세스 호출 오버헤드
* Bad, because Windows에서 기본 제공되지 않아 추가 대책 필요
* Bad, because 타임아웃, 에러 처리, 크로스 플랫폼 호환성 등 방어 로직 필요

### minisearch

경량(번들 기준 ~6KB) full-text 검색 라이브러리. 토큰화와 불리언 쿼리 지원.

* Good, because 크기가 작고 트리셰이킹에友好
* Good, because 여러 필드에 대한 복합 검색 기본 지원
* Neutral, because fuzzy 검색보다는 token 기반 exact/full-text 검색에 특화
* Bad, because fuse.js와 마찬가지로 현재 요구사항에 비해 과도한 추상화
* Bad, because 인덱스 구축을 위한 전처리 단계 필요 (비용은 적지만 코드 복잡도 증가)

## More Information

검색은 `/` 키 입력 시 StatusBar에 `search> ` 프롬프트를 표시하고, 사용자 입력이 발생할 때마다 `useSearch` 훅이 store의 전체 항목을 필터링하여 TreeView에 전달한다. `Esc` 키는 검색을 취소하고 원래 트리를 복원하며, `Enter` 키는 첫 번째 결과에 포커스를 이동시킨다. 별도의 검색 인덱스는 유지하지 않으며 매 입력 시 전체 순회를 수행한다. 데이터 규모가 수백 건을 초과할 경우 성능 재평가 시점이 될 수 있다.
