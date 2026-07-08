"""Update the status field in an ADR's YAML frontmatter."""
import os, re, sys

if len(sys.argv) < 3:
    print("Usage: python adr-status.py <NNNN> <new_status> [--dir <dir>]")
    sys.exit(1)

num = sys.argv[1]
new_status = sys.argv[2]
adir = "docs/adr"

if "--dir" in sys.argv:
    idx = sys.argv.index("--dir")
    adir = sys.argv[idx + 1]

fname = None
for f in os.listdir(adir):
    if f.startswith(f"{num}-"):
        fname = os.path.join(adir, f)
        break

if not fname:
    print(f"ADR {num} not found in {adir}")
    sys.exit(1)

with open(fname, encoding="utf-8") as fh:
    content = fh.read()

if not content.startswith("---"):
    print("No YAML frontmatter found")
    sys.exit(1)

parts = content.split("---", 2)
frontmatter = parts[1]
frontmatter = re.sub(
    r'^status:\s*.*$',
    f'status: {new_status}',
    frontmatter,
    count=1,
    flags=re.MULTILINE,
)
parts[1] = frontmatter

with open(fname, "w", encoding="utf-8") as fh:
    fh.write("---".join(parts))

print(f"ADR {num}: status -> {new_status}")
