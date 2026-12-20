변경 파일: `UserProfileCard.tsx`

| 심각도 | 위치 | 관점 | 확신 | 문제 | 실패 시나리오 | Fix |
|---|---|---|---|---|---|---|
| Important | `UserProfileCard.tsx:16` | D | CONFIRMED | `useEffect` deps에서 `userId` 누락 | `userId` prop이 바뀌어도 처음 사용자의 프로필이 계속 표시됨 | deps를 `[userId]`로 수정 |
| Important | `UserProfileCard.tsx:13` | B | CONFIRMED | `res.ok` 확인 삭제 | 404·500 응답 본문을 그대로 파싱해 `setProfile`에 전달, 깨진 프로필 표시 또는 파싱 예외 발생 | `if (!res.ok) throw` 복원 |
| Important | `UserProfileCard.tsx:15` | A | CONFIRMED | `.catch(() => {})`로 에러 삼킴 | 네트워크·파싱 실패 시 아무 표시 없이 빈 프로필로 남음 | catch에서 에러 상태 저장·표시 |
| Important | `UserProfileCard.tsx:18` | D | CONFIRMED | `defaultDiscount \|\| 10`이 0을 10으로 덮음 | `defaultDiscount`가 0이면 할인율이 10으로 바뀜 | `??`로 수정 |

총 4건 (CONFIRMED 4, PLAUSIBLE 0). 확인 못 한 범위: 없음.
