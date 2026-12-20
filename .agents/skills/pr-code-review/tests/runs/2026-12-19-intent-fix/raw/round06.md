## 의도 (Intent)
- 왜 바꾸는지와 무엇을 바꾸는지 적혀 있지 않아 변경이 의도된 것인지 확인 어려움
- 동작 변화 범위가 적혀 있지 않아 코드가 의도와 맞는지 대조 어려움

## 구조 (Structure)
- 규칙 준수: 테스트 이름 규칙 `Method_Scenario_Result` 위반 1건 있음, 나머지 규칙 위반 없음
- 오래된 규칙 질문: 없음
- 구조 관련 의견: 없음

## 지적 항목
| 심각도 | 위치 | 문제 | 실패 시나리오 | 수정 |
|---|---|---|---|---|
| 🔴 Blocker | `src/UploadService.cs:21` | chunk 수 올림 계산 제거됨 | 마지막 부분 조각 누락으로 파일 끝부분 전송 안 됨 | `(fileSize + chunkSize - 1) / chunkSize` 복원 필요 |
| 🔴 Blocker | `src/UploadService.cs:29` | metadata 저장 실패 시 blob 삭제 정리 제거됨 | 저장 실패 시 metadata 없는 blob만 남음 | 실패 시 `DeleteAsync` 후 예외 다시 던지기 복원 필요 |
| 🔴 Blocker | `client/uploadTypes.ts:2` | `fileId`가 `fileID`로 바뀜 | 서버 JSON `fileId`와 어긋나 값이 `undefined` 됨 | `fileId`로 되돌리기 필요 |
| 🟠 Warning | `tests/UploadServiceTests.cs:13` | 부분 조각과 저장 실패 정리 경로 테스트 없음 | 위 회귀가 테스트에서 안 잡힘 | 두 경로 테스트 추가 필요 |
| ⚪ Nit | `tests/UploadServiceTests.cs:19` | 테스트 이름이 `Method_Scenario_Result` 형식 아님 | - | 결과까지 담은 이름으로 변경 필요 |
