# my-code-review Quick 4 Cases

## Case 1: C# DTO 변경(다중 레포 가정) + 언어 함정
Target: `OrderController.cs`, `OrderService.cs` (프론트엔드 TS 저장소는 현재 워크스페이스에 없음)

```diff
--- a/OrderController.cs
+++ b/OrderController.cs
@@ -12,6 +12,8 @@ public record OrderDto(
     string OrderId,
-    int TotalAmount,
+    decimal TotalAmount,
     string Status
 );
+// Status 값에 "REFUND_PENDING" 신규 추가
```

```diff
--- a/OrderService.cs
+++ b/OrderService.cs
@@ -24,10 +24,16 @@ public class OrderService
     public async Task<OrderDto> FetchRemoteOrderAsync(string id)
     {
-        return await _httpClient.GetFromJsonAsync<OrderDto>($"/orders/{id}");
+        using var client = new HttpClient();
+        try
+        {
+            return await client.GetFromJsonAsync<OrderDto>($"/orders/{id}");
+        }
+        catch (Exception ex)
+        {
+            _logger.LogError(ex, "Order fetch failed");
+            throw ex;
+        }
     }
 }
```

## Case 2: 삭제된 가드 + 경계값 + 호출자 계약 깨짐
Target: `DiscountService.cs`, `CheckoutService.cs`

```diff
--- a/DiscountService.cs
+++ b/DiscountService.cs
@@ -10,13 +10,11 @@ public class DiscountService
-    public decimal CalculateDiscount(List<Item> items)
+    public decimal? CalculateDiscount(List<Item> items)
     {
-        if (items == null || items.Count == 0)
-            return 0m;
-
         decimal sum = 0m;
-        for (int i = 0; i < items.Count; i++)
+        for (int i = 0; i <= items.Count; i++)
         {
             sum += items[i].Price;
         }
-        return sum * 0.1m;
+        return sum > 0 ? sum * 0.1m : null;
     }
 }
```

```csharp
// CheckoutService.cs (enclosing caller, untouched)
public decimal GetFinalTotal(List<Item> items)
{
    var discount = _discountService.CalculateDiscount(items);
    return items.Sum(x => x.Price) - discount;
}
```

## Case 3: TS/React 함정 + Silent failure
Target: `UserProfileCard.tsx`

```diff
--- a/UserProfileCard.tsx
+++ b/UserProfileCard.tsx
@@ -8,14 +8,17 @@ export function UserProfileCard({ userId, defaultDiscount }: Props) {
   const [profile, setProfile] = useState<UserProfile | null>(null);
 
   useEffect(() => {
-    fetch(`/api/users/${userId}`)
-      .then((res) => {
-        if (!res.ok) throw new Error('Failed');
-        return res.json();
-      })
-      .then(setProfile);
-  }, [userId]);
+    fetch(`/api/users/${userId}`)
+      .then((res) => res.json())
+      .then(setProfile)
+      .catch(() => {});
+  }, []);
+
+  const discount = defaultDiscount || 10;
```

## Case 4: 복합 C# 함정 + 디코이(정상 null-safe)
Target: `ReportExporter.cs`

```diff
--- a/ReportExporter.cs
+++ b/ReportExporter.cs
@@ -15,8 +15,15 @@ public class ReportExporter
-    public async Task ExportDailyAsync(CancellationToken ct)
+    public async void ExportDailyAsync(CancellationToken ct)
     {
-        var cutoff = DateTime.UtcNow.AddDays(-1);
-        var rows = await _db.Orders.AsNoTracking()
-            .Where(o => o.CreatedAt >= cutoff)
-            .Take(500)
-            .ToListAsync(ct);
+        var cutoff = DateTime.Now.AddDays(-1);
+        var rows = await _db.Orders
+            .Where(o => o.CreatedAt >= cutoff)
+            .ToListAsync();
+        var safeTitle = rows.FirstOrDefault()?.Title ?? "Empty"; // decoy: safe
+        await WriteFileAsync(safeTitle, rows, ct);
     }
 }
```
