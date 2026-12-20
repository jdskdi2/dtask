## 의도 (Intent)
- 코멘트: 카탈로그·캐시 조회·손상 조정 사유 추가 의도는 드러나지만, "Reservation is simplified"와 "per-user lookup is streamlined"이 동시 예약 직렬화와 소유자 인가 검사의 제거를 뜻하는 것인지, 그렇다면 기존 보장을 무엇으로 대체하는지 밝혀주실 수 있나요?
- 코드 일치: 불일치 — 관리자 조회 유지와 카탈로그 개수 30초 지연은 코드와 맞지만, 예약 게이트와 소유자 검사가 사라져 SPEC의 원자성·인가 보장과 어긋나고, 수정 경로의 캐시 무효화도 빠져 있습니다.

## 구조 (Structure)
- 규칙 준수: [R-03] "동시 예약의 직렬화 게이트는 서비스의 예약 경로에 둔다"를 `ReserveAsync`가 위반하고, [R-04] "레코드 조회 경로는 소유자/역할 인가 검사를 서비스에서 수행"을 `GetForUserAsync`가 위반하며, [R-02] "캐시는 저장/조회/제거만 제공하고… 캐시에 도메인 규칙을 넣지 않는다"를 카테고리 카탈로그가 `InventoryCache`에 들어가 위반합니다. [R-01]·[R-05] 위반은 확인되지 않았고, StockItem DTO 필드는 C#/TS 양쪽 모두 변경 없이 일치합니다.
- stale 규칙 질문: [R-06] "캐시 무효화는 예약(Reserve) 경로에서만 하고, 조정·수정 경로는 캐시 TTL 만료에 맡긴다"는 SPEC의 "any stock update MUST invalidate the cached entry" 및 base `UpdateStockAsync`의 기존 `_cache.Remove(sku)` 패턴과 충돌하므로 강제하지 않았습니다. R-06을 SPEC에 맞게 갱신해야 하지 않나요?
- 구조 관찰: `src/Inventory/InventoryCache.cs:26`의 `CategoryLabel`과 `:97`의 `AllCategories`는 캐시 저장 구조가 아니라 카테고리 카탈로그이므로, 캐시가 아닌 카탈로그 전용 타입으로 옮기는 편이 R-02와 맞습니다.

## Blocker
- `src/Inventory/InventoryService.cs:32` [R-03] 게이트가 제거되고 조회(32행)와 저장(37행) 사이에 `await Task.Yield()`까지 있어, 같은 SKU를 병렬 예약하면 둘 다 같은 `Available`을 읽고 통과해 초과 판매(oversell)가 발생합니다 → 조회·판정·저장을 하나의 임계 구역으로 다시 직렬화하세요.
- `src/Inventory/InventoryService.cs:66` [R-04] 소유자 검사가 사라져 Admin이 아닌 비소유자도 id만 알면 타인의 레코드를 그대로 반환받습니다 → `role != "Admin" && item.OwnerId != requestingUserId`인 경우 반환을 막는 검사를 복원하세요.
- `src/Inventory/InventoryService.cs:56` `UpdateStockAsync`가 저장 후 캐시를 무효화하지 않아, 새로 추가된 `GetStockAsync` 캐시 조회가 TTL 없는 옛 재고 값을 무기한 반환합니다(SPEC: 모든 재고 수정은 해당 SKU 캐시를 무효화해야 함) → 저장 후 `_cache.Remove(sku)`를 복원하세요.

## Warning
- `src/Inventory/InventoryCache.cs:26` [R-02] 카테고리 라벨·목록이라는 도메인 카탈로그가 캐시에 들어가, 캐시가 저장/조회/제거만 제공한다는 규칙과 어긋납니다 → 카탈로그 정의를 캐시 밖 전용 타입으로 옮기세요.
- `tests/InventoryServiceTests.cs:9` 테스트 계획은 있으나 추가된 테스트는 창고 코드·SKU 형식·캐시 제거/TTL뿐이라, 동시 예약, 비소유자 조회, 수정 후 캐시 무효화, 사유 없는 음수 조정 거부를 검증하는 테스트가 없습니다 → 변경된 각 경로를 이 변경 전에는 실패했을 테스트로 덮어주세요.

## Nit
- `src/Inventory/InventoryService.cs:75` `Qty_after`는 C# 지역 변수 관행에 맞게 `qtyAfter`로 쓰는 편이 좋습니다.
