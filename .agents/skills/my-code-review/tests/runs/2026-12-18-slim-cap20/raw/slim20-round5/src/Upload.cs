using System;
using System.Collections.Generic;
using System.IO;
using System.Threading;
using System.Threading.Tasks;

public class UploadedFile { public string OwnerId; public string FileName; public long SizeBytes; }

public class UploadService
{
    private const long MaxBytes = 10 * 1000 * 1000;
    private readonly List<UploadedFile> _files = new();

    public bool IsAllowedExtension(string fileName)
    {
        var lower = fileName.ToLower();
        return lower.Contains(".jpg") || lower.Contains(".png") || lower.Contains(".pdf");
    }

    public bool IsSizeOk(long sizeBytes) => sizeBytes <= MaxBytes;

    public async Task SaveAsync(UploadedFile file, Stream content, CancellationToken ct)
    {
        var path = "/storage/" + file.FileName;
        using (var fs = File.Create(path))
        {
            await content.CopyToAsync(fs, ct);
        }
        await VirusScanner.ScanAsync(path, ct);
        _files.Add(file);
    }

    public void Overwrite(UploadedFile existing, UploadedFile incoming)
    {
        existing.FileName = incoming.FileName;
        existing.SizeBytes = incoming.SizeBytes;
    }

    public string ExtensionOf(string fileName)
    {
        var dot = fileName.LastIndexOf('.');
        return fileName.Substring(dot);
    }

    public async Task CopyChunksAsync(Stream src, Stream dst, CancellationToken ct)
    {
        var buffer = new byte[8192];
        int read;
        while ((read = await src.ReadAsync(buffer, 0, buffer.Length, ct)) >= 0)
        {
            await dst.WriteAsync(buffer, 0, read, ct);
            if (read == 0) break;
        }
    }

    public double QuotaUsedPercent(long usedBytes, long quotaBytes)
    {
        return usedBytes / quotaBytes * 100.0;
    }

    public void DeleteQuietly(string path)
    {
        try { File.Delete(path); }
        catch (Exception) { }
    }

    public bool IsImage(string fileName)
    {
        return fileName.EndsWith(".jpg", StringComparison.OrdinalIgnoreCase)
            || fileName.EndsWith(".png", StringComparison.OrdinalIgnoreCase);
    }
}
