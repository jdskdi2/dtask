---
status: accepted
date: 2026-12-03
decision-makers: [Doo]
---

# 문서 사이트 — VitePress + GitHub Pages

## Context and Problem Statement

사용자는 dtask의 모든 기능이 포함된 매뉴얼을 원한다. 단순 텍스트가 아니라 필요하면 스크린샷도 포함해야 하며, github.io 같은 정적 사이트로 관리하기를 원했다. 현재 저장소에는 `docs/requirements.md`, `DESIGN.md`, ADR만 있고 사용자용 매뉴얼 사이트는 없다. 또한 git remote가 없고 `gh` 토큰이 무효한 상태다.

## Decision Drivers

* **프로젝트 스택과의 일관성** — npm/TypeScript 기반 프로젝트
* **이미지 포함** — 실제 TUI 스크린샷을 문서에 삽입해야 함
* **자동 배포** — 릴리즈 시 문서도 함께 갱신
* **최소 설정** — 별도 서버 없이 정적 파일만 생성

## Considered Options

* **VitePress + GitHub Pages (선택안)**
* **Docusaurus** — 기능이 많지만 설정과 번들이 무거움
* **MkDocs Material** — Python 런타임이 별도로 필요함
* **Jekyll** — GitHub Pages 기본이지만 npm 스택과 이질적

## Decision Outcome

Chosen option: "VitePress + GitHub Pages". `docs-site/` 디렉터리에 VitePress 사이트를 만들고, `npm run docs:dev` / `npm run docs:build` 스크립트를 추가한다. 스크린샷은 코디네이터가 실제 TUI를 Orca 터미널에서 실행해 캡처한 PNG를 `docs-site/public/images/`에 둔다. 배포는 GitHub Actions로 `main`/`master` 푸시 시 `docs-site/.vitepress/dist`를 Pages에 올린다. GitHub remote와 인증은 사용자 재로그인 후 연결한다.

### Consequences

* Good, because 기존 npm/TS 도구 체인만 사용한다
* Good, because 마크다운으로 기능별 문서를 관리하고 이미지를 GitHub에 호스팅할 수 있다
* Good, because 코드 변경과 같은 PR/커밋 흐름으로 문서를 갱신한다
* Bad, because GitHub Pages 배포는 remote/인증이 연결된 뒤에만 동작한다
* Bad, because VitePress 의존성으로 node_modules가 다소 커진다

### Confirmation

성공 기준: `npm run docs:build`가 성공하고, 모든 주요 기능(뷰 전환, 검색, 편집, 저장, CLI 명령)이 문서에 있으며, 스크린샷이 실제 TUI 화면과 일치하고, remote 연결 후 Actions 배포가 성공한다.

## More Information

문서 구조: `docs-site/index.md`(소개/시작하기), `guide/`(사용법), `reference/`(명령·키binding·파일 포맷). 기존 `docs/requirements.md`는 AI가 임의로 수정하지 않는다(사용자 승인 필요).

## Pros and Cons of the Options

### VitePress + GitHub Pages

* Good, because Node 기반이라 `npm run docs:*`으로 통합 관리된다
* Good, because Markdown + 이미지 조합이 간단하다
* Neutral, because 검색은 VitePress 기본 로컬 검색을 사용한다
* Bad, because 사이트 전용 디렉터리(`docs-site/`)가 추가된다

### Docusaurus

* Good, because 블로그/버전 관리 등 풍부한 기능
* Bad, because 현재 요구사항 대비 과도한 설정

### MkDocs Material

* Good, because 문서 특화 기능이 뛰어남
* Bad, because Python 환경이 별도로 필요함

### Jekyll

* Good, because GitHub Pages 기본 지원
* Bad, because npm 스택과 이질적이고 로컬 미리보기가 번거로움

## More Information

GitHub 인증이 끝나면 remote 추가 → Pages 소스 설정 → Actions 워크플로 추가 순으로 진행한다.
