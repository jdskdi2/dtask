# 상태 심볼

심볼 + 색상으로 표현, 색은 유일 단서 아님. 작업·마일스톤·리스크 공통 3단계: `○`(미완료) → `◐`(진행) → `●`(완료).

## TUI/CLI 표시 심볼

| 단계 | 심볼 | Task | Milestone | Risk |
|------|------|------|-----------|------|
| 미완료 | `○` | `todo` | `future` | `open` |
| 진행 | `◐` | `in-progress` | `active` | `progress` |
| 완료 | `●` | `done` | `done` | `closed` |

CLI `project show`, `task list`, `task show`도 동일. 인라인 하위 `○`/`●`. 트리 `▼` 펼침, `▶` 접힘.

색: 미완료 회색 `statusTodo`, 진행 파랑 `statusInProgress`, 완료 초록 `statusDone`. 선택 줄 반전.

## 디스크에 저장되는 표시

파일에 `○/◐/●` 저장 안 함. 대괄호:

| 대상 | 미완료 | 진행 | 완료 |
|------|--------|--------|------|
| Milestone (`## Milestones`) | `- [ ]` | `- [>]` | `- [x]` |
| Risk (`## Risk`) | `- [ ]` | `- [p]` | `- [x]` |
| 인라인 하위 (`## Subtasks`) | `- [ ]` | — | `- [x]` |

```markdown
## Milestones
- [ ] 2026-07-15: 요구사항 확정
- [>] 2026-07-30: Alpha 출시
- [x] 2026-06-30: 킥오프

## Risk
- [p] Medium: 디자인 인력 부족
```

형식/파싱 규칙은 [Markdown 데이터 형식](./file-format.md).
