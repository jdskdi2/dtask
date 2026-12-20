using System.Collections.Generic;

public interface IInventoryStore { int GetStock(long id); }
public class DbStore : IInventoryStore { public int GetStock(long id) => Db.ReadStock(id); }

public class CachingStore : IInventoryStore
{
    private readonly IInventoryStore _inner;
    private readonly Dictionary<long, int> _cache = new();
    public CachingStore(IInventoryStore inner) { _inner = inner; }

    public int GetStock(long id)
    {
        if (_cache.TryGetValue(id, out var v)) return v;
        var value = StoreRegistry.Current.GetStock(id);
        _cache[id] = value;
        return value;
    }
}
public static class StoreRegistry { public static IInventoryStore Current; }
