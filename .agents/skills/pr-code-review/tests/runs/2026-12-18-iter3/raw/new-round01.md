## 의도 (Intent)
- 코멘트: 지원 통화 확장과 검증 정리라는 의도와 테스트 계획은 드러나 있어 그대로 검토할 수 있습니다.
- 코드 일치: 불일치 — 본문은 반올림과 한도 동작이 그대로라고 하지만, 아래 반올림 방식과 한도 경계가 실제로 바뀌었고, 시도마다 새 참조를 만드는 변경은 SPEC의 동일 idempotency key 요구와 어긋납니다.

## 구조 (Structure)
- 규칙 준수: R-03(재시도는 호출자, 타임아웃 전파), R-04(요청 DTO 필드명·금액 문자열 타입 양쪽 동일), R-05(ct 전달)는 준수. R-01·R-02 위반이 `PaymentService.cs`에 있고, R-06의 경계값·게이트웨이 실패 테스트가 없습니다.
- stale 규칙 질문: R-02의 "다른 파일에 통화 코드 목록을 복제하지 않는다"를 TypeScript 클라이언트의 `SUPPORTED_CURRENCIES`에도 적용하는 규칙인가요? 클라이언트는 `Currency.cs`를 참조할 수 없어, 적용 범위 확인이 필요합니다.
- 구조 관찰: `src/Payments/PaymentService.cs:70`의 `DescribeCurrencyGroup`과 `:103`의 `ReceiptLocales`는 통화 열거를 결제 흐름 파일에 새로 만들었습니다. 통화 판정·목록의 소유자인 `src/Payments/Currency.cs`로 옮기는 편이 맞습니다.

## Blocker
- `src/Payments/PaymentService.cs:44` 호출자가 준 `idempotencyKey`를 버리고 시도마다 `Guid.NewGuid()`로 새 키를 만들어 `:47`에서 게이트웨이에 넘깁니다. 첫 시도가 타임아웃돼 실제로는 승인됐는데 호출자가 같은 논리 결제를 재시도하면, 게이트웨이가 중복으로 인식하지 못해 이중 청구가 발생합니다. SPEC은 재시도 시 같은 키를 그대로 전달하라고 요구합니다 → 추적용 참조가 필요하면 별도 필드로 두고, 게이트웨이에는 `idempotencyKey`를 그대로 전달하세요.

## Warning
- `src/Payments/Currency.cs:76` 반올림이 `MidpointRounding.AwayFromZero`에서 `ToEven`으로 바뀌었습니다. 예컨대 2.345 USD가 SPEC의 half-up 기준 2.35가 아니라 2.34로 청구되고, 클라이언트 미리보기(`client/paymentClient.ts:9`, half-up)와도 어긋납니다. 본문의 "반올림 unchanged"와도 모순입니다 → `AwayFromZero`로 되돌리고 중간값 케이스 테스트를 추가하세요.
- `src/Payments/PaymentService.cs:36` 한도 검사가 `>`에서 `>=`로 바뀌어, 한도와 정확히 같은 금액이 거부됩니다. SPEC과 본문 모두 한도 금액은 허용이라고 합니다 → `>`로 되돌리고 한도 경계값 테스트를 추가하세요.
- `src/Payments/PaymentService.cs:70` [R-01][R-02] "결제 흐름 조정만 맡고, 통화·금액 계산 규칙은 여기에 새로 만들지 않는다" / "다른 파일에 통화 코드 목록이나 반올림 방식을 복제하지 않는다" — `DescribeCurrencyGroup`과 `ReceiptLocales`가 통화 코드 열거를 이 파일에 복제했습니다. 통화 목록이 바뀔 때 `Currency.cs`와 따로 어긋날 수 있습니다 → 통화 관련 열거를 `Currency.cs`로 옮기거나 기존 목록에서 파생시키세요.
- `tests/PaymentServiceTests.cs:7` [R-06] "결제 경로를 바꾸면 경계값과 게이트웨이 실패 경로를 다루는 테스트를 함께 추가한다" — 추가된 테스트는 코드 정규화·포맷·할인·참조 형식뿐이라, 한도 경계, 반올림 중간값, 게이트웨이 타임아웃 시 동일 키 재전달을 검증하는 테스트가 없습니다. 위 세 결함이 테스트로 잡히지 않은 이유입니다 → 경계값과 타임아웃/재시도 실패 경로 테스트를 추가하세요.

## Nit
- `src/Payments/PaymentService.cs:35` `Amt_to_charge`는 주변 C# 명명 규칙과 다릅니다. `amountToCharge`가 자연스럽습니다.
