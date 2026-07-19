---
version: alpha
name: dtask-design-system
description: |
  A dark, keyboard-driven terminal task manager built on Ink v7 + React 18, using
  the Ayu Dark palette. Status is conveyed by a small shared symbol vocabulary
  (○ ◐ ●) paired with color — never color alone. This document is the single
  source of truth for tokens, status encoding, layout, and principles.
---

## 1. Overview

dtask is a full-terminal task manager. Every surface is rendered via Ink
components inside a terminal — no HTML/CSS/browser APIs. Visual hierarchy comes
from color, bold weight, whitespace, and a shared symbol vocabulary. The
interface is a strict three-band stack (TabBar / Content / StatusBar); the only
overlay is the Help modal, which replaces the content area.

## 2. Palette (single source of truth for color)

All 21 tokens. Components must reference `{colors.*}` only — never hardcode a hex.

| token | hex | role |
|-------|-----|------|
| primary | `#59C2FF` | focus, active tab, shortcut keys |
| on-primary | `#0A0E14` | text on primary fill |
| secondary | `#D2A6FF` | non-critical accent (reserved) |
| on-secondary | `#0A0E14` | text on secondary fill |
| accent | `#86B300` | success / completed |
| on-accent | `#0A0E14` | text on accent fill |
| warning | `#FFB454` | caution |
| on-warning | `#0A0E14` | text on warning fill |
| danger | `#F07178` | delete confirm, errors |
| on-danger | `#0A0E14` | text on danger fill |
| text | `#B3B1AD` | primary readable text |
| text-muted | `#62656A` | secondary / metadata |
| bg | `#0A0E14` | canvas background |
| bg-panel | `#11151C` | contained panel surface |
| border | `#2A2F3A` | structural lines |
| selected | `#1B2632` | focused item background |
| status-todo | `#62656A` | incomplete state |
| status-in-progress | `#59C2FF` | active state |
| status-done | `#86B300` | completed state |
| help-bg | `#11151C` | help overlay surface |
| search-bg | `#0A0E14` | search prompt surface |

## 3. Status Encoding (single source of truth for shape + color)

Tasks, Milestones, and Risks all encode state through the **same three-phase
vocabulary**. Shape (`phaseSym`) and color (`phaseColor`) derive from one phase
value, then map per domain. This keeps all three domains visually identical
across Dashboard and Explorer.

| phase | symbol | color token | Task | Milestone | Risk |
|-------|--------|-------------|------|-----------|------|
| todo | `○` | `status-todo` | todo | future | open |
| progress | `◐` | `status-in-progress` | in-progress | active | progress |
| done | `●` | `status-done` | done | done | closed |

Symbols: `○` (open) `◐` (in progress) `●` (done) `▼` (expanded) `▶` (collapsed).
Do not introduce new symbols without updating this table.

## 4. Components

Each component references the tokens (§2) and the status encoding (§3); it never
redefines symbols or colors.

- **TabBar** (top, 1 line): inactive `{text}`, active `[bracket]` with
  `{primary}` bg / `{on-primary}` text. Right cluster: `[?] Help` `[Q] Quit`.
- **StatusBar** (bottom, 1 line): keymap hints in `{text-muted}`, separated from
  content by a `{border}` line. Three states: Normal, Search (`search> ` prompt),
  Error (message in `{danger}`).
- **ProjectCard / ProjectDetail**: shows title, milestone list, risk list, task
  list. Milestones/Risks/Tasks use the §3 symbols with their phase colors.
  Milestone format: `{symbol} YYYY-MM-DD: Title`. Risk format:
  `{symbol} Severity: description`.
- **TaskTreeItem**: one row per tree node, `{text}` text, `{selected}` bg when
  focused. Symbol prefix from §3.
- **DetailPanel**: right panel for a selected task. Subtasks use the §3 symbols.
  Edit mode (`e`): bg → `{bg}`, left border → `{primary}`; fields become
  `{text-input}`; save row `[S] Save [Esc] Cancel`.
- **HelpModal**: full content-area overlay (`?`). Keys in `{primary}`, actions
  in `{text}`.
- **TagBadge**: `[tag]` inline text in `{text-muted}`, no background.
- **SearchInput / SearchOverlay**: `search> ` prompt in `{text-muted}`; matched
  items highlighted with `{selected}` bg; projects use `○`, tasks use §3 symbol.

## 5. Layout

Strict three-band vertical stack; never broken:

```
┌─ TabBar (1 line) ───────────────────────────────────┐
│ Content (fills height, scrolls independently)        │
├─ StatusBar (1 line) ───────────────────────────────┤
│ Tab:Switch  ↑↓/jk:Navigate  Space:Status  Enter:Open │
└──────────────────────────────────────────────────────┘
```

- **Dashboard**: optional two columns — project cards (left) + task sections
  (right: In Progress / Upcoming / Done This Week). Collapses to one column
  below 80 columns.
- **Explorer**: two columns — project tree (left) + detail panel (right). Below
  60 columns the detail panel stacks under the tree.

Example (symbols follow §3):

```
┌─ ProjectCards ──────┐ ┌─ Task Sections ───────────────────┐
│ ▼ Web Project       │ │ In Progress (2)                   │
│ ● 07/15 기획        │ │ ◐ 홈페이지 [feature]             │
│ ◐ 07/30 알파        │ │ ◐ 로그인 [bugfix]                │
│ ○ 08/15 베타        │ │ Upcoming (3)                     │
│ ▼ Mobile App        │ │ ○ API 문서 [docs]                │
│ ◐ 08/01 프로토타입  │ │ Done This Week                    │
│ ○ 08/20 출시        │ │ ● 푸터 [feature]                 │
└─────────────────────┘ └──────────────────────────────────┘
```

## 6. Principles

- Use `{primary}` for focus/active/shortcut keys.
- Pair every status with its §3 symbol — never color alone.
- Reference `{colors.*}` only; never hardcode a hex in components.
- Keep the three-band layout; no floating/overlapping UI beyond Help modal.
- Instant re-renders only — no animation.
- Keyboard-only; no mouse/hover.
- `{danger}` is reserved for destructive actions and errors.
- Symbols are a closed vocabulary — extend §3, don't add ad hoc glyphs.
