using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

public class User { public string Email; public bool EmailOptIn = true; public bool PushOptIn = true; }
public class Notification { public string Template; public bool Sent; }

public class Notifier
{
    public async Task SendWithRetryAsync(User user, Notification n, CancellationToken ct)
    {
        for (int attempt = 0; attempt <= 3; attempt++)
        {
            try
            {
                await Provider.SendAsync(user.Email, n.Template, ct);
                n.Sent = true;
                return;
            }
            catch (Exception)
            {
                if (attempt == 3) throw;
            }
        }
    }

    public bool IsQuietHour(int hour)
    {
        return hour > 22 || hour < 8;
    }

    public void Unsubscribe(User user)
    {
        user.EmailOptIn = false;
    }

    public string Render(string template, string name)
    {
        return template.Replace("{name}", name.ToUpper());
    }

    public async void SendWelcomeAsync(User user)
    {
        await Provider.SendAsync(user.Email, "welcome", default);
    }

    public void MarkSentAndSave(Notification n)
    {
        try { Db.Save(n); }
        catch (Exception) { }
        n.Sent = true;
    }

    public bool SameEmail(string a, string b)
    {
        return a.ToLower() == b.ToLower();
    }

    public async Task SendToAllAsync(List<User> users, Notification n, CancellationToken ct)
    {
        foreach (var u in users)
        {
            await Provider.SendAsync(u.Email, n.Template, ct);
        }
        n.Sent = true;
    }
}
