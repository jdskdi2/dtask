# dtask

터미널에서 쓰는 Obsidian 호환 Markdown 태스크 매니저입니다. 데이터는 markdown 파일로 저장하고, TUI와 CLI 두 가지로 조작합니다.

## 빠른 시작

```bash
npm install
npm run dev                                # TUI 실행
npm run cli -- project list                # 또는 npx tsx src/cli/index.ts project list
npm run cli -- project create "Web" -d "사이트 개편"
npm run check                              # typecheck + test:coverage + docs:build
```

설치된 `dtask` 명령도 같은 CLI를 실행합니다.

## 데이터 위치

데이터 디렉터리는 다음 순서로 결정됩니다.

1. `DTASK_PROJECTS_DIR` 환경변수가 있으면 그 경로
2. 이미 존재하는 `./projects`
3. `$XDG_CONFIG_HOME/dtask/projects`, 없으면 `~/.config/dtask/projects`

## 문서

- 요구사항: [docs/requirements.md](docs/requirements.md)
- 디자인: [DESIGN.md](DESIGN.md)
- 아키텍처 결정 기록: [docs/adr/index.md](docs/adr/index.md)
- 가이드와 레퍼런스: [docs-site](docs-site/index.md)
