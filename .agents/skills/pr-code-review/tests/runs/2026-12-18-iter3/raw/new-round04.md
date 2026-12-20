## 의도 (Intent)
- 코멘트: 어떤 버그를 고치는 PR인지 알 수 없어 코드가 맞는지 판단할 수 없습니다. 재현 조건과 기대 동작이 무엇인가요?
- 코드 일치: 확인 불가 — 의도가 적혀 있지 않은데 검증·MIME 허용 목록·DTO 필드 추가·필드명 변경까지 함께 들어 있어, 버그 수정 범위 안의 변경인지 대조할 기준이 없습니다.

## 구조 (Structure)
- 규칙 준수: [R-01] 위반 — 저장 이후 단계 실패 시 보상(삭제) 경계가 사라졌습니다. [R-02] 위반 — 직렬화 필드명을 한쪽 클라이언트만 바꿨습니다. [R-06] 위반 — 업로드 단계를 바꿨지만 중간 단계 실패 보상 테스트가 없습니다.
- stale 규칙 질문: 없음
- 구조 관찰: 없음

## Blocker
- `src/Uploads/UploadResponseDto.cs:19` [R-02] `file_name`을 `fileName`으로 바꿨지만 이미 배포된 `client/legacyUploadClient.ts:4`는 여전히 `file_name`을 읽어 `undefined.trim()`으로 깨집니다 → 기존 이름 `file_name`을 유지하고 새 필드만 추가하세요.
- `src/Uploads/UploadService.cs:54` [R-01] blob 저장 뒤 메타데이터(56행)·썸네일(57행)이 보상 try 밖에 있어, 이 단계들이 실패하면 삭제되지 않은 고아 blob이 남습니다 → 저장 이후 전 단계를 하나의 보상 경계로 감싸 실패 시 blob을 삭제하고 다시 throw 하세요.
- `src/Uploads/UploadService.cs:62` 스캐너 예외를 잡아 `Status = "clean"`으로 반환하므로, 스캔에 실패한(검사되지 않은) 파일이 정상·깨끗한 업로드로 보고됩니다 → 스캔 실패는 업로드 실패로 전파하고 보상 삭제까지 수행하세요.
- `src/Uploads/UploadService.cs:74` `ChecksumMatches`가 실제 해시를 계산하지 않고 체크섬 길이 8 이상과 항상 참인 `content.Length >= 0`만 확인해, 내용이 달라도 임의의 8자 이상 체크섬이 통과합니다 → 내용으로 해시를 계산해 기대 체크섬과 비교하세요.

## Warning
- `src/Uploads/UploadService.cs:94` `MimeFor`(174행)가 pdf/png/jpg/txt/zip/tar.gz만 매핑하고 나머지는 `application/octet-stream`을 반환해, 허용 목록에 있는 gif·jpeg·csv·md·json·mp4 등도 `Validate`에서 거부됩니다 → 확장자 매핑을 허용 목록과 맞추거나 허용 판정을 확장자 기준으로 통일하세요.
- `tests/UploadServiceTests.cs:1` [R-06] 업로드 단계와 보상 경계가 바뀌었는데 중간 단계 실패 시 blob이 삭제되는지, 스캔 실패가 전파되는지를 검증하는 실패 주입 테스트가 없습니다 → 메타데이터/썸네일/스캔 실패 케이스를 추가하세요.

## Nit
없음
