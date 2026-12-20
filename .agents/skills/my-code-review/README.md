# my-code-review

PR 올리기 전에 내 변경을 스스로 리뷰하는 개인용 코드 리뷰 스킬.
읽는 사람이 나뿐이라 precision보다 recall 우선. 놓친 버그는 그대로
배포되고, 오탐은 1분 버리는 정도라서임.

## 언제 쓰는지

- 커밋 전, PR 올리기 전 내 브랜치 변경 점검
- 남의 PR 리뷰에는 안 씀. 그쪽은 `pr-code-review` 담당

## 설치

```bash
npx skills add jdskdi2/skills --skill my-code-review
```

## 사용 예시

```
/my-code-review
/my-code-review main 대비 브랜치 변경 전체
```

## 어떻게 보는지

관점 A~E를 각각 따로 돌림. 한 관점이 다른 관점 후보를 지우지 않음.

- A. 줄 단위 스캔: 바뀐 줄마다 어떤 입력·상태에서 틀리는지 확인
- B. 삭제된 동작 감사: 지워진 가드가 지키던 조건을 새 코드가 다시
  지키는지 확인. 아니면 지적
- C. 호출자 추적: 바뀐 함수의 호출자와 피호출자까지 확인
- D. 언어 함정: C# async, CancellationToken, EF 등 / TS promise,
  optional field 등
- E. C#/TS 계약 추적: DTO가 바뀌면 양쪽 정의를 열어 필드명, 대소문자,
  nullability, enum 값을 대조. TS 쪽을 안 열면 리뷰 미완료로 봄

마지막에 처음 보는 사람처럼 diff를 다시 읽는 sweep 1회 포함.

## 출력 예시

지적 항목은 평문이 아니라 표로 나옴. 각 칸은 한 구절만.

| 심각도 | 위치 | 관점 | 확신 | 문제 | 실패 시나리오 | Fix |
|---|---|---|---|---|---|---|
| Important | `Payment.cs:42` | B | CONFIRMED | 멱등 키 검사 삭제 | 재시도 요청 → 중복 청구 | 멱등 키 검사 복원 |
| Nit | `Order.cs:30` | A | PLAUSIBLE | 변수명 오타 | - | 이름 수정 |
| Pre-existing | `Cache.cs:12` | C | CONFIRMED | 기존 null 처리 없음 | 캐시 만료 직후 조회 → 예외 | null 검사 추가 |

- 심각도: Important / Nit / Pre-existing 순 정렬, 최대 20개
- 확신: CONFIRMED(트리거와 잘못된 결과 특정) / PLAUSIBLE(메커니즘은
  실제, 트리거 불확실). PLAUSIBLE도 버리지 않고 표시해서 남김
- 실패 시나리오 없는 지적은 안 냄
- 마지막 한 줄: 총 개수, CONFIRMED vs PLAUSIBLE 개수, 확인 못 한 범위
- 쉬운 한국어, 명사형 종결, 물음표 없음

## 설계 원칙

- 의심은 삭제가 아니라 PLAUSIBLE 표시로 처리. 조용히 버리는 게
  놓치는 주원인이라서임
- 심각도는 순서만 정하고 지적을 지우지 않음. 드문 트리거라고
  심각도를 낮추지 않음
- 스타일, 이름, 포맷은 안 봄. linter, Roslyn, SonarAnalyzer,
  .editorconfig, ESLint, tsc가 잡는 것도 안 봄
- 프로젝트 규칙은 규칙 원문과 위반 줄을 같이 댈 수 있을 때만 지적
- 코드는 고치지 않음. 고쳐 달라고 할 때만 수정

## 평가 결과와 한계

skill-eval로 평가한 이력이 `tests/`에 있음.

- 162줄 버전과 55줄 slim 버전 재현율 동점(68.5/75). 길이가 효과를
  만들지 못해 slim 채택
- 상한을 15에서 20으로 올리자 재현율 70.5/75로 상승, 오탐은 그대로
  0이라 상한 20 채택
- 지표별 점수: 효과 5 · 노이즈 5 · 비용 4 · 형식 5 (총점 없음)

한계도 같이 적음.

- 합성 픽스처 재사용이라 일반화 성능이 아니라 재현성 확인에 가까움
- 관점 E는 그 픽스처의 계약 결함을 보고 만든 거라, 다른 계약 결함
  유형(enum, 날짜, nullability)에서의 성능은 별도 검증 필요
- 리뷰어는 실제 제품이 아니라 같은 모델이 절차를 재현한 것
- 단일 반복이라 실행 간 편차 미측정

## tests/ 안내

- `tests/README.md`: 평가 이력 표. 조건이 바뀐 실행은 비교 불가 표시
- `tests/dashboard.html`: 이력 표에서 생성한 추세 화면
- `tests/runs/`: 실행별 입력, 원본 findings, 보고서
- `tests/cases/`: 승인된 평가지표와 케이스
