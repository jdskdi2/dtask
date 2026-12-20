## 의도 (Intent)
- 무엇을 왜 바꾸는지, 동작이 어떻게 달라지는지 PR 설명만으로 확인 어려움
- tenant 범위, cache, 정렬 값 변화가 의도인지 코드와 대조 어려움
- 수동 확인만 적혀 있어 tenant 격리 검증 방법 확인 어려움

## 구조 (Structure)
- 규칙 준수: 인용할 규칙 ID 없음, 명백한 규칙 위반 없음
- 오래된 규칙 질문: 없음
- 구조 관련 의견: 없음

## 지적 항목
| 심각도 | 위치 | 문제 | 실패 시나리오 | 수정 |
|---|---|---|---|---|
| 🔴 Blocker | `src/SearchRepository.cs:19` | tenant 조건 삭제됨 | 다른 tenant 문서가 검색 결과에 노출됨 | `d.TenantId == tenantId` 조건 복원 필요 |
| 🔴 Blocker | `client/searchTypes.ts:3` | Newest와 Oldest 값 뒤바뀜 | 최신순 요청이 서버에서 오래된순으로 처리됨 | Newest=1, Oldest=2로 복원 필요 |
| 🟠 Warning | `src/SearchService.cs:22` | 문서 수정 뒤 cache 삭제 빠짐 | 수정 전 내용이 cache에서 계속 나옴 | 문서와 `search:` cache 삭제 복원 필요 |
| 🟠 Warning | `tests/SearchServiceTests.cs:50` | 새 test가 Trim만 확인함 | tenant 범위, cache, 정렬 회귀를 못 잡음 | 세 동작을 확인하는 test 추가 필요 |
