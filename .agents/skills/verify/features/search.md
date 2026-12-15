# 검색 오버레이

사용자는 어느 뷰에서든 `/`를 누르고 쿼리를 입력하며, 일치하는 태스크와 프로젝트가 실시간으로 갱신되는 것을 보고, Enter를 눌러 일치한 태스크로 점프한다. 그 후의 변경은 정상적으로 저장된다.

## 하위 기능

- `search-open`은 Dashboard에서 검색 프롬프트를 연다.
- `search-live`는 각 문자를 입력할 때마다 결과를 필터링하며, 태스크와 프로젝트의 일치 개수를 표시한다.
- `search-jump`는 Enter를 누르면 일치한 태스크를 Explorer 상세 패널에 연다.
- `search-then-edit`는 점프한 태스크의 상태를 바꾸고 영속한다.

## 사용자 관점에서의 진입 방법

- Dashboard에서나 Explorer에서 `/`를 누른다.
- 쿼리를 입력하고, 결과에서 이동하려면 `j`/`k`를, 열려면 Enter를, 검색을 벗어나려면 Esc를 사용한다.

## e2e harness로 조작하기

전제조건:

- `dashboard-explorer.md`와 같은 `bootApp(FIXTURES)`를 사용한다. 시작 뷰는 Dashboard다.
- 쿼리 `Review`에 대한 픽스처 일치는 프로젝트 `Alpha Project`의 태스크 `Review dashboard`다.

- **검색 열기.** `await h.press('/')`. 입력 전에 프레임에 `search> _`, `search active`, `No matches`가 포함된다.
- **쿼리 입력.** `Review`의 각 문자를 따로 누른다(`for (const ch of 'Review') await h.press(ch)`). 프레임에 `search> Review_`, `Tasks (1)`, `Projects (0)`, `Alpha Project/Review dashboard`, `1 matches`가 표시된다.
- **점프.** `await h.press('\r')` 후 `await h.waitForFrame(f => f.includes('Explorer') && f.includes('in-progress  created: 2026-01-01'))`를 실행한다. 프레임에 `Project Tree`, 확장된 `▼ Alpha Project`, `Check layout`이 있는 `Review dashboard` 상세가 표시된다.
- **점프 후 편집.** `await h.press(' ')`. `h.readFile('task-e2e-b')`가 `/^status: done$/m` 패턴과 일치하고 여전히 `# Review dashboard`를 포함한다. `task-e2e-a`는 여전히 `status: todo`이다. `await h.press('k', 'j')` 후 프레임에 `● Review dashboard`가 표시된다.
- **증명.** 검색 열기 프레임, 입력한 결과 프레임, 점프한 상세 프레임, 최종 태스크 파일을 `artifacts/<run-id>/search/` 아래에 저장하라(현지 한정, gitignored이다. 핵심 출력은 PR/보고에 인용하고 커밋하지 마라). `npx vitest run __tests__/e2e/verify-search.test.tsx`로 실행하라.

## 주의할 점

- 문자는 하나씩 눌러야 한다. 여러 문자 쓰기는 키로 입력되지만 타이밍 때문에 렌더링된 개수가 나뉠 수 있다.
- 프롬프트는 뒤에 `_` 커서를 렌더링한다(`search> Review_`). 비교 전에 정확한 형태를 단언하거나 커서를 제거하라.
- Esc로 검색 지우기(FR-18)는 UI에 구현됐지만 기존 e2e 테스트가 다루지 않는다. 주장하려면 명시적으로 조작하라(`h.press('\u001B')`). 그렇지 않으면 조작하지 않았다고 보고하라.
- 검색은 제목, 설명, 태그를 메모리에서 일치시킨다. 태그에만 일치하는 쿼리도 태스크 일치로 센다. 프레임에서 검증한 예상 개수를 가진 픽스처 쿼리를 골라라.
