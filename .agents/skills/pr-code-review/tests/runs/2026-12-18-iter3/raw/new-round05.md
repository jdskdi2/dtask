## 의도 (Intent)
- 코멘트: 다이제스트 채널과 템플릿/로케일 카탈로그를 추가하되 수신 거부 즉시 반영, 조용한 시간·보안 알림 우회, 기존 채널의 클라이언트 렌더링은 그대로 유지한다는 의도가 확인됩니다.
- 코드 일치: 불일치 — 수신 거부 캐시 무효화가 제거됐고, 조용한 시간이 UTC로 평가되며, 새 Digest 채널이 클라이언트 계약에 없고 알 수 없는 채널에서 예외를 던집니다.

## 구조 (Structure)
- 규칙 준수: R-02("캐시 무효화 판단은 업데이트 경로에 두고"), R-03("수신자 맥락(시간대 등)은 호출자가 공급하고, 서비스가 임의로 가정하지 않는다"), R-04("채널 enum 값과 TypeScript union은 함께 바뀐다. 클라이언트는 모르는 값에 대해 예외 없이 폴백한다"), R-06("판정 경계와 선호도 변경 직후 동작 테스트를 함께 추가한다") 위반이 있습니다. R-01·R-05 위반은 없습니다.
- stale 규칙 질문: 없음
- 구조 관찰: 없음

## Blocker
- `src/Notifications/PreferenceService.cs:32` [R-02] `UpdateAsync`가 저장 후 `_cache.TryRemove`를 하지 않아, 수신 거부로 바꾼 뒤에도 최대 1시간 동안 캐시된 기존 선호도로 발송될 수 있습니다 → 업데이트 경로에서 캐시를 무효화하세요.
- `src/Notifications/NotificationService.cs:59` [R-03] `IsQuietHour`가 전달받은 `userTimeZoneId`를 무시하고 UTC 시각으로 판정해, 비UTC 수신자는 현지 조용한 시간에 알림을 받거나 낮 시간에 알림이 막힙니다 → 수신자 시간대로 변환한 현지 시각으로 판정하세요.
- `client/notificationClient.ts:92` [R-04] 백엔드가 `Digest` 채널을 추가하고 `SendDigestAsync`가 이를 발송하지만 TypeScript union에 `"digest"`가 없어 계약이 어긋납니다 → union과 `channelLabel`에 digest를 함께 추가하세요.
- `client/notificationClient.ts:109` [R-04] `channelLabel`의 default가 기존 폴백 대신 예외를 던져, digest를 포함한 알 수 없는 채널 값이 클라이언트를 크래시시킵니다 → 예외 없이 기본 라벨로 폴백하세요.

## Warning
- `tests/NotificationServiceTests.cs:58` [R-06] 추가된 테스트가 카탈로그·포맷 헬퍼만 다루고, 선호도 변경 직후 수신 거부 반영과 조용한 시간 경계처럼 이번에 바뀐 판정·선호도 경로를 검증하지 않아 위 회귀들을 잡지 못합니다 → 변경 직후 동작과 판정 경계 테스트를 추가하세요.

## Nit
없음
