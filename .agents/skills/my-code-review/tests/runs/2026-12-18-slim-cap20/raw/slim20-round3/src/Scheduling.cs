using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

public class Booking { public long Id; public DateTime StartUtc; public DateTime EndUtc; public string OrganizerEmail; public long PriceWon; }

public class Scheduler
{
    private readonly List<Booking> _bookings = new();

    public bool Overlaps(Booking a, Booking b)
    {
        return a.StartUtc <= b.EndUtc && b.StartUtc <= a.EndUtc;
    }

    public bool HasConflict(Booking candidate)
    {
        foreach (var b in _bookings) if (Overlaps(candidate, b)) return true;
        return false;
    }

    public bool FullRefund(Booking b)
    {
        return b.StartUtc - DateTime.Now > TimeSpan.FromHours(24);
    }

    public List<Booking> WeeklySeries(Booking first)
    {
        var list = new List<Booking>();
        for (int i = 0; i < 3; i++)
        {
            list.Add(new Booking { StartUtc = first.StartUtc.AddDays(7 * i), EndUtc = first.EndUtc.AddDays(7 * i) });
        }
        return list;
    }

    public string OrganizerDomain(Booking b)
    {
        var at = b.OrganizerEmail.IndexOf('@');
        return b.OrganizerEmail.Substring(at + 1);
    }

    public void Book(Booking b)
    {
        if (b.EndUtc < b.StartUtc) throw new ArgumentException("end before start");
        _bookings.Add(b);
    }

    public async Task NotifyAsync(Booking b, CancellationToken ct)
    {
        var task = Mailer.SendAsync(b.OrganizerEmail, ct);
        task.Wait();
        await Task.CompletedTask;
    }

    public double TotalPriceDollars(List<Booking> bookings)
    {
        double sum = 0;
        foreach (var b in bookings) sum += b.PriceWon;
        return sum;
    }

    public void SaveQuietly(Booking b)
    {
        try { Db.Save(b); }
        catch (Exception) { }
    }
}
