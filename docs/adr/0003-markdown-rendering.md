---
status: accepted
date: 2026-07-09
decision-makers: [Doo]
---

# Markdown 렌더링 — 정규식 기반 직접 구현

> Correction note (2026-12-16): `src/tui/components/MarkdownRenderer.tsx` does not exist in `src`. `src/tui/components/DetailPanel.tsx` renders description and subtasks as plain Ink `Text`, and `src/storage/parser.ts` parses frontmatter and body sections with direct regex code. There is no body renderer component. The no-renderer-library direction below still matches the parser, but the rendering claim does not.

## Context and Problem Statement

dtask는 Obsidian 호환 markdown 파일을 데이터 저장소로 사용하며, TUI Detail 패널에서 task.md 파일의 본문을 렌더링해야 한다. 지원해야 할 마크다운 문법은 headings(`#`), checklists(`- [ ]`), bold(`**bold**`), code blocks(`` ``` ``), wikilinks(`[[wikilink]]`)로 제한적이다. 그러나 일반적인 마크다운 렌더러는 HTML 출력을 전제로 설계되어 Ink(TUI) 환경과 맞지 않고, wikilink처럼 표준 마크다운이 아닌 문법은 커스텀 처리가 필요하다.

## Decision Drivers

* 외부 라이브러리 의존성 최소화 — 프로젝트 핵심 제약 조건
* 지원해야 할 마크다운 문법이 소수(5가지)로 제한적이어서 풀파서 도입이 과도함
* TUI 환경(Ink 컴포넌트)에 맞는 출력 형식 필요 — HTML이 아닌 React 요소 트리
* `[[wikilink]]`는 표준 마크다운이 아니므로 커스텀 파싱이 불가피
* 코드 블록 내부에서 `- [ ]` 같은 패턴이 falsely detected되지 않도록 line counter 관리 필요

## Considered Options

* **정규식 기반 직접 파싱 (CHOSEN)** — 각 문법 요소별 정규식으로 파싱, Ink 컴포넌트로 직접 렌더링
* **react-markdown** — React 환경에서 널리 사용되는 마크다운 렌더러
* **unified/remark ecosystem** — AST 기반 마크다운 처리 파이프라인

## Decision Outcome

Chosen option: "정규식 기반 직접 파싱", because 필요한 문법 종류가 적고, TUI 환경에 특화된 Ink 컴포넌트 렌더링이 필요하며, 외부 의존성 추가를 피해야 하기 때문.

### Consequences

* Good, because 새로운 외부 의존성이 없어 번들 크기와 설치 시간, 보안 취약점 범위가 증가하지 않음
* Good, because 지원하는 문법을 정확히 제어할 수 있어 Obsidian wikilink 같은 비표준 문법을 자연스럽게 처리 가능
* Good, because 출력이 곧바로 Ink `<Text>` / `<Box>` 컴포넌트 트리이므로 HTML-to-TUI 변환 계층이 불필요
* Bad, because 정규식 기반 파서는 중첩 구조(예: bold 안의 코드)를 처리하기 어려워 파서 설계에 주의가 필요
* Bad, because 새로운 문법 지원이 필요해지면 직접 파서를 확장해야 함 (기존 라이브러리 사용 시보다 비용이 큼)

### Confirmation

Markdown 파싱 및 렌더링은 `src/tui/components/MarkdownRenderer.tsx`에서 담당한다. 각 문법 요소(heading, list, bold, code block, wikilink)는 독립된 정규식으로 처리되며, 코드 블록은 line counter를 통해 내부 컨텐츠가 다른 문법(특히 checklist)으로 오인식되지 않도록 보호한다.

## Pros and Cons of the Options

### 정규식 기반 직접 파싱

* Good, because 외부 의존성이 전혀 없음
* Good, because 필요한 문법만 정확히 지원하므로 불필요한 기능이 없음
* Good, because Ink 컴포넌트를 직접 반환하므로 렌더링 파이프라인이 단순함
* Bad, because 정규식만으로는 중첩된 마크다운 구조(예: 코드 블록 내 bold)를 파싱하기 어려움
* Bad, because CommonMark 스펙 준수 여부를 보장할 수 없음
* Bad, because 잘못된 정규식이나 예외 케이스로 인한 버그 가능성이 라이브러리 사용보다 높음

### react-markdown

* Good, because CommonMark 규격을 준수하는 안정적인 파싱 제공
* Good, because React 컴포넌트로 커스텀 렌더러를 주입할 수 있음
* Bad, because HTML DOM 기반 출력을 전제로 하여 Ink `<Text>` 변환이 필요
* Bad, because `[[wikilink]]`를 처리하려면 플러그인을 직접 작성하거나 rehype-remark 파이프라인을 구성해야 함
* Bad, because 의존성 트리가 커서 번들에 영향을 줌 (react-markdown + remark + rehype 계열 다수)

### unified/remark ecosystem

* Good, because AST 기반으로 마크다운을 완전히 제어할 수 있음
* Good, because 플러그인 생태계가 방대하여 wikilink 같은 커스텀 문법도 플러그인으로 추가 가능
* Bad, because 사용하지도 않을 많은 기능을 가져오게 됨
* Bad, because 설정과 플러그인 구성이 복잡하고 학습 비용이 큼
* Bad, because 최종 출력을 Ink 컴포넌트로 변환하는 별도 계층(compiler)을 직접 작성해야 함

## More Information

이 결정은 `docs/requirements.md`의 "의존성 최소화" 원칙과 일치한다. wikilink의 구체적인 파싱 규칙(Obsidian `[[wikilink]]` 문법)은 `src/tui/components/MarkdownRenderer.tsx` 상단에 주석으로 문서화한다. 향후 지원 문법이 크게 늘어날 경우 이 결정을 재고할 수 있다.
