변경 파일: `OrderController.cs`, `OrderService.cs`

| 심각도 | 위치 | 관점 | 확신 | 문제 | 실패 시나리오 | Fix |
|---|---|---|---|---|---|---|
| Important | `OrderService.cs:26` | D | CONFIRMED | 호출마다 새 HttpClient 생성 | 요청이 몰리면 소켓 고갈로 연결이 실패함 | 주입된 `_httpClient` 재사용 |
| Important | `OrderService.cs:29` | D | CONFIRMED | BaseAddress 없는 새 client에 상대 경로 요청 | `new HttpClient()`에는 BaseAddress가 없어 모든 호출이 InvalidOperationException으로 실패함 | 주입된 `_httpClient` 사용 (또는 절대 URI) |
| Important | `OrderService.cs:34` | D | CONFIRMED | `throw ex;`로 스택 트레이스 초기화 | catch 위치만 스택에 남아 실제 실패 지점 추적이 안 됨 | `throw;`로 수정 |
| Important | `OrderController.cs:13` | E | PLAUSIBLE | `TotalAmount`가 int에서 decimal로 바뀜 (TS 쪽 미확인) | TS가 정수로 가정한 표시·계산에서 소수 금액이 어긋남 (TS interface 확인 시 확정) | TS 타입·표시 로직에 decimal 반영 |
| Important | `OrderController.cs:16` | E | PLAUSIBLE | Status 신규 값 `REFUND_PENDING` 추가 (TS 쪽 미확인) | TS가 모르는 상태값을 받아 표시 누락·기본 분기 처리됨 (TS status 분기 확인 시 확정) | TS 상태 타입·분기에 신규 값 추가 |
| Important | `OrderService.cs:29` | A | PLAUSIBLE | `GetFromJsonAsync`가 null 반환 가능 | 서버가 JSON `null`을 주면 non-nullable `OrderDto` 자리에 null이 흘러 호출자에서 NullReferenceException 발생 (null 응답 테스트로 확정) | null 체크 추가 또는 반환 타입 nullable 처리 |

총 6건 (CONFIRMED 4, PLAUSIBLE 2). 확인 못 한 범위: 프론트엔드 TS 저장소(워크스페이스에 없음).
