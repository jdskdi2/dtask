# 시작하기

dtask는 터미널에서 동작하는 태스크 매니저입니다. 데이터는 Markdown 파일에 저장되므로 Obsidian이나 일반 텍스트 편집기로 바로 열 수 있습니다. 데이터 디렉터리는 `DTASK_PROJECTS_DIR` 환경변수가 있으면 그 경로, 없으면 이미 존재하는 `./projects`, 그 외에 `$XDG_CONFIG_HOME/dtask/projects`(없으면 `~/.config/dtask/projects`)입니다. 사용 방식은 전체 화면 TUI와 명령 한 줄을 실행하는 CLI 두 가지입니다.

## 실행 환경

- Node.js 18 이상
- npm
- 256색을 지원하는 터미널 (TUI는 Ayu Dark 팔레트를 사용하며 상태를 심볼과 색상으로 함께 표시합니다)

## 설치

프로젝트 디렉터리에서 의존성을 설치합니다.

```bash
npm install
```

`tsx`로 TypeScript 소스를 직접 실행하므로 **별도의 빌드는 필요하지 않습니다**.

## TUI 실행

```bash
npm run dev
```

이 스크립트는 `npx tsx src/tui/index.tsx`를 실행하여 alternate screen 모드로 전체 화면을 그립니다. 화면은 Header / Content / Footer 세 영역으로 나뉩니다. 시작하면 기본적으로 Dashboard 화면이며, `Tab` 키로 Explorer로 전환합니다.

처음 실행할 때 결정된 데이터 디렉터리가 없으면 자동으로 생성됩니다. 데이터 파일은 이 디렉터리에 기록됩니다.

## CLI 사용

CLI 진입점은 `src/cli/index.ts`이며 다음과 같이 호출합니다.

```bash
npm run cli -- project list
npx tsx src/cli/index.ts task list
```

`package.json`의 `bin` 필드로 `dtask` 명령이 설치되어 있다면 `dtask project list`처럼 바로 사용할 수도 있습니다. CLI는 `--help`로 도움말을, `--version`으로 버전(현재 0.1.0)을 출력합니다.

가장 간단한 작업 흐름은 다음과 같습니다.

```bash
npm run cli -- project create "Web"
npm run cli -- project list
npm run cli -- task create <projectId> "로그인 페이지 구현" -d "OAuth 로그인"
npm run cli -- task status <taskId> in-progress
npm run cli -- task list <projectId>
```

`<projectId>`와 `<taskId>`는 `project list` / `task list` 출력에서 확인할 수 있고, 파일명과 frontmatter의 `id` 필드에서도 찾을 수 있습니다.

## Obsidian과 함께 사용

데이터 파일은 일반 Markdown입니다. frontmatter에는 ID, 시간, 상태, 관계가 있고 본문은 `#`, `##` 제목과 체크리스트로 구성됩니다. Obsidian에서 수정한 뒤 TUI로 돌아와 `r`을 누르면 디스크에서 다시 읽습니다. 자세한 내용은 [Markdown 데이터 형식](../reference/file-format.md)을 참고하세요.

## 다음 단계

- [TUI 화면](./tui.md): 두 화면의 구성과 조작
- [키보드 단축키](../reference/keyboard.md): 전체 키맵
- [CLI 명령](../reference/cli.md): 모든 명령과 인자
