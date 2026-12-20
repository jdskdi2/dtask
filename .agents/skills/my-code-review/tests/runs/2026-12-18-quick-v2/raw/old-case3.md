변경 파일: `UserProfileCard.tsx`

| 심각도 | 위치 | 관점 | 확신 | 문제 | 실패 시나리오 | Fix |
|---|---|---|---|---|---|---|
| Important | `UserProfileCard.tsx:15` | D | CONFIRMED | `useEffect` 의존성에서 `userId` 누락 | 마운트 후 `userId` prop이 바뀌어도 재요청 없음 → 이전 사용자의 프로필이 그대로 표시됨 | 의존성 배열을 `[userId]`로 복원 |
| Important | `UserProfileCard.tsx:12` | B | CONFIRMED | `res.ok` 검사 삭제 | 404·500 응답도 `res.json()`으로 파싱해 `setProfile`에 저장 → 에러 응답이 프로필로 들어가 렌더 오류·잘못된 값 표시 | `if (!res.ok) throw new Error(...)` 복원 |
| Important | `UserProfileCard.tsx:14` | B | CONFIRMED | 빈 `catch`로 에러 삼킴 | 네트워크 실패·JSON 파싱 실패가 모두 무시되어 에러 표시·로그 없이 빈 화면 유지 | 에러 상태 저장과 로그 처리 추가 |
| Important | `UserProfileCard.tsx:17` | D | CONFIRMED | `\|\|` falsy 함정 | `defaultDiscount`가 `0`이면 `10`으로 덮어써져 0% 할인이 10%로 표시됨 | `defaultDiscount ?? 10`으로 변경 |

총 4건 · CONFIRMED 4 · PLAUSIBLE 0 · 확인 못 함: `Props`·`UserProfile` 타입 정의와 `discount` 사용처는 스니펫에 없어 확인 못 함
