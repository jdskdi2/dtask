## 의도 (Intent)
- 정리 작업으로 설명됐지만 인증 동작 변경이 함께 포함됨
- 세션 폐기와 동시 refresh 동작 변경 내용이 PR 설명에 없음
- 만료 값 단위 변경이 표시 정리로만 설명됨

## 구조 (Structure)
- 규칙 준수: 새 public 메서드 단위 테스트 규칙 위반 있음
- 오래된 규칙 질문: 없음
- 구조 관련 의견: 없음

## 지적 항목
| 심각도 | 위치 | 문제 | 실패 시나리오 | 수정 |
|---|---|---|---|---|
| 🔴 Blocker | `src/AuthService.cs:38` | 폐기된 세션 검사 삭제됨 | 로그아웃한 세션이 만료 전까지 API gate 통과함 | `RevokedAtUtc` 검사 복원 필요 |
| 🔴 Blocker | `src/AuthService.cs:26` | refresh single-flight 잠금 삭제됨 | 동시 refresh가 같은 rotating token 두 번 제시해 reuse detection 발생함 | `_refreshLock` 구간 복원 필요 |
| 🔴 Blocker | `src/AuthService.cs:50` | `expiresAt` 단위가 millisecond에서 second로 바뀜 | 클라이언트 `new Date(expiresAt)`가 1970년 날짜로 읽어 항상 만료 처리함 | `ToUnixTimeMilliseconds()` 복원 필요 |
| 🟠 Warning | `tests/ServiceTests.cs:18` | 새 public 메서드와 인증 동작 변경을 검증하는 테스트 없음 | 추가된 테스트가 `Trim()`만 검사해 위 동작 변경을 잡지 못함 | 변경 동작과 새 메서드를 직접 호출하는 테스트 추가 필요 |
