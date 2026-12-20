# Project rules
- All async methods must accept a CancellationToken parameter.
- Never swallow exceptions with an empty catch block; log or rethrow.
- Money amounts are stored as integer won (long), never double.
- Use DateTime.UtcNow for timestamps, never DateTime.Now.
