"""Validate all ADRs for completeness and consistency."""
import os, re, sys

adir = sys.argv[1] if len(sys.argv) > 1 else "docs/adr"

if not os.path.isdir(adir):
    print(f"Directory not found: {adir}")
    sys.exit(1)

issues = []
adrs = {}

for f in sorted(os.listdir(adir)):
    m = re.match(r'^(\d{4})-(.+)\.md$', f)
    if not m or f == "index.md":
        continue

    fpath = os.path.join(adir, f)
    with open(fpath, encoding="utf-8") as fh:
        content = fh.read()

    num = m.group(1)
    adrs[num] = {"file": f, "content": content}
    slug = m.group(2)

    # 1. Frontmatter
    body = content
    if content.startswith("---"):
        parts = content.split("---", 2)
        fm = parts[1]
        if len(parts) > 2:
            body = parts[2]

        # status
        status_match = re.search(r'^status:\s*(.+)$', fm, re.MULTILINE)
        if not status_match:
            issues.append(f"{f}: Missing 'status' in frontmatter")
        else:
            status = status_match.group(1).strip()
            valid_states = ["proposed", "accepted", "rejected", "deprecated", "superseded"]
            base = status.split()[0]
            if base not in valid_states:
                issues.append(f"{f}: Invalid status '{status}'")
            if "superseded by" in status:
                ref_match = re.search(r'ADR-(\d{4})', status)
                if ref_match:
                    ref_num = ref_match.group(1)
                    if ref_num not in adrs:
                        issues.append(f"{f}: supersedes ADR-{ref_num} but target not found")

        # date
        date_match = re.search(r'^date:\s*(\S+)', fm, re.MULTILINE)
        if not date_match:
            issues.append(f"{f}: Missing 'date' in frontmatter")
    else:
        issues.append(f"{f}: Missing YAML frontmatter")

    # 2. Mandatory sections (MADR full)
    mandatory = [
        (r'## Context and Problem Statement\s*\S', "Context and Problem Statement"),
        (r'## Considered Options\s*\S', "Considered Options"),
        (r'## Decision Outcome\s*\S', "Decision Outcome"),
    ]
    for pattern, name in mandatory:
        if not re.search(pattern, body, re.DOTALL):
            issues.append(f"{f}: Missing mandatory section '{name}' (or section is empty)")

    # 3. Weak language
    weak = re.findall(r'\b(might|maybe|possibly|perhaps|i think)\b', content, re.IGNORECASE)
    if weak:
        issues.append(f"{f}: Weak/hedging language found: {', '.join(set(w.lower() for w in weak))}")

    # 4. Filename-title mismatch (soft check)
    title_match = re.search(r'^#\s+(.+)$', content, re.MULTILINE)
    if title_match:
        title = title_match.group(1)
        title_slug = re.sub(r'[^a-zA-Z0-9]+', '-', title.lower()).strip('-')
        if len(title_slug) > 5 and len(slug) > 5:
            if not slug.startswith(title_slug[:5]) and not title_slug.startswith(slug[:5]):
                issues.append(f"{f}: Title '{title}' doesn't match filename slug '{slug}'")

if not issues:
    print("OK: All ADRs pass validation")
else:
    for issue in issues:
        print(f"  {issue}")
    sys.exit(1)
