변경 파일: `OrderController.cs`, `OrderService.cs`

| 심각도 | 위치 | 관점 | 확신 | 문제 | 실패 시나리오 | Fix |
|---|---|---|---|---|---|---|
| Important | `OrderService.cs:29` | A | CONFIRMED | 새 `HttpClient`에 BaseAddress 없음 | 주입된 `_httpClient` 대신 BaseAddress·기본 헤더가 없는 client로 상대 경로 `/orders/{id}` 호출 → 매 호출 `InvalidOperationException` | 주입된 `_httpClient` 사용으로 복원 |
| Important | `OrderService.cs:26` | D | CONFIRMED | 호출마다 `HttpClient` 생성·폐기 | 호출이 반복되면 닫힌 연결이 TIME_WAIT로 쌓여 포트 고갈·요청 실패 | 주입된 `_httpClient` 재사용 |
| Important | `OrderService.cs:34` | D | CONFIRMED | `throw ex;`로 예외 다시 던짐 | `GetFromJsonAsync`에서 예외 발생 → 스택 트레이스가 `throw ex;` 위치로 초기화되어 원인 위치 유실 | `throw;`로 변경하거나 try/catch 제거 |
| Important | `OrderController.cs:13` | E | PLAUSIBLE | `TotalAmount` int→decimal 계약 변경 | TS가 정수 금액을 가정하거나 응답을 검증하면 금액 표시·계산 오류, 확인 조건: TS `OrderDto`와 `TotalAmount` 사용처 확인 | TS 타입·표시 로직 함께 확인 후 수정 |
| Important | `OrderController.cs:14` | E | PLAUSIBLE | `Status` 신규 값 "REFUND_PENDING" | TS가 알려진 Status 값만 처리하면 새 상태 주문에서 라벨 누락·분기 밖 동작, 확인 조건: TS의 Status 타입과 분기 확인 | TS Status 타입·분기에 새 값 추가 |

총 5건 · CONFIRMED 3 · PLAUSIBLE 2 · 확인 못 함: TS 프론트엔드 저장소가 워크스페이스에 없어 `OrderDto`를 읽는 TS 쪽(패스 E) 확인 못 함
