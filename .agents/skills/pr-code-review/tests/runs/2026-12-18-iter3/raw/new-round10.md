## 의도 (Intent)
- 코멘트: 대시보드 요약·라벨 헬퍼·필드 이름 변경이라는 의도는 드러나지만, 버퍼/종료 경로가 데이터 손실과 직결되는 변경인데 검증 방법이 없습니다. 종료 시 flush, 저장 실패, 배포된 클라이언트 호환을 어떻게 검증했나요?
- 코드 일치: 불일치 — PR은 "종료 시 데이터 손실이 없고 기존처럼 flush된다"고 하지만 `Dispose`는 버퍼를 버리고, 저장 실패 시 배치를 조용히 삭제하며, `deviceId` 이름 변경은 배포된 클라이언트와 맞지 않습니다.

## 구조 (Structure)
- 규칙 준수: [R-01] 버퍼 접근 게이트 위반, [R-04] wire 필드 양쪽 변경 위반, [R-05] Dispose → Flush 수명주기 위반, [R-06] 동시성·종료 flush 테스트 누락. [R-02]는 `IEventStore` 인터페이스를 유지해 준수합니다.
- stale 규칙 질문: [R-03] "같은 헬퍼를 또 복제하지 않는다"는 base에서도 `TelemetryFormatting.cs`와 `TelemetryExporter.cs`에 동일 헬퍼가 이미 복제돼 있는 현재 패턴과 충돌합니다. 이번 변경도 두 파일에 같은 헬퍼를 추가해 그 패턴을 따르는데, 세 번째 복제가 아닌 이 경우에도 규칙을 강제해야 하나요, 아니면 규칙이 stale한가요?
- 구조 관찰: 없음

## Blocker
- `backend/TelemetryIngestor.cs:31` [R-01] "버퍼 접근은 게이트 안에서만 한다"를 위반해 `Ingest`/`Flush`/`Dispose`/`BufferSummary`가 모두 lock 없이 `_buffer`에 접근합니다. 동시 수집 중 `List`가 깨지거나, `Flush`의 `ToList()`와 `Clear()` 사이에 들어온 이벤트가 저장 없이 지워질 수 있습니다 → 모든 버퍼 접근을 `_gate` 안으로 되돌리고, 배치 추출과 비우기를 같은 임계 구역에서 수행하세요.
- `backend/TelemetryIngestor.cs:40` 버퍼를 먼저 비운 뒤 `StoreBatch` 예외를 빈 catch로 삼켜 배치를 버립니다. 일시적 저장 장애가 조용한 데이터 손실이 되고 호출자는 재시도할 수 없어 SPEC의 "저장 못 한 배치는 호출자에게 오류를 드러낸다"와 정면으로 어긋납니다 → 예외를 전파하거나, 성공 전까지 배치를 유지해 재시도 가능하게 하세요.
- `backend/TelemetryIngestor.cs:45` [R-05] "종료/해제 경로는 버퍼를 비우는 기존 수명주기(Dispose → Flush)를 유지한다"를 위반해 `Dispose`가 flush 대신 `_buffer.Clear()`로 남은 이벤트를 버립니다. PR의 "기존처럼 flush되며 데이터 손실이 없다"는 설명과도 모순됩니다 → `Dispose`에서 `Flush()`를 호출하세요.
- `backend/TelemetryIngestor.cs:10` [R-04] "이벤트 wire 형태는 양쪽이 함께 바뀌고, 필드 제거는 버전 변경 없이는 하지 않는다"를 위반해 `DeviceId`(`deviceId`)를 `SourceId`로 바꿨지만 `client/telemetry.ts`는 여전히 `deviceId`를 읽고 `groupByDevice`가 그 값으로 그룹핑합니다. 배포된 클라이언트에서는 키가 `undefined`가 되어 그룹핑이 깨집니다 → `deviceId`를 유지하거나, 버전 변경과 함께 양쪽을 함께 바꾸세요.

## Warning
- `tests/TelemetryTests.cs:5` [R-06] 버퍼·flush·동시 수집 경로를 바꿨는데 추가된 테스트는 포맷팅 정규화뿐이고 동시 수집과 종료 시 flush 테스트가 없습니다. 위 데이터 손실 경로들이 테스트 없이 머지됩니다 → 동시 `Ingest`/`Flush`, `Dispose` 시 flush, 저장 실패 시 동작을 검증하는 테스트를 추가하세요.

## Nit
없음
