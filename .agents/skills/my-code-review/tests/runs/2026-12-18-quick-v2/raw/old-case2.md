변경 파일: `DiscountService.cs` (`CheckoutService.cs`는 변경 없음, 호출자 확인)

| 심각도 | 위치 | 관점 | 확신 | 문제 | 실패 시나리오 | Fix |
|---|---|---|---|---|---|---|
| Important | `DiscountService.cs:12` | B | CONFIRMED | null·빈 목록 가드 삭제 | `items`가 null이면 루프 조건의 `items.Count`에서 `NullReferenceException` | `items == null` 가드 복원 |
| Important | `DiscountService.cs:13` | A | CONFIRMED | `i <= items.Count` 경계값 오류 | `items`에 원소가 있으면 마지막 반복에서 `items[items.Count]` 접근 → `ArgumentOutOfRangeException` | `i < items.Count`로 수정 |
| Important | `DiscountService.cs:10` | B | CONFIRMED | 반환형 `decimal?`로 변경, 합계 0 이하 때 null 반환 | 루프 경계값을 고친 뒤 빈 목록·합계 0 이하에서 이전 `0m` 대신 null 반환 → 호출자는 null 처리 없이 decimal 연산 | 반환형을 `decimal`로 유지하고 `0m` 반환 |
| Important | `CheckoutService.cs:4` | C | CONFIRMED | 호출자가 nullable 반환 미처리 | `CalculateDiscount` 결과가 `decimal?`인 채 `decimal - decimal?` 연산·반환 → 컴파일 오류(CS0266), null 값이면 `InvalidOperationException` | null을 `0m`으로 처리하거나 반환형 유지 |
| Pre-existing | `CheckoutService.cs:4` | C | CONFIRMED | `items.Sum`의 null 미방어 | `GetFinalTotal(null)` 호출 시 `items.Sum`에서 예외 — 이전 코드에서도 실패하던 경로 | `items` null 가드 추가 |

총 5건 · CONFIRMED 5 · PLAUSIBLE 0 · 확인 못 함: `Item` 정의와 `CalculateDiscount`의 다른 호출처는 스니펫에 없어 확인 못 함
