변경 파일: `DiscountService.cs` (호출자 `CheckoutService.cs` 포함)

| 심각도 | 위치 | 관점 | 확신 | 문제 | 실패 시나리오 | Fix |
|---|---|---|---|---|---|---|
| Important | `DiscountService.cs:13` | A | CONFIRMED | 루프 조건이 `i <= items.Count` | 마지막 반복에서 `items[Count]`에 접근해 비어 있지 않은 모든 리스트가 ArgumentOutOfRangeException으로 실패함 | `i < items.Count`로 수정 |
| Important | `DiscountService.cs:12` | B | CONFIRMED | null·빈 리스트 가드 삭제 | `items`가 null이면 `items.Count`에서 NullReferenceException, 빈 리스트면 `items[0]` 접근 예외 발생 | 가드 복원 (null·빈 리스트에 0m 반환) |
| Important | `CheckoutService.cs:4` | C | CONFIRMED | 반환 타입 `decimal?`로 호출자 계약 깨짐 | `decimal` 반환식에 `decimal?`가 들어가 컴파일 실패하고, null이면 연산 예외 발생 | 호출자 null 처리 추가 또는 반환 타입 원복 |
| Important | `DiscountService.cs:17` | A | CONFIRMED | 합계가 0 이하이면 null 반환 | 합계 0원인 입력에서 0m 대신 null이 반환돼 호출자에서 예외 발생 | 합계 0이면 0m 반환 |

총 4건 (CONFIRMED 4, PLAUSIBLE 0). 확인 못 한 범위: `CalculateDiscount`의 다른 호출자(제공된 파일 밖).
