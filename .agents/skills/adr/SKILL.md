---
name: adr
description: >
  Create, manage, and review Architectural Decision Records (ADRs).
  Use this skill when the user wants to document an architectural or design decision,
  record a decision rationale, write an ADR, review existing ADRs,
  update the ADR index, change ADR status, list ADRs,
  or convert a design discussion into a formal decision record.
  Also trigger when the user mentions "ADR", "architectural decision",
  "decision record", "trade-off analysis",
  "design decision documentation", "아키텍처 결정", "결정 기록".
  This skill always takes priority over generic documentation writing.
---

# ADR (Architectural Decision Records) Skill

Store ADRs in `docs/adr/` as `NNNN-title-with-dashes.md` (4-digit zero-padded).

## Scripts

All scripts live in `scripts/` relative to this skill file. Run them from the project root.

| Script | When to use |
|--------|------------|
| `adr-next-number.py <dir>` | Before creating a new ADR — get the next number |
| `adr-index.py <dir>` | After creating/updating/deleting an ADR — regenerate index.md |
| `adr-status.py <NNNN> <status> --dir <dir>` | Change an ADR's status in frontmatter |
| `adr-validate.py <dir>` | During review — check all ADRs for issues |

## Templates

Located in `templates/`. Read the template file before using it — don't try to memorize it.

| Template | When to use |
|----------|------------|
| `madr-full.md` | **Default.** Complex decisions with multiple options and trade-offs |
| `madr-minimal.md` | Simple decisions with few options, lightweight docs |
| `nygard.md` | Quick notes, decisions where speed matters more than depth |

## Workflows

### 1. Create — Write a new ADR

Interactive by default. The skill's value is ensuring completeness — don't generate content the user hasn't provided.

Steps:
1. Run `adr-next-number.py` to get the next number.
2. Ask which template to use (default: MADR full). If unsure, check the decision complexity.
3. Read the chosen template from `templates/` so you know which sections to fill.
4. **Map, don't invent.** Take what the user already said and fit it into the template sections. Then ask for only the missing mandatory sections. For MADR full: Context, Decision Drivers, Considered Options, Decision Outcome with Consequences are mandatory.
   - *Good*: "Context를 좀 더 구체적으로 설명해줄래? 어떤 프로젝트고 무슨 문제를 해결하려는거야?"
   - *Good*: "다른 고려했던 옵션이 있었어?"
   - *Good*: "이 결정의 예상되는 좋은 점과 나쁜 점은?"
   - *Bad*: AI가 Decision Drivers를 임의로 3개 만들어서 채우기
5. The `status` field must be one of: `proposed`, `accepted`, `rejected`, `deprecated`, `superseded by ADR-NNNN`. Default: `proposed`.
6. The `date` field must be today's date in `YYYY-MM-DD` format.
7. Name the file: `{NNNN}-{slug}.md` where slug is the title converted to kebab-case (lowercase, hyphens for spaces, strip special chars).
8. Write the ADR to `docs/adr/{filename}`.
9. Run `adr-index.py` to update `docs/adr/index.md`.

**Auto-fill only when:** the user explicitly says "just write it", "알아서 해줘", "그냥 작성해줘", or equivalent. Even then, mark auto-filled sections with `[TODO: review and confirm]` so the user knows what to verify.

### 2. Generate — Convert discussion to ADR

Use when the user provides: a PR comment thread, Slack discussion, meeting notes, or code review comments.

Steps:
1. Identify the key architectural decision being discussed.
2. Extract:
   - **Context**: What problem were they trying to solve? What forces were in play?
   - **Considered Options**: What alternatives were mentioned?
   - **Decision**: What did they ultimately choose?
   - **Drivers**: What quality attributes or constraints drove the choice?
   - **Consequences**: What trade-offs were acknowledged?
3. Run `adr-next-number.py` for the next number.
4. Default to MADR full template. Fill sections from extracted information.
5. If any section has insufficient information, clearly mark it as `[TODO: ...]` so the user knows what to complete.
6. Write the ADR file and run `adr-index.py`.

### 3. Manage — List, update status, maintain index

**List**: Read `docs/adr/index.md` and display the markdown table. If it doesn't exist, run `adr-index.py` first.

**Update status**: Run `adr-status.py <NNNN> <new_status> --dir docs/adr`, then run `adr-index.py`. Valid transitions:
- proposed → accepted | rejected
- accepted → deprecated
- deprecated → superseded by ADR-NNNN

**Supersede**: Update the old ADR's status to `superseded by ADR-NNNN`. In the new ADR, add `supersedes: ADR-NNNN` in the frontmatter.

### 4. Review — Analyze existing ADRs

Steps:
1. Run `adr-validate.py` for automated checks
2. Read the flagged ADRs and check:
   - **Completeness**: Are mandatory sections filled? Or just placeholders like `{...}`?
   - **Clarity**: Does it use active voice ("We will") instead of hedging ("might", "maybe")?
   - **Consistency**: Do superseded links point to existing ADRs? Does the index match reality?
   - **Traceability**: Are related ADRs cross-referenced?
3. Present findings with specific suggestions. Don't just say "improve this" — show the problem and a fix.

## Writing Guidelines

Always write ADRs as if talking to a future developer who wasn't in the room. This means:
- **Active voice**: "We will use PostgreSQL" not "PostgreSQL was chosen"
- **Complete sentences**: Paragraphs, not sentence fragments (bullets OK for lists)
- **Value-neutral context**: Describe forces without judgment
- **Full trade-offs**: List both good and bad consequences. A decision with only positive consequences looks like it wasn't thought through
- **One decision per ADR**: If you find yourself documenting two decisions, split them

## index.md Format

The index is auto-generated YAML+markdown table. Do NOT manually edit it — always use `adr-index.py`.
