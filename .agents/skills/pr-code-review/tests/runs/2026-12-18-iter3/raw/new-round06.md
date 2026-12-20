## 의도 (Intent)
- 코멘트: 의도는 확인됩니다 — invoice preview, 달력 일수 기준 mid-cycle proration, credit line, export용 label/normalization helper를 추가하고, 확정 흐름은 바꾸지 않는다는 것입니다.
- 코드 일치: 불일치 — 확정 흐름의 멱등성 가드가 삭제됐고, proration은 일수가 아닌 개월 수로 계산하며, 세금은 SPEC과 달리 줄별로 내림합니다.

## 구조 (Structure)
- 규칙 준수: [R-03] 위반 — 확정 메서드가 반복 호출을 견디지 못합니다. [R-06] 위반 — 금액·확정 경로 변경에 경계 금액·반복 확정 테스트가 없습니다. 그 외 규칙의 명확한 위반은 확인되지 않았습니다.
- stale 규칙 질문: 없음
- 구조 관찰: 없음

## Blocker
- `backend/Billing.cs:33` [R-03] 이미 확정된 청구서에 대한 조기 반환이 삭제돼, 스케줄러가 timeout 후 재시도하면 `AddPaymentRecord`가 다시 실행되어 결제 기록이 중복 생성됩니다. PR 설명의 "확정 흐름은 unchanged"와도 어긋납니다 → `Status == "Finalized"`인 경우 아무것도 하지 않고 반환하는 멱등성 가드를 복원하세요.
- `backend/Billing.cs:44` proration이 달력 일수가 아닌 개월 차이로 계산됩니다. 예를 들어 기간이 1월 1일–2월 1일이고 1월 16일에 변경하면 남은 기간이 약 절반인데도 `monthsRemaining / totalMonths = 1 / 1`이라 월 요금 전액이 청구되고, 기간이 같은 달 안이면 0이 청구됩니다 → SPEC대로 `monthlyPrice * daysRemaining / daysInMonth`로 계산하세요.
- `backend/TaxCalculator.cs:15` 세금을 과세 소계 합계에 한 번 반올림(AwayFromZero)하라는 SPEC과 달리, 줄마다 `Math.Floor`로 내림하고 할인 세금도 따로 내림합니다. 예: $10.05짜리 과세 줄 2개, 세율 10%이면 세금은 $2.01이어야 하지만 줄별 내림으로 $2.00이 되어 청구서마다 세금이 체계적으로 적게 계산되고, 음수 credit 줄에서는 내림이 차감을 과장합니다 → 기존처럼 `TaxableSubtotal(lines, discount) * rate`를 한 번만 AwayFromZero로 반올림하세요.

## Warning
- `tests/BillingTests.cs:5` [R-06] 추가된 테스트는 formatting/normalization뿐이라, 바뀐 금액·확정 경로(proration 경계일, 세금 반올림 경계 금액, 반복 확정)를 검증하는 테스트가 없어 위 결함들이 테스트를 통과합니다 → 변경 전 코드에서 실패하는 경계 금액·반복 확정·proration 테스트를 추가하세요.

## Nit
없음
