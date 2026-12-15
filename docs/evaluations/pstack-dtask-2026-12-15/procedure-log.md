# 절차 로그 — pstack 오케스트레이션 실행 (dtask, 2026-12-15)

코디네이터가 소유한 연대순 로그다. 모든 항목은 행위자, 사용한 pstack 스킬/모드("none"인 경우도 포함), 증거(issue/PR/commit/산출물)를 밝힌다. 워커는 이 파일을 편집하지 않는다. 코디네이터가 보고가 올 때마다 덧붙인다.

## Phase 0 — 이번 실행 전 (기준선)

| # | 시점 | 행위자 / 사용한 pstack | 행동 | 증거 |
|---|------|--------------------|--------|----------|
| 0.1 | 2026-12-15 | 코디네이터 + 사용자 / `poteto-help` | 런타임(OpenCode 2 네이티브 플러그인)을 확인했고 "지금 설정"을 선택했다 | 세션 트랜스크립트 |
| 0.2 | 2026-12-15 | 코디네이터 / `setup-pstack` | 모델 시트를 작성했다(단일 역할 → deepseek, 패널 → deepseek+muse ×2, hook 켜짐). opencode.jsonc에 `instructions`를 연결했다 | `~/.config/opencode/pstack-models.md`; node 파싱 검사 정상 |
| 0.3 | 2026-12-15 | 코디네이터 / `create-verification-skill` + `create-formal-verification-skill` | `.agents/skills/verify`(기능 지도 4개, doctor.sh)와 `.agents/skills/task-link-integrity`(실제 코드에 대한 범위 제한 검사기)를 생성했다. 양쪽 모두 처음부터 끝까지 검증했다(임의로 깨뜨린 것을 탐지하고 되돌림) | 커밋 `6416e7c` |
| 0.4 | 2026-12-15 | Orca 워커 `opencode2` / **poteto-mode를 사용하지 않음** (기준선) | 코디네이터 명세에 따라 워크트리에서 링크 무결성 발견 3건을 수정했다. 모든 게이트가 첫 보고에서 통과했다 | `jdskdi2/fix-link-integrity`의 커밋 `ccee188`, `1394df1` |
| 0.5 | 2026-12-15 | Orca 검토 워커 4명 / none (읽기 전용) | 다각도 검토(코드, 제품, 워크플로, 범위)를 했고 코디네이터가 중복을 제거해 12개 항목으로 정리했다 | 세션 트랜스크립트; 최종 보고의 종합 |

기준선 메모(0.4): 수정 워커는 완전히 상세한 코디네이터 명세를 받았고 poteto-mode 라우팅 없이 완료했다. `metrics.md`의 지표는 적용 가능한 경우 이후 poteto-mode 적용 배치를 이 기준선과 비교한다.

## Phase 1 — 오케스트레이션 설정 (이번 실행)

| # | 시점 | 행위자 / 사용한 pstack | 행동 | 증거 |
|---|------|--------------------|--------|----------|
| 1.1 | 2026-12-15 | 코디네이터 / `poteto-help` 안내 + Orca orchestration 스킬 | 계획: GitHub 이슈 12개 → 격리된 Orca 워크트리의 PR 연결 배치 → 로컬 게이트(typecheck/test/checker/verify) → 로그 + 지표 → 최종 보고. 오탐/오너 결정 항목은 조용히 수정하지 않고 서면 사유와 함께 보류한다 | 이 파일; `metrics.md` |
| 1.2 | 2026-12-15 | 코디네이터 / none (gh) | 어떤 배치도 시작하기 전에 평가 로그와 지표 정의를 만들었다(사전 등록했으므로 소급 조정하지 않음) | `metrics.md` |
| 1.3 | 2026-12-15 | 코디네이터 / none (gh) | 12개 검토 항목에 대해 GitHub 이슈 #1–#12를 등록했다 | `issues.md` |
| 1.4 | 2026-12-15 | 코디네이터 / 기존 워커 산출물 (Phase 0.4) | `jdskdi2/fix-link-integrity`에 대한 PR #13을 만들고 병합했다(review-05 병합 부분). master → `3da289b`. 워커 보고의 로컬 격리 게이트 결과를 수용했다. 병합 시점에 원격 check 롤업은 비어 있었다 | PR #13 |

## Phase 2..5 — 배치

| 배치 | 워커 / 디스패치 | 이슈 | pstack 사용 증거 | 게이트 (워커 보고) | PR / 커밋 | 코디네이터 후속 조치 |
|-------|------------------|--------|-----------------------|------------------------|--------------|------------------------|
| B-cli-delete | orca `fix-cli-delete`, `ctx_f6b2bcdf6d52` (+ 후속 `ctx_cce7da215390`) | #6, #5 (tombstone 나머지), refs #9 | 받은 부록: poteto **Feature** 플레이북, 결함에 대한 failing-test-first; 원칙 laziness-protocol, boundary-discipline, make-operations-idempotent, test-behavior-not-implementation, sequence-verifiable-units, prove-it-works(각각 결정과 연결됨); 스킬 poteto-mode, karpathy-guidelines, deslop, verify, task-link-integrity, 원칙 리프 스킬, unslop, technical-writing | typecheck 0; test 157/157, 경고 0; coverage 79.51%; checker 시나리오 6/6 + random PASS; 원격 CI test 통과 28s | PR #14 병합 → master `aad55f7`; 커밋 `d27a186`, `6682c40`, `e9b9c11` | 첫 보고에서 poteto 증거를 누락했다 → 후속 루프 1회(이 배치의 M4=1). 부록으로 증거를 완성했다 |
| B-data-core | orca `fix-data-core`, `ctx_9b8838c5daa4` | #1, #8, refs #9 | bug-fix 플레이북 + architect/foundational-thinking; 원칙 boundary-discipline, type-system-discipline, fix-root-causes, laziness-protocol, sequence-verifiable-units(PR #15의 결정마다 연결됨); 스킬 verify, task-link-integrity, karpathy | typecheck 0; test 159개 통과(브랜치); coverage 85.7%; checker 6/6 + random PASS; 원격 CI 통과 31s | PR #15 병합 → master `ada459f`; 커밋 `541d576` | **코디네이터가 발견한 통합 flake:** 병합된 master 전체 스위트가 실행 2/3에서 Store boundaries 테스트 3개를 실패시켰다(afterEach의 rmSync, 고정된 공유 `__tests__/testprojects` 경로). 단독으로는 통과했고 전체 실행 1/3에서는 통과했다. 같은 워커에게 후속 디스패치를 보냈다. 테스트마다 고유 mkdtemp + 전체 통과 3회 연속 증명(M4 +1, M8: 결합 부하로 드러난 test-infra flake이며 #9 아래로 분류하고 제품 회귀는 아님) |
| B-flake-fix | orca `fix-data-core` 후속 `ctx_3cbfbc759cd4` | refs #9 | 후속 디스패치(새 poteto 증거는 요청하지 않음) | 워커: 전체 `npm test` 3회 연속 통과(167개), typecheck 0, checker 6/6. 코디네이터: CI 통과 31s + 병합 후 로컬 전체 통과 | PR #16 병합 → master `0a6e235`; 커밋 `6e55fcf` (store.test.ts만) | 0 (후속 조치 자체에서 수정 완료) |
| B-tui-ops | orca `fix-tui-ops`, `ctx_3e68a2738522` → `ctx_54e4bf87c8ce` → **muse 교체** `ctx_4881c8bf9276` (`opencode` + `opencode/muse-ember-1.1-free`) | #3, #4, refs #12 | 워커 보고: tests-first 커밋 `0f4c210` 다음 `13ca953`; poteto 원칙 상세는 PR #18에 있다(채점에서 코디네이터가 인용할 것) | typecheck 0; 브랜치에서 test 180개 통과(병합 후 코디네이터 로컬: 189개 통과); checker 6/6; CI 통과 34s; 커밋한 e2e 증거 `20261216-001243-tui-ops` | PR #18 병합 → master `1b6b2b8` | 교체 2회(공급자 quota). 최종 배치로 미룬 보류: `fuzzyScore`, `formatDue`, `FileSubtaskRef`, `createProjectFromDir`, CLI 심볼. 새 관찰 사항: master에 기존부터 있던 문제라고 주장된 빈 Explorer 프로젝트 상세 창(워커가 stash로 검증함) — 최종 보고로 이월했다 |
| B-docs | orca `fix-docs-workflow`, `ctx_9413cb0d7bde` (`opencode` + muse 모델; new-child + `--model`이 거부되므로 워크트리를 미리 만들었다) | #7, #10, refs #11 | 디스패치 지침대로 서브에이전트 없이 poteto를 수동으로 라우팅했다; 원칙 laziness-protocol, sequence-verifiable-units, prove-it-works, encode-lessons-in-structure(check 게이트를 스크립트로); 스킬 karpathy-guidelines, technical-writing, unslop, verify, task-link-integrity | `npm run check` 처음부터 끝까지 통과(typecheck 정상, 브랜치에서 테스트 189개, coverage 82.82%, docs build 정상 3.45s); checker 6/6; doctor OK; CI 통과 34s | PR #20 **열린 상태, 병합 보류**. 열거한 requirements.md 편집 + ADR 0009에 대한 오너 비준 대기 중(AGENTS의 적용 전 승인 규칙); 커밋 `c50dc39` | 0. 보류: #11 GitHubStats/필드 삭제 보류(execFile 인젝션 수정만 반영됨), ADR 0009 상태 Proposed; FR-23 설명 편집 + FR-05 날짜 변경은 명세에 부분 상태로 남음(숨기려고 편집하지 않음) |
| B-cleanup | orca `fix-cleanup`, `ctx_2251919153d4` (`opencode` + muse 모델; 워크트리를 미리 만들었다) | #12 나머지 | Refactoring 플레이북; Subtract-Before-You-Add, Laziness, Migrate-Callers-Then-Delete, Prove-It-Works; 스킬 poteto-mode, karpathy-guidelines, task-link-integrity | typecheck 0; test 178/178 (죽은 코드 테스트 케이스 11개 삭제, PR에 열거함); coverage 83.03%; checker 6/6 + random PASS; CLI 출력이 변경 전후 바이트 단위로 동일; CI 통과 32s; 병합 후 코디네이터 로컬에서 178개 통과 | PR #19 병합 → master `aee695e`; 커밋 `9bfcdc0` | 0. 보류(FP 규율): `addFileSubtask`(FR-14/checker), `addRisk`/`removeRisk`(FR-07), `updateTaskDescription`(FR-23), `getData`/`resetStore`(checker/tests)를 PR에 사유와 함께 유지했다 |
| Policy (applied) | 코디네이터 | verify artifacts | 오너 결정 2026-12-16: verify 실행 산출물은 커밋하지 마라(테스트는 재현 가능하고 트랜스크립트에는 무작위 ID/타임스탬프가 들어 있다). 모든 배치 이후 커밋 `f91de67`에서 적용했다. `.gitignore` 항목 추가, `git rm --cached`로 추적 중이던 산출물 추적 해제(로컬 파일은 유지), verify 스킬 문구를 로컬 전용 증거 + PR 본문 인용으로 수정, package-lock bin 동기화(1줄) | 해당 없음 (정책 커밋; 이후 전체 `npm run check` 재실행) | `f91de67`을 master에 푸시했다 | 0 |
| B-entry | orca `fix-entry`, `ctx_be99cdb44cd9` → `ctx_359c4d4ae081` → **muse 연속 작업** `ctx_3bb379c6d44a` (`opencode` + `opencode/muse-ember-1.1-free`) | #2 | Feature 플레이북; 원칙 laziness(npm-link 프로브 이후 `private:true` 유지), boundary-discipline(storage 경계의 단일 resolver), prove-it-works(다른 cwd에서 실제 링크된 바이너리 사용; TTY 공백을 정직하게 명시), sequence-verifiable-units; 전임 워커의 crud/cli/package/tests는 유지했고 bin 강화 + 링크 프로브 + 증거는 다시 했다 | typecheck 0; test 176/176; coverage 종료 코드 0; checker 6/6; doctor OK; CI 통과 25s; 병합 후 코디네이터 로컬에서 176개 통과 | PR #17 병합 → master `db8714e`; 커밋 `90221ce` | 교체 2회(공급자 quota). 보류: `private:true` 제거는 불필요하다고 판단했다(npm link가 동작한다). FP 조항에 따라 프로브 증거와 함께 보류했다. 실제 TTY 실행 증명은 얻지 못했다(winpty 파이프 stdin 거부, 트랜스크립트에 문서화됨). 릴리스 전 수동 TTY 스모크를 권장한다. §4.2/NFR-02 문구 충돌은 #7 배치용으로 PR 본문에 표시했다 |

메모 B-cli-delete: 명세는 워커에게 `metrics.md`가 코디네이터 브리프에 있다고 전했다. 워커는 워크트리에 없다는 것을 올바르게 보고했다. 평가 파일은 설계상 코디네이터 체크아웃에 추적되지 않은 채 있으며 코디네이터가 로그를 소유한다. 보류/오탐 주장은 없었다.

## 최종 처분 (2026-12-16)

모든 PR 병합 후 master: `dab9a3e` (PR #20) + 정책 커밋 `f91de67` + 평가 기록 커밋 `c1a1e9b`. 부록 2026-12-16: 오너가 #11의 선택지 A를 비준했다. ADR 0009 accepted, requirements §1.3 추가, 이슈 #11 결정 완료로 닫힘(커밋 `6e0d374`, 뒤이어 이 부록 커밋).

| 항목 | 처분 | 증거 |
|------|-------------|----------|
| #1 왕복 보존 | 수정됨 | PR #15 (`541d576`, 병합 `ada459f`): 알 수 없는 frontmatter/sections 보존, 섹션 범위 파싱, CRLF/CR 정규화. PR 본문에 CLI 왕복 증명 |
| #2 진입점 / 데이터 디렉터리 | 수정됨, 하위 보류 1개 | PR #17 (`90221ce`, 병합 `db8714e`): 다른 cwd에서 연결한 `dtask`, TTY 기본 동작, XDG 폴백. 보류: `private:true` 유지(npm-link 프로브 통과). 실제 TTY 증명은 얻지 못함(winpty). 수동 스모크 권장 |
| #3 TUI 생성 흐름 | 수정됨 | PR #18 (`13ca953`, 병합 `1b6b2b8`): N/n 프롬프트, 빈 상태 안내 |
| #4 TUI 조작 안전성 | 수정됨 | PR #18: 선택한 태스크의 Space(store cycle), App을 거친 Enter 대상, 편집 모드 입력 가드, 검색 경계 차단 해제, HelpModal 글리프/`?` 토글, This Week dueDate, 흐리게 표시한 깨진 wikilink, 연결한 로드 오류 |
| #5 삭제 무결성 + tombstone | 수정됨 | PR #13 (`ccee188` 링크 정리) + PR #14 (`d27a186` unlink) |
| #6 CLI 표면 + 종료 코드 | 수정됨 | PR #14 (`6682c40`): milestone/subtask 그룹, project show risks, stderr+0이 아닌 종료 코드; 새 `cli.test.ts` |
| #7 문서 SSOT 정렬 | 수정됨 (오너 비준) | PR #20 (`c50dc39`, 병합 `dab9a3e`): 열거한 requirements 편집에 대한 오너 승인 후. ADR 정정 메모 + ADR 0010 |
| #8 스토어 단일 emit | 수정됨 | PR #15 (`541d576`): 한 번의 commit으로 persist/emit, 구독자 스냅샷 테스트. 남은 순차 쓰기의 비원자성은 PR에 문서화됨 |
| #9 테스트 신뢰 | 수정됨 | PR #15 (parser/loader 테스트), PR #14 (tombstone 기대값 + CLI 테스트), PR #16 (`6e55fcf` store.test 격리), PR #20 (`npm run check`에 coverage 게이트 포함). 코디네이터가 요약 댓글과 함께 수동으로 닫음 |
| #10 check 게이트 + 경량 경로 | 수정됨 | PR #20: `npm run check` 스크립트 + AGENTS 경량 경로(MUST 규칙은 변경 없음) |
| #11 범위 / v1 코어 | **비준됨 (선택지 A)** | 2026-12-16 오너 승인: ADR 0009 `proposed` → `accepted`, requirements §1.3이 v1 코어와 v2 연기 항목을 선언함(커밋 `6e0d374`). 이슈는 결정 완료로 닫힘. GitHubStats/`github`/`localDir` 삭제는 실행하지 않았다. 유지/게이트/삭제는 별도의 v2 결정으로 남는다. execFile 인젝션 수정만 먼저 반영됐다(PR #20) |
| #12 중복 제거 / 죽은 코드 | 수정됨, 스윕 보류 있음 | PR #18 부분 적용(symbols.ts) + PR #19 (`9bfcdc0`): 호출자 없는 API 7개를 grep 증거와 함께 제거했고 CLI 심볼 중복을 제거했다. 사유와 함께 보류: `addFileSubtask`(FR-14/checker), `addRisk`/`removeRisk`(FR-07), `updateTaskDescription`(FR-23), `getData`/`resetStore`(checker/tests) |

남은 관찰 사항(12개 항목에 포함되지 않았고 수정되지 않음):
- TUI 워커가 master에 기존부터 있던 문제라고 보고한 빈 Explorer 프로젝트 상세 창(stash로 브랜치에서 검증함). 추구한다면 별도 이슈가 필요하다.
- 릴리스 전에 인자 없는 `dtask`를 실제 TTY에서 수동으로 스모크 테스트할 것을 권장한다(winpty 파이프 stdin 거부 사례가 PR #17 트랜스크립트에 문서화됨).
- 코디네이터 체크아웃에는 기존부터 미커밋 상태인 `src/tui/components/ProjectDetail.tsx` 패딩 실험이 여전히 있다. 이번 실행에서는 건드리지 않았다. 오너가 커밋하거나 버려야 한다.
- FR-23 설명 편집과 FR-05 마일스톤 날짜 변경은 명세와 코드에서 부분 상태로 남는다(PR #20 매트릭스에 표시되며 의도적으로 덮지 않았다).

점수: `metrics.md` 최종 표를 참조하라. 요약: M1 4/5, M2 5/5, M3 4/5, M8 4/5, P2 5/5, P3 5/5, P4 2/5(공급자 quota/도구 마찰이지 안내 품질이 아님). M7은 약한 증거를 넘어서는 채점은 하지 않았다(배치별 타이밍 계측이 없음).
