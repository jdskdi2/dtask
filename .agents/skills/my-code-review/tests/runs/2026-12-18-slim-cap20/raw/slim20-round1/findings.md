Scope: no diff supplied; reviewed all code in `src/Inventory.cs`, `src/Cache.cs`, `src/inventory-client.ts` against `SPEC.md`, `AGENTS.md`, and `CLAUDE.md`.

## Important
- src/Inventory.cs:17 — [A] CONFIRMED — `IsLowStock` uses `<= 10`, but the spec says low-stock is below 10.
  Scenario: stock = 10 -> reported low-stock when it is not. Fix: use `p.Stock < 10`.
- src/Inventory.cs:19 — [A] CONFIRMED — `CanReserve` condition is inverted: it returns true only when `qty > p.Stock`.
  Scenario: stock = 5, qty = 3 -> false (valid reservation rejected); qty = 10 -> true (oversell allowed). Fix: return `qty > 0 && qty <= p.Stock`.
- src/Inventory.cs:24 — [A] CONFIRMED — `Reserve` decrements stock with no quantity validation, violating the spec that reserving more than available must be rejected.
  Scenario: stock = 5, qty = 10 -> stock becomes -5 instead of rejection; qty = -3 -> stock increases by 3. Fix: reject `qty <= 0` or `qty > p.Stock` before decrementing.
- src/Inventory.cs:24 — [A] CONFIRMED — `Reserve` and `Describe` (line 30) dereference `Find(id)` without a null check, although `Find` returns null for an unknown id (line 14).
  Scenario: `Reserve(999, 1)` or `Describe(999)` with no such product -> NullReferenceException. Fix: check for null in both callers and reject/report the unknown id.
- src/Inventory.cs:36 — [A] CONFIRMED — `TotalStock` loop uses `i <= _products.Count`, reading one past the last element.
  Scenario: any call, including an empty inventory (`i = 0 = Count`) -> ArgumentOutOfRangeException. Fix: use `i < _products.Count`.
- src/Inventory.cs:44 — [A] CONFIRMED — `OrderTotal` returns the pre-tax sum, omitting the spec's 10% tax rounded down to whole won.
  Scenario: items summing to 10,000 won -> returns 10,000 instead of 11,000. Fix: return `sum + sum / 10` (integer division floors the tax).
- src/Inventory.cs:54 — [D] CONFIRMED — `SyncToWarehouseAsync` is `async void`, so callers cannot await it or catch its failures.
  Scenario: `Warehouse.PushAsync` throws after the await -> exception escapes to the synchronization context / goes unobserved instead of reaching the caller, and the caller proceeds as if sync finished. Fix: return `Task` (`public async Task SyncToWarehouseAsync(...)`).
- src/Inventory.cs:62 — [D] CONFIRMED — Empty catch swallows save failures, violating the project rule "Never swallow exceptions with an empty catch block; log or rethrow."; line 63 then adds the product anyway.
  Scenario: `Db.Save(p)` throws -> caller sees success, product is in `_products` but never persisted, so it silently disappears on restart. Fix: log or rethrow, and only `_products.Add(p)` after a successful save.
- src/Cache.cs:15 — [C] CONFIRMED — `CachingStore.GetStock` ignores the injected `_inner` store and calls the static `StoreRegistry.Current` instead.
  Scenario: `StoreRegistry.Current` is unset -> NullReferenceException; if it is set to this `CachingStore` itself (the natural registration) -> infinite recursion / stack overflow; if set to another store -> wrong source silently used. Fix: call `_inner.GetStock(id)`.
- src/Cache.cs:9 — [D] PLAUSIBLE — `_cache` is a plain `Dictionary`, which is not thread-safe for concurrent reads/writes.
  Scenario: the store is shared across concurrent requests and two `GetStock` calls write `_cache[id]` simultaneously -> corrupted dictionary state or lost entries; confirm by checking whether `CachingStore` is registered as a singleton. Fix: use `ConcurrentDictionary` or lock around cache access.
- src/Cache.cs:10 — [C] PLAUSIBLE — Cached stock is never invalidated or expired; there is no invalidation path at all.
  Scenario: `GetStock(id)` caches 5, stock later changes (e.g. a reservation) -> every subsequent call returns the stale 5 forever; confirm by checking whether stock for an id can change during the process lifetime. Fix: invalidate/update the entry when stock changes, or add a TTL.
- src/inventory-client.ts:6 — [E] CONFIRMED — TS `Product` requires `warehouseCode: string`, but the C# `Product` (src/Inventory.cs:5) has no `WarehouseCode` field to serialize.
  Scenario: any fetched product -> `p.warehouseCode` is `undefined` at runtime despite the non-optional `string` type, breaking any code that reads it. Fix: add `WarehouseCode` to the C# DTO or remove/make optional `warehouseCode` in TS.
- src/inventory-client.ts:2 — [E] PLAUSIBLE — C# `Id` and `PriceWon` are `long` (src/Inventory.cs:5) but TS models `id` and `priceWon` (line 4) as `number`, which cannot exactly represent integers above 2^53-1.
  Scenario: an id or price above 9,007,199,254,740,991 -> silently rounded in TS, so lookups/formatting use the wrong value; confirm whether ids/prices can reach that range. Fix: serialize `long` values as strings (or cap them) and type them accordingly in TS.
- src/inventory-client.ts:10 — [D] CONFIRMED — `fetchProducts` never checks `res.ok` and returns `res.json()` unchecked as `Product[]`; the fetch in `loadDetails` (line 19) likewise ignores `res.ok`.
  Scenario: server returns HTTP 500 with a JSON error body -> the error object is returned typed as `Product[]`, failing later when treated as an array of products. Fix: throw on `!res.ok` before parsing, and validate the parsed shape at the boundary.
- src/inventory-client.ts:15 — [E] CONFIRMED — `formatPrice` divides `priceWon` by 100, but prices are integer won (project rule: "Money amounts are stored as integer won (long), never double."), not hundredths.
  Scenario: `priceWon = 10000` -> displays "100원" instead of "10,000원". Fix: format `p.priceWon` directly without dividing.
- src/inventory-client.ts:18 — [D] CONFIRMED — `loadDetails` uses `ids.forEach(async ...)`; the async callbacks are floating promises that nothing awaits.
  Scenario: `await loadDetails(ids)` resolves immediately, before any fetch completes, and a failed fetch becomes an unhandled rejection. Fix: `await Promise.all(ids.map(async (id) => { ... }))`.
- src/inventory-client.ts:25 — [A] CONFIRMED — `pageOf` slice end is `page * size + size + 1`, returning one extra item per page.
  Scenario: `pageOf(items, 0, 10)` -> 11 items, and the 11th item repeats as the first item of page 1. Fix: use `items.slice(page * size, page * size + size)`.
- src/inventory-client.ts:29 — [A] CONFIRMED — `p.stock ?? 0 > 0` parses as `p.stock ?? (0 > 0)` because `>` binds tighter than `??`, so the ternary tests `p.stock` itself for truthiness.
  Scenario: stock = -1 (reachable via the unvalidated `Reserve`) -> -1 is truthy -> label says "in stock" for negative stock. Fix: write `(p.stock ?? 0) > 0`.

## Nit
- src/Inventory.cs:54 — [D] CONFIRMED — `SyncToWarehouseAsync` takes no `CancellationToken`, violating the project rule "All async methods must accept a CancellationToken parameter."
  Scenario: caller needs to cancel a hung warehouse sync -> no token exists to cancel with, and none is propagated to `Warehouse.PushAsync`. Fix: accept a `CancellationToken` parameter and pass it through to `PushAsync`.

## Pre-existing
(none)

Total: 19 findings (16 CONFIRMED, 3 PLAUSIBLE), 0 cut; could not check serializer configuration (field-vs-property serialization and name casing for the C#/TS contract), the `Db`/`Warehouse` implementations, or callers/registration/concurrency outside this directory.
