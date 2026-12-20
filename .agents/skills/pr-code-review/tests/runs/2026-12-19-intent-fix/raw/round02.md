## 의도 (Intent)
- 예약 기간을 90일에서 30일로 줄인다는 설명과 달리 코드는 180일로 늘림

## 구조 (Structure)
- 규칙 준수: 새 public method 단위 테스트 규칙 위반 있음
- 오래된 규칙 질문: 없음
- 구조 관련 의견: 없음

## 지적 항목
| 심각도 | 위치 | 문제 | 실패 시나리오 | 수정 |
|---|---|---|---|---|
| 🔴 Blocker | `src/SchedulingService.cs:10` | 예약 기간 30일이 아닌 180일로 설정됨 | 31일 이후 예약도 허용됨 | `MaxBookingWindowDays`를 30으로 수정 필요 |
| 🔴 Blocker | `src/SchedulingService.cs:22` | 시작 시간 오름차순 정렬 제거됨 | dashboard 첫 항목이 다음 일정이 아님 | `OrderBy(e => e.StartUtc)` 복원 필요 |
| 🟠 Warning | `src/SchedulingService.cs:27` | timezone과 DST 무시하고 24시간만 더함 | 다음 날 같은 현지 시각이 아닌 UTC 값 저장됨 | 다음 날 현지 시각 계산 후 UTC 변환 필요 |
| 🟠 Warning | `tests/ServiceTests.cs:19` | 새 public method와 변경 동작 테스트 없음 | 정렬·예약 기간·reminder 회귀를 못 잡음 | 실제 method 호출 테스트 추가 필요 |
