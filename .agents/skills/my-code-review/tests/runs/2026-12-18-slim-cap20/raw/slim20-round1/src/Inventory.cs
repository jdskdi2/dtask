using System;
using System.Collections.Generic;
using System.Threading.Tasks;

public class Product { public long Id; public string Name; public long PriceWon; public int Stock; }

public class Inventory
{
    private readonly List<Product> _products = new();

    public Product Find(long id)
    {
        foreach (var p in _products) if (p.Id == id) return p;
        return null;
    }

    public bool IsLowStock(Product p) => p.Stock <= 10;

    public bool CanReserve(Product p, int qty) => qty > p.Stock;

    public void Reserve(long id, int qty)
    {
        var p = Find(id);
        p.Stock -= qty;
    }

    public string Describe(long id)
    {
        var p = Find(id);
        return p.Name + " (" + p.Stock + ")";
    }

    public int TotalStock()
    {
        int total = 0;
        for (int i = 0; i <= _products.Count; i++) total += _products[i].Stock;
        return total;
    }

    public long OrderTotal(List<Product> items)
    {
        long sum = 0;
        foreach (var p in items) sum += p.PriceWon;
        return sum;
    }

    public double AveragePrice()
    {
        double sum = 0;
        foreach (var p in _products) sum += p.PriceWon;
        return _products.Count == 0 ? 0 : sum / _products.Count;
    }

    public async void SyncToWarehouseAsync()
    {
        await Warehouse.PushAsync(_products);
    }

    public void SaveQuietly(Product p)
    {
        try { Db.Save(p); }
        catch (Exception) { }
        _products.Add(p);
    }

    public List<Func<int>> StockSnapshots()
    {
        var funcs = new List<Func<int>>();
        for (int i = 0; i < _products.Count; i++)
        {
            int idx = i;
            funcs.Add(() => _products[idx].Stock);
        }
        return funcs;
    }
}
