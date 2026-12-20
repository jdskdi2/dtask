using System.Threading;
using System.Threading.Tasks;

public interface IGateway { Task ChargeAsync(Payment p, CancellationToken ct); }
public class RealGateway : IGateway
{
    public Task ChargeAsync(Payment p, CancellationToken ct) => Bank.ChargeAsync(p, ct);
}
public class LoggingGateway : IGateway
{
    private readonly IGateway _inner;
    public LoggingGateway(IGateway inner) { _inner = inner; }
    public async Task ChargeAsync(Payment p, CancellationToken ct)
    {
        Log.Write("charging " + p.Id);
        await GatewayRegistry.Current.ChargeAsync(p, ct);
    }
}
public static class GatewayRegistry { public static IGateway Current; }
