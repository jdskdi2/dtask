"""Scan docs/adr/ and output the next available ADR number."""
import os, re, sys

adir = sys.argv[1] if len(sys.argv) > 1 else "docs/adr"

if not os.path.isdir(adir):
    print(1)
    sys.exit(0)

max_n = 0
for f in os.listdir(adir):
    m = re.match(r'^(\d{4})-', f)
    if m:
        n = int(m.group(1))
        if n > max_n:
            max_n = n

print(max_n + 1)
