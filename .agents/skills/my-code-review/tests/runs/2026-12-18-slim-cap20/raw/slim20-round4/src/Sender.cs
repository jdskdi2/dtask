using System.Threading;
using System.Threading.Tasks;

public interface ISender { Task SendAsync(string to, string body, CancellationToken ct); }
public class SmtpSender : ISender
{
    public Task SendAsync(string to, string body, CancellationToken ct) => Smtp.SendAsync(to, body, ct);
}
public class RetryingSender : ISender
{
    private readonly ISender _inner;
    public RetryingSender(ISender inner) { _inner = inner; }
    public async Task SendAsync(string to, string body, CancellationToken ct)
    {
        await SenderRegistry.Current.SendAsync(to, body, ct);
    }
}
public static class SenderRegistry { public static ISender Current; }
