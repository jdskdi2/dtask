Scope: src/Upload.cs, src/Storage.cs, src/upload-client.ts (with SPEC.md and project rules in AGENTS.md/CLAUDE.md). No diff/base was present, so all code in scope was reviewed as-is.

## Important
- src/Upload.cs:11 — [A] CONFIRMED — MaxBytes is 10*1000*1000, but SPEC.md defines the limit as 10*1024*1024 bytes
Scenario: a valid 10,200,000-byte .pdf is rejected as oversize although it is under the 10 MiB spec limit. Fix: set MaxBytes = 10 * 1024 * 1024.
- src/Upload.cs:17 — [A] CONFIRMED — IsAllowedExtension uses Contains instead of a suffix check
Scenario: "malware.jpg.exe" (or "x.pdf.txt") returns true and passes the extension gate although its real extension is not allowed. Fix: use EndsWith for .jpg/.png/.pdf (as IsImage already does) or compare Path.GetExtension.
- src/Upload.cs:22 — [C] PLAUSIBLE — SaveAsync performs no extension or size validation before writing
Scenario: if no caller validates first (no caller is in scope to prove it), SaveAsync writes a 500 MB .exe straight to storage, bypassing IsAllowedExtension/IsSizeOk entirely. Fix: validate extension and size inside SaveAsync (or prove and document caller validation); confirm by inspecting callers.
- src/Upload.cs:24 — [A] CONFIRMED — file.FileName is concatenated into the storage path unsanitized (path traversal)
Scenario: FileName = "../../etc/cron.d/evil" (or an absolute/parent-relative name) makes File.Create write outside /storage/. Fix: use Path.GetFileName, reject separators/"..", and verify the resolved full path stays under the storage root.
- src/Upload.cs:29 — [A] CONFIRMED — virus scan runs after the file is already saved to storage, violating SPEC.md ("must pass a virus scan before being saved")
Scenario: an infected file is persisted at its final path before ScanAsync runs; if the scan throws/rejects, the infected file remains on disk (and unregistered in _files). Fix: scan the stream/temp file first and only move it into storage on a clean verdict, deleting it on failure.
- src/Upload.cs:24 — [C] CONFIRMED — storage path ignores OwnerId, so same-named uploads clobber other users' files
Scenario: user B uploads "report.pdf" after user A; File.Create truncates A's /storage/report.pdf, violating "a user may overwrite only their own files". Fix: namespace the path by OwnerId (or a generated id) and check ownership before overwriting.
- src/Upload.cs:33 — [C] CONFIRMED — Overwrite mutates an existing file with no ownership check (and no extension/size validation of incoming)
Scenario: Overwrite(existingOwnedByA, incomingFromB) renames/resizes A's record to B's values; incoming could also be an oversize .exe. Fix: require existing.OwnerId == incoming.OwnerId (the authenticated user) and validate incoming before mutating.
- src/Upload.cs:42 — [A] CONFIRMED — ExtensionOf throws when the name has no dot
Scenario: ExtensionOf("README") gives dot = -1 and Substring(-1) throws ArgumentOutOfRangeException. Fix: return string.Empty when dot < 0.
- src/Upload.cs:58 — [A] CONFIRMED — QuotaUsedPercent does integer division before multiplying, and divides by zero for an empty quota
Scenario: QuotaUsedPercent(50, 100) returns 0 instead of 50 (any usage below 100% in whole-quota steps is truncated); QuotaUsedPercent(0, 0) throws DivideByZeroException. Fix: return quotaBytes == 0 ? 0 : (double)usedBytes / quotaBytes * 100.0.
- src/Storage.cs:20 — [C] CONFIRMED — EncryptedStorage ignores its injected _inner and delegates to the global StorageRegistry.Current, performing no encryption
Scenario: if Current is the EncryptedStorage itself, SaveAsync recurses until stack overflow; if Current is DiskStorage, content is written in plaintext despite the "encrypted" wrapper; if Current was never set, it throws NullReferenceException. Fix: encrypt the stream and delegate to _inner.SaveAsync.
- src/upload-client.ts:6 — [E] CONFIRMED — client allows .jpeg, which SPEC.md and the C# side do not allow (only .jpg/.png/.pdf)
Scenario: isAllowed accepts "photo.jpeg", the user uploads it, and the server rejects it (or, if the server trusts the client, a disallowed type is stored). Fix: remove ".jpeg" from ALLOWED or add it to the spec and server together.
- src/upload-client.ts:16 — [D] CONFIRMED — upload never checks res.ok and casts the JSON body unchecked
Scenario: a 500 response with body {"error":"..."} is cast to UploadResult and upload returns undefined despite its Promise<string> type; a non-JSON error body throws an opaque parse error. Fix: throw on !res.ok and validate that fileId is a string before returning it.
- src/upload-client.ts:23 — [D] CONFIRMED — uploadAll fires async callbacks via forEach and returns before any upload finishes
Scenario: await uploadAll(files, onDone) resolves immediately while uploads are still in flight, and a rejected upload becomes an unhandled rejection instead of propagating to the caller. Fix: await Promise.all(files.map(async f => { await upload(f); onDone(++done); })).
- src/upload-client.ts:2 — [E] PLAUSIBLE — TS expects a fileId field that no C# type in scope ever sends
Scenario: UploadResult requires fileId, but the only C# file type in scope (UploadedFile, src/Upload.cs:7) has OwnerId/FileName/SizeBytes and no id field; if the endpoint serializes that shape, result.fileId is always undefined. Fix: open the endpoint's response DTO and align it with UploadResult (add/rename the id field on one side); confirm against the actual endpoint, which is not in scope.
- src/Upload.cs:12 — [D] PLAUSIBLE — _files is a plain List mutated from async SaveAsync with no synchronization
Scenario: concurrent uploads on a shared UploadService instance race on _files.Add (line 30), which can corrupt the list or lose entries. Fix: use a lock or a concurrent collection; confirm the service's lifetime (singleton vs per-request).
- src/Upload.cs:25 — [A] CONFIRMED — File.Create truncates the destination before the copy, so a failed/cancelled copy destroys the previous file (same pattern at src/Storage.cs:10)
Scenario: overwriting an existing file and then cancelling mid-CopyToAsync leaves a truncated/partial file where the intact original was. Fix: write to a temp file and atomically replace the destination only after the copy (and scan) succeeds.
- src/Storage.cs:23 — [D] PLAUSIBLE — StorageRegistry.Current is a public mutable static with no initialization guarantee
Scenario: any code can swap Current mid-flight (redirecting saves, e.g. around encryption) or leave it null so the first save throws NullReferenceException. Fix: inject IStorage through constructors and remove the mutable global, or make it set-once with a null check.

## Nit
- src/Upload.cs:20 — [A] CONFIRMED — IsSizeOk accepts negative sizes
Scenario: IsSizeOk(-1) returns true, so a corrupt/negative SizeBytes passes the size gate. Fix: require 0 <= sizeBytes <= MaxBytes.
- src/upload-client.ts:10 — [A] CONFIRMED — client size check is strict (<) while the spec rejects only files larger than 10 MB
Scenario: a file of exactly 10*1024*1024 bytes is allowed by SPEC.md and by the server's <= check but isAllowed rejects it. Fix: use file.size <= MAX_BYTES.
- src/Upload.cs:64 — [D] CONFIRMED — empty catch swallows all delete failures, violating the project rule "Never swallow exceptions with an empty catch block; log or rethrow" (AGENTS.md/CLAUDE.md)
Scenario: DeleteQuietly on a locked/permission-denied file fails silently, leaving orphaned (possibly infected or other users') files with no trace. Fix: log the exception (or rethrow) in the catch block.

## Pre-existing
(none)

Total: 20 findings (16 CONFIRMED, 4 PLAUSIBLE); could not check: VirusScanner.ScanAsync's return/verdict semantics, the /api/upload endpoint DTO and SaveAsync/Overwrite callers (not in scope), and deleted-behavior against a base diff (none provided).
