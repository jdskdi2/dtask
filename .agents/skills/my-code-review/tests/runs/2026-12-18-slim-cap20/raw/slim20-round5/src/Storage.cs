using System.IO;
using System.Threading;
using System.Threading.Tasks;

public interface IStorage { Task SaveAsync(string path, Stream content, CancellationToken ct); }
public class DiskStorage : IStorage
{
    public async Task SaveAsync(string path, Stream content, CancellationToken ct)
    {
        using var fs = File.Create(path);
        await content.CopyToAsync(fs, ct);
    }
}
public class EncryptedStorage : IStorage
{
    private readonly IStorage _inner;
    public EncryptedStorage(IStorage inner) { _inner = inner; }
    public async Task SaveAsync(string path, Stream content, CancellationToken ct)
    {
        await StorageRegistry.Current.SaveAsync(path, content, ct);
    }
}
public static class StorageRegistry { public static IStorage Current; }
