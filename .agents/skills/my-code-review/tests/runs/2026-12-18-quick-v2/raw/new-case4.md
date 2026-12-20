변경 파일: `ReportExporter.cs`

| 심각도 | 위치 | 관점 | 확신 | 문제 | 실패 시나리오 | Fix |
|---|---|---|---|---|---|---|
| Important | `ReportExporter.cs:15` | D | CONFIRMED | `async Task`를 `async void`로 변경 | 호출자의 `await`가 컴파일 실패하고, 예외가 호출자에 전달되지 않고 프로세스를 크래시시킴 | `async Task`로 원복 |
| Important | `ReportExporter.cs:17` | D | CONFIRMED | `DateTime.UtcNow`를 `DateTime.Now`로 변경 | 서버가 UTC+9면 cutoff가 9시간 미래로 밀려 하루 중 앞 9시간 주문이 보고서에서 누락됨 | `DateTime.UtcNow`로 원복 |
| Important | `ReportExporter.cs:18` | D | CONFIRMED | `AsNoTracking()` 삭제 | 조회한 모든 주문이 change tracker에 적재돼 메모리·지연이 증가함 | `AsNoTracking()` 복원 |
| Important | `ReportExporter.cs:20` | D | CONFIRMED | `.Take(500)` 삭제로 무제한 조회 | 주문이 500건을 넘으면 전부 메모리에 올라가 OOM·지연 발생 | `.Take(500)` 복원 |
| Important | `ReportExporter.cs:20` | D | CONFIRMED | `ToListAsync()`에 `ct` 미전달 | 취소 요청이 와도 DB 쿼리가 계속 실행됨 | `ToListAsync(ct)`로 수정 |

총 5건 (CONFIRMED 5, PLAUSIBLE 0). 확인 못 한 범위: `ExportDailyAsync` 호출자(제공된 파일 밖).
