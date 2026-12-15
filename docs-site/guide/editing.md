# 편집과 저장

## 작업 편집

Explorer에서 작업 선택 후 `e`로 인라인 편집 모드, 제목 수정. 설명은 TUI에서 아직 직접 수정하지 않습니다. `Ctrl+E`는 `$EDITOR`로 해당 파일을 여는 외부 편집기 (긴 내용, Markdown 구조 수정에 유용).

## 생성과 삭제

- `N`: 새 프로젝트 (Dashboard/Explorer).
- `n`: 현재 프로젝트에 새 작업 (Explorer).
- `d`: 선택 작업/프로젝트 삭제. 프로젝트 삭제는 그 작업도 함께 삭제. 부모 작업 삭제 시 하위 작업은 남고 `parent` 참조만 제거.

## 상태 순환

`Space`가 `todo → in-progress → done → todo`. CLI는 `task status <id> <status>`로 직접 지정.

## 자동 저장

저장 명령 없음. 모든 변경이 즉시 데이터 디렉터리 아래 Markdown으로 되돌려 씁니다. 데이터 디렉터리는 `DTASK_PROJECTS_DIR` 환경변수가 있으면 그 경로, 없으면 이미 존재하는 `./projects`, 그 외에 `$XDG_CONFIG_HOME/dtask/projects`(없으면 `~/.config/dtask/projects`)입니다. 디스크 쓰기 실패 시 콘솔 에러, 메모리 데이터는 유지.

## 수동 새로고침

TUI는 파일 변경을 감시하지 않습니다. Obsidian/외부 편집기로 고친 뒤 TUI에서 `r`. 파싱 실패 파일/필드는 건너뛰고, `ERROR: ...`가 Footer에 ~5초 표시.

데이터 형식은 [Markdown 데이터 형식](../reference/file-format.md).
