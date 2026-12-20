using System;
using System.Collections.Generic;

public interface ICalendar { List<Booking> List(DateTime day); }
public class DbCalendar : ICalendar { public List<Booking> List(DateTime day) => Db.ListBookings(day); }

public class CachedCalendar : ICalendar
{
    private readonly ICalendar _inner;
    private List<Booking> _cached;
    public CachedCalendar(ICalendar inner) { _inner = inner; }
    public List<Booking> List(DateTime day)
    {
        if (_cached != null) return _cached;
        _cached = CalendarRegistry.Current.List(day);
        return _cached;
    }
}
public static class CalendarRegistry { public static ICalendar Current; }
