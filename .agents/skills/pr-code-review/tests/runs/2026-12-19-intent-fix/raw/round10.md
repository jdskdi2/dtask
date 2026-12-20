## 의도 (Intent)
- 온도 변환·날짜 기준·battery null·batch 상한 변경이 의도한 동작인지 PR 설명만으로 확인 어려움
- 데이터가 바뀌는 변경의 검증 방법 확인 어려움

## 구조 (Structure)
- 규칙 준수: 인용할 규칙 ID 없음, 규칙 위반 없음
- 오래된 규칙 질문: 없음
- 구조 관련 의견: 없음

## 지적 항목
| 심각도 | 위치 | 문제 | 실패 시나리오 | 수정 |
|---|---|---|---|---|
| 🔴 Blocker | `src/TelemetryService.cs:19` | UTC 날짜로 집계함 | 서울 시간 자정~오전 9시 reading이 전날로 집계됨 | Asia/Seoul 날짜로 변환 필요 |
| 🔴 Blocker | `src/TelemetryService.cs:25` | Celsius 값을 Fahrenheit처럼 변환함 | 25도 reading이 약 -3.9도로 저장됨 | 변환 제거하고 받은 값 그대로 저장 필요 |
| 🔴 Blocker | `client/telemetryClient.ts:10` | batteryLevel null 처리 삭제함 | 배터리 없는 장비에서 toFixed 호출로 화면 깨짐 | null이면 n/a 표시 복원 필요, 타입도 number \| null 복원 필요 |
| 🔴 Blocker | `src/TelemetryRepository.cs:90` | 500개 넘는 reading을 말없이 버림 | batch 501개째부터 데이터 유실됨 | 전부 저장하거나 초과 시 오류 반환 필요 |
| 🟠 Warning | `tests/TelemetryServiceTests.cs:17` | 바뀐 동작을 검증하는 테스트 없음 | 위 회귀가 테스트를 통과한 채 배포됨 | 날짜·온도·null·batch 경계 테스트 추가 필요 |
