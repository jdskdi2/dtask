---
status: accepted
date: 2026-12-03
decision-makers: [Doo]
---

# 운영 모델 — 이 채팅을 코디네이터로, Orca worker 병렬 실행

## Context and Problem Statement

사용자는 불만/개선 요청을 채팅으로 언제든 던지고, 코디네이터가 분석→계획→문서→구현→테스트→릴리즈까지 알아서 처리하기를 원한다. 개선점 조회 요청이 오면 다른 TUI/할일 관리 앱을 조사해 보고하고, 사용자가 선택한 항목을 기능별로 구현·테스트·릴리즈해야 한다. 대기 중인 봇이 필요한지에 대한 질문도 있었다.

## Decision Drivers

* **사용자 개입 최소화** — 인증 같은 사용자가 해야 할 일 외에는 코디네이터가 처리
* **병렬 처리** — 독립 작업은 동시에 진행
* **기존 규칙 준수** — AGENTS.md의 문서 우선, karpathy-guidelines, ADR 우선 규칙 유지
* **명확한 릴리즈 정의** — git 커밋 + 태그 + GitHub Release (npm publish 아님)

## Considered Options

* **이 채팅 = 코디네이터 + Orca worker (선택안)**
* **항상 켜진 봇을 별도 채팅에 상주시켜 접수** — 인입구가 분리되고 관리 대상이 늘어남
* **단일 에이전트가 직렬 처리** — 병렬 이점 없음

## Decision Outcome

Chosen option: "이 채팅 = 코디네이터 + Orca worker". 사용자의 불만은 이 채팅으로 접수한다. 코디네이터는 분석 후 AGENTS.md 순서(ADR → requirements 승인 요청 → DESIGN.md → 코드)를 지키고, 자기완결적 spec을 작성해 Orca worker를 최대 4개까지 병렬 시작한다(`--environment local --worktree current --agent opencode`). worker 결과를 회수·검증하고, 직접 TUI를 열어 수동 테스트한 뒤 커밋·태그·GitHub Release까지 수행한다.

봇은 만들지 않는다. 단, 사용자가 "내가 말 안 해도 정기적으로 테스트/감시해줘"를 원할 때만 `automation`(cron) 또는 봇을 추가한다. 상시 감시가 아닌 한 이 채팅이 인입구로 충분하다.

GitHub remote가 없고 gh 토큰이 무효하므로, 사용자에게 `gh auth login`을 안내하고 인증 후 코디네이터가 remote 추가·푸시·Pages 배포를 이어서 한다.

### Consequences

* Good, because 사용자는 채팅 하나만 신경 쓰면 된다
* Good, because 독립 작업이 병렬로 진행되어 처리 시간이 shorten된다
* Good, because 기존 문서 우선 규칙이 그대로 유지된다
* Bad, because 코디네이터 세션이 살아 있어야 worker 결과를 회수할 수 있다 (Orca가 깨워줌)
* Bad, because GitHub 인증은 사용자가 직접 해야 한다

### Confirmation

성공 기준: 불만 접수 → 계획 → 구현 → 테스트(자동화 + 수동) → 커밋/태그/Release까지 코디네이터가 이어서 수행하고, 사용자는 인증과 최종 확인만 한다. improvements 요청 시 조사 보고 → 사용자 선택 → 기능별 구현/테스트/릴리즈 루프가 동작한다.

## Pros and Cons of the Options

### 이 채팅 = 코디네이터 + Orca worker

* Good, because 인입구가 하나라 단순하다
* Good, because worker는 독립 워크스페이스에서 충돌 없이 병렬 작업한다
* Neutral, because worker 수는 동시 약 4개로 제한한다
* Bad, because 코디네이터가 결과를 검증해야 한다

### 항상 켜진 봇 상주

* Good, because 채팅이 여러 개로 분리되어도 접수 가능
* Bad, because 봇 관리·상태 추적·게이트 처리가 추가됨
* Bad, because 현재 요구사항(사용자가 이 채팅에 불만을 보냄)과 불필요하게 복잡

### 단일 에이전트 직렬 처리

* Good, because 가장 단순함
* Bad, because 독립 작업을 병렬로 처리하지 못함

## More Information

worker는 `--agent opencode`로 현재 실행 호스트에서 띄운다. 사용자가 다른 에이전트(Codex/Claude 등)를 지정하면 그 값을 사용한다. `worker-start` 실패 시 재시도하지 않고 `failedStage`를 읽어 복구 가이드를 따른다.
