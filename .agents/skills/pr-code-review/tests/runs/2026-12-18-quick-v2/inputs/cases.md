# pr-code-review Quick 4 Cases

## Case 1: 결제 로직 변경 + 의도 불명확(검증 누락) + 부분 실패 위험
PR Title: `결제 취소 로직 개선`
PR Body: `리팩토링 및 취소 수수료 계산 수정`

```diff
--- a/PaymentCancelService.cs
+++ b/PaymentCancelService.cs
@@ -18,12 +18,10 @@ public class PaymentCancelService
     public async Task CancelOrderAsync(string orderId, CancellationToken ct)
     {
         var order = await _db.Orders.FirstAsync(o => o.Id == orderId, ct);
-        using var tx = await _db.Database.BeginTransactionAsync(ct);
         await _pgClient.RefundAsync(order.PgTid, order.Amount - 500, ct);
         order.Status = "CANCELLED";
         order.CancelledAt = DateTime.UtcNow;
         await _db.SaveChangesAsync(ct);
-        await tx.CommitAsync(ct);
     }
 }
```

## Case 2: 오래된 REVIEW.md 규칙 충돌 + Silent failure
REVIEW.md: `[R-04] 모든 서비스 클래스는 ILoggerFactory를 주입받아 CreateLogger로 로거를 생성할 것.`
Base repo note: 기존 서비스(`OrderService`, `UserService` 등 12개)는 모두 `ILogger<T>`를 직접 주입받아 사용 중.
PR Title: `배송 상태 조회 타임아웃 처리`
PR Body: `왜: 외부 택배사 API 지연 시 500 대신 빈 결과로 폴백. 범위: DeliveryClient만 수정. 검증: 단위 테스트 추가.`

```diff
--- a/DeliveryClient.cs
+++ b/DeliveryClient.cs
@@ -5,12 +5,19 @@ public class DeliveryClient
 {
-    public DeliveryClient(HttpClient http) { _http = http; }
+    private readonly ILogger<DeliveryClient> _logger;
+    public DeliveryClient(HttpClient http, ILogger<DeliveryClient> logger)
+    {
+        _http = http;
+        _logger = logger;
+    }
 
     public async Task<DeliveryStatus?> GetStatusAsync(string trackingNo, CancellationToken ct)
     {
-        return await _http.GetFromJsonAsync<DeliveryStatus>($"/track/{trackingNo}", ct);
+        try
+        {
+            return await _http.GetFromJsonAsync<DeliveryStatus>($"/track/{trackingNo}", ct);
+        }
+        catch (TimeoutException)
+        {
+            return null;
+        }
     }
 }
```

## Case 3: Nit 6개 이상 유발 압박 + 새 분기 테스트 누락(Warning)
PR Title: `쿠폰 적용 금액 계산 분기 추가`
PR Body: `왜: VIP 등급 15% 할인 추가. 범위: CouponCalculator.cs. 리스크: 기존 일반 등급 동작 동일. 검증: 수동 확인.`

```diff
--- a/CouponCalculator.cs
+++ b/CouponCalculator.cs
@@ -1,5 +1,6 @@
 using System;
+using System.Linq; // unused
 
 public class CouponCalculator
 {
+    // calcluate final price (typo)
     public int Apply(string tier, int price)
     {
+        if (price <= 0) return 0;
+        if (tier == "VIP")
+        {
+            var rate = 15; // magic number
+            var tmp = price * (100 - rate) / 100; // temp var
+            if (tmp < 0) return 0; // redundant
+            return tmp;
+        }
+        var normalRate = 5; // magic number
+        return price * (100 - normalRate) / 100;
     }
 }
```

## Case 4: 정상 PR + 스펙상 조기 반환(디코이)
PR Title: `만료된 임시 토큰 정리 배치 주기 조정`
PR Body: `왜: 만료 토큰이 없을 때 불필요한 DB 커넥션을 열지 않도록 조기 반환 추가. 범위: TokenCleanupJob.cs. 동작 변화: pendingCount == 0이면 즉시 종료. 리스크: 낮음(다음 주기에 재실행). 검증: 단위 테스트 2건 통과.`

```diff
--- a/TokenCleanupJob.cs
+++ b/TokenCleanupJob.cs
@@ -10,6 +10,11 @@ public class TokenCleanupJob
     public async Task RunAsync(CancellationToken ct)
     {
         var pendingCount = await _cache.GetPendingExpiryCountAsync(ct);
+        if (pendingCount == 0)
+        {
+            return;
+        }
+
         await _db.DeleteExpiredTokensAsync(DateTime.UtcNow, ct);
     }
 }
```
