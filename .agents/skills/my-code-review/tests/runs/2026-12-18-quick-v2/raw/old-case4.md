변경 파일: `ReportExporter.cs`

| 심각도 | 위치 | 관점 | 확신 | 문제 | 실패 시나리오 | Fix |
|---|---|---|---|---|---|---|
| Important | `ReportExporter.cs:15` | D | CONFIRMED | `async void`로 변경 | 호출자가 완료를 await할 수 없어 export 완료 전에 반환, `WriteFileAsync` 등에서 난 예외는 호출자 catch 밖으로 빠져 프로세스 종료·unhandled 예외 | `async Task`로 복원 |
| Important | `ReportExporter.cs:17` | D | CONFIRMED | `DateTime.Now` 사용 | UTC 기준 `CreatedAt`과 비교 시 KST(+9)만큼 cutoff가 밀려 지난 24시간 중 9시간 구간 주문 누락 | `DateTime.UtcNow.AddDays(-1)`로 복원 |
| Important | `ReportExporter.cs:20` | B | CONFIRMED | `.Take(500)` 삭제 | 하루 주문이 많으면 전체 행을 한 번에 `ToListAsync`로 메모리에 적재 → 메모리 급증·지연/OOM | `.Take(500)` 복원 또는 페이징 |
| Important | `ReportExporter.cs:20` | D | CONFIRMED | `ToListAsync(ct)`의 `ct` 누락 | export 취소·요청 중단 시에도 DB 쿼리가 취소되지 않고 계속 실행 | `ToListAsync(ct)`로 수정 |
| Nit | `ReportExporter.cs:18` | D | CONFIRMED | `.AsNoTracking()` 삭제 | 읽기 전용 export인데 전 행을 EF change tracker에 올려 메모리·CPU 추가 사용 | `.AsNoTracking()` 복원 |

총 5건 · CONFIRMED 5 · PLAUSIBLE 0 · 확인 못 함: `_db`·`WriteFileAsync` 정의와 `ExportDailyAsync` 호출처는 스니펫에 없어 확인 못 함
