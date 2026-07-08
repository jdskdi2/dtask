"""Parse all ADRs in docs/adr/ and regenerate index.md."""
import os, re, sys

adir = sys.argv[1] if len(sys.argv) > 1 else "docs/adr"
index_path = os.path.join(adir, "index.md")

if not os.path.isdir(adir):
    print(f"Directory not found: {adir}")
    sys.exit(1)

adrs = []
for f in sorted(os.listdir(adir)):
    m = re.match(r'^(\d{4})-(.+)\.md$', f)
    if not m:
        continue
    fpath = os.path.join(adir, f)
    with open(fpath, encoding="utf-8") as fh:
        content = fh.read()

    num = m.group(1)
    title = m.group(2).replace("-", " ").title()

    title_match = re.search(r'^#\s+(.+)$', content, re.MULTILINE)
    if title_match:
        title = title_match.group(1)

    status = "unknown"
    date = ""

    if content.startswith("---"):
        parts = content.split("---", 2)
        if len(parts) >= 2:
            for line in parts[1].strip().split("\n"):
                if line.startswith("status:"):
                    status = line.split(":", 1)[1].strip()
                elif line.startswith("date:"):
                    date = line.split(":", 1)[1].strip()

    adrs.append((num, title, status, date, f))

lines = [
    "# Architecture Decision Records",
    "",
    "| # | Title | Status | Date |",
    "|---|-------|--------|------|",
]
for num, title_raw, status, date, fname in adrs:
    lines.append(f"| {num} | [{title_raw}]({fname}) | {status} | {date} |")
lines.append("")

with open(index_path, "w", encoding="utf-8") as fh:
    fh.write("\n".join(lines))

print(f"OK: {len(adrs)} ADRs indexed -> {index_path}")
