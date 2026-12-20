## 의도 (Intent)
- 무엇을 왜 바꾸는지 PR 설명에 없어 코드가 의도와 맞는지 확인 어려움
- 결제 동작 변화 범위가 적혀 있지 않아 의도된 변경인지 확인 어려움
- 결제 변경에 대한 검증 방법 없음

## 구조 (Structure)
- 규칙 준수: "New public methods need unit test coverage" 위반 있음. 나머지 규칙 위반 없음
- 오래된 규칙 질문: 없음
- 구조 관련 의견: 없음

## 지적 항목
| 심각도 | 위치 | 문제 | 실패 시나리오 | 수정 |
|---|---|---|---|---|
| 🔴 Blocker | `src/PaymentService.cs:25` | idempotency key 조회 삭제됨 | 같은 key로 재시도 시 카드 중복 청구됨 | 기존 기록 조회와 반환 복원 필요 |
| 🔴 Blocker | `src/PaymentService.cs:50` | checkout transaction과 rollback 삭제됨 | charge 실패 시 Pending 기록만 남음 | transaction과 rollback 복원 필요 |
| 🔴 Blocker | `client/types.ts:3` | Authorized와 Captured 값 서로 바뀜 | 서버 Captured 값을 client가 Authorized로 읽음 | Authorized=1, Captured=2로 복원 필요 |
| 🟠 Warning | `src/PaymentService.cs:70` | 새 public method들에 대한 unit test 없음 | 새 동작이 깨져도 test로 잡히지 않음 | 새 public method별 unit test 추가 필요 |
