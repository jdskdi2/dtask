---
version: alpha
name: dtask-design-system
description: |
  A dark, bright-toned terminal UI for a keyboard-driven task manager, built on the Ayu Dark palette. Every surface lives on a deep navy (`{colors.bg}`) canvas with saturated Ayu accents reserved for semantic states — blue for active/focus, green for completion, magenta for accent, orange for warning, red for danger. The interface is strictly horizontal three-band (TabBar / Content / StatusBar) with no overlapping layers or modals beyond the Help overlay. All interactive elements respond to keyboard focus, not hover. Status is communicated through a small set of typographic symbols (`✓ ● ○ ▼ ▶`) rather than color alone, ensuring readability on any terminal background.

colors:
  primary: "#59C2FF"
  on-primary: "#0A0E14"
  secondary: "#D2A6FF"
  on-secondary: "#0A0E14"
  accent: "#86B300"
  on-accent: "#0A0E14"
  warning: "#FFB454"
  on-warning: "#0A0E14"
  danger: "#F07178"
  on-danger: "#0A0E14"
  text: "#B3B1AD"
  text-muted: "#62656A"
  bg: "#0A0E14"
  bg-panel: "#11151C"
  border: "#2A2F3A"
  selected: "#1B2632"
  status-todo: "#62656A"
  status-in-progress: "#59C2FF"
  status-done: "#86B300"
  help-bg: "#11151C"
  search-bg: "#0A0E14"

typography:
  title:
    bold: true
    color: "{colors.text}"
  heading:
    bold: true
    color: "{colors.text}"
  body:
    bold: false
    color: "{colors.text}"
  body-muted:
    bold: false
    color: "{colors.text-muted}"
  status-todo-text:
    bold: false
    color: "{colors.status-todo}"
  status-in-progress-text:
    bold: false
    color: "{colors.status-in-progress}"
  status-done-text:
    bold: false
    color: "{colors.status-done}"

spacing:
  xs: 1
  sm: 2
  md: 3
  lg: 4

components:
  tab-bar:
    background: "{colors.bg}"
    text-color: "{colors.text}"
    active-tab-bg: "{colors.primary}"
    active-tab-text: "{colors.on-primary}"
    height: 1
  status-bar:
    background: "{colors.bg}"
    text-color: "{colors.text-muted}"
    border-top-color: "{colors.border}"
    height: 1
  status-badge-todo:
    symbol: "○"
    color: "{colors.status-todo}"
  status-badge-in-progress:
    symbol: "●"
    color: "{colors.status-in-progress}"
  status-badge-done:
    symbol: "✓"
    color: "{colors.status-done}"
  milestone-done:
    symbol: "✓"
    color: "{colors.status-done}"
  milestone-active:
    symbol: "●"
    color: "{colors.status-in-progress}"
  milestone-future:
    symbol: "○"
    color: "{colors.text-muted}"
  folder-expanded:
    symbol: "▼"
    color: "{colors.text}"
  folder-collapsed:
    symbol: "▶"
    color: "{colors.text}"
  project-card:
    background: "{colors.bg-panel}"
    border-color: "{colors.border}"
    title-color: "{colors.text}"
    selected-bg: "{colors.selected}"
  task-tree-item:
    text-color: "{colors.text}"
    selected-bg: "{colors.selected}"
    indent-unit: 2
  detail-panel:
    background: "{colors.bg-panel}"
    border-color: "{colors.border}"
    title-color: "{colors.text}"
    body-color: "{colors.text}"
    edit-mode-bg: "{colors.bg}"
    edit-mode-border: "{colors.primary}"
  help-modal:
    background: "{colors.help-bg}"
    border-color: "{colors.border}"
    text-color: "{colors.text}"
    key-color: "{colors.primary}"
  search-input:
    background: "{colors.search-bg}"
    text-color: "{colors.text}"
    placeholder-color: "{colors.text-muted}"
  tag-badge:
    background: "{colors.bg}"
    text-color: "{colors.text-muted}"
    border-color: "{colors.border}"
  text-input:
    background: "{colors.bg}"
    text-color: "{colors.text}"
    cursor-color: "{colors.text}"
    placeholder-color: "{colors.text-muted}"
  search-highlight:
    background: "{colors.selected}"
    text-color: "{colors.text}"
  status-bar-normal:
    text-color: "{colors.text-muted}"
  status-bar-search:
    text-color: "{colors.text}"
    prompt-color: "{colors.text-muted}"
  status-bar-error:
    text-color: "{colors.danger}"
  section-header:
    text-color: "{colors.text-muted}"
    bold: true
  divider:
    color: "{colors.border}"
    style: "─"
---

## Overview

dtask is a full-terminal task manager built with Ink v7 + React 18. Every pixel is rendered via React components inside a terminal emulator — there are no HTML, no CSS, no browser APIs. The design language reflects this constraint: no gradients, no shadows, no rounded corners beyond what the terminal's character grid naturally provides. Instead, visual hierarchy comes from color, whitespace, bold text, and a small vocabulary of typographic symbols.

The entire interface is a three-band vertical stack:
1. **TabBar** (top) — view switcher with active tab highlight
2. **Content** (middle) — Dashboard or Explorer view, fills remaining height
3. **StatusBar** (bottom) — keymap hints and search prompt

There are two views (Dashboard / Explorer) toggled by Tab key. Each is a separate React component mounted independently. No overlapping windows, no floating panels — the only exception is the Help overlay, which replaces the content area temporarily.

## Color Philosophy

Twenty-one tokens form the entire palette: 14 functional colors, 5 `on-*` contrast variants, and 2 surface helpers (`help-bg`, `search-bg`). They are divided into four functional groups (the 14 functional colors):

### Semantic Accents (saturated — use sparingly)
- **Primary** (`{colors.primary}` — `#59C2FF`): focus indicator, active tab, keyboard shortcut labels in Help. This is the most common accent.
- **Secondary** (`{colors.secondary}` — `#D2A6FF`): reserved for non-critical accent elements. Use when primary is already occupied.
- **Accent** (`{colors.accent}` — `#86B300`): success states, completed milestones, "done" task badges.
- **Warning** (`{colors.warning}` — `#FFB454`): caution states, attention-requiring elements.
- **Danger** (`{colors.danger}` — `#F07178`): destructive actions (delete confirmations), error messages.

These five accents should never appear as background fills for large areas. They exist for highlights, badges, borders, and single-character symbols. Text placed on any accent fill uses `{colors.on-primary}` (`#0A0E14`) for contrast.

### Surface (the canvas)
- **Background** (`{colors.bg}` — `#0A0E14`): the default surface for every view. The entire terminal is this color except where panels sit on top.
- **Panel** (`{colors.bg-panel}` — `#11151C`): slightly lighter surface used for project cards, detail panel, and any contained area that needs visual separation from the main background.
- **Selected** (`{colors.selected}` — `#1B2632`): a deep blue highlight applied to the currently focused tree item or card. It is the only "selection" color in the system.

### Borders & Lines
- **Border** (`{colors.border}` — `#2A2F3A`): a muted slate used for all structural lines — panel borders, section dividers, tree indentation guides.

### Text
- **Text** (`{colors.text}` — `#B3B1AD`): light gray-base for all readable content. This is the primary text color — headings, descriptions, task titles, key labels.
- **Text Muted** (`{colors.text-muted}` — `#62656A`): dimmed gray for secondary information — timestamps, section headers (e.g., "In Progress (2)"), status bar hints, placeholder text.

### Task Status Colors (convey meaning independent of symbol)
These three colors back the status symbols AND the status text, reinforcing the state through redundant encoding (symbol + color):
- **Status Todo** (`{colors.status-todo}` — `#62656A`): dimmed gray for incomplete tasks. Appears on the `○` symbol and status label.
- **Status In Progress** (`{colors.status-in-progress}` — `#59C2FF`): bright blue for active tasks. Appears on the `●` symbol and status label.
- **Status Done** (`{colors.status-done}` — `#86B300`): green for completed tasks. Appears on the `✓` symbol and status label.

## Typography Rules

Unlike web design systems, dtask has a single monospace font (the terminal's default). Visual hierarchy comes entirely from **bold weight** and **color**, not font size or family.

| Token | Weight | Color | Use |
|-------|--------|-------|-----|
| `{typography.title}` | bold | `{colors.text}` | Task titles, project names, modal headings |
| `{typography.heading}` | bold | `{colors.text}` | Section headers (but muted color, not this token) |
| `{typography.body}` | normal | `{colors.text}` | Descriptions, task body, all readable content |
| `{typography.body-muted}` | normal | `{colors.text-muted}` | Timestamps, metadata, placeholder text |
| `{typography.status-todo-text}` | normal | `{colors.status-todo}` | "todo" label |
| `{typography.status-in-progress-text}` | normal | `{colors.status-in-progress}` | "in-progress" label |
| `{typography.status-done-text}` | normal | `{colors.status-done}` | "done" label |

**Principles:**
- Bold means "this is a title or heading." Every bold line should be scannable as a content anchor.
- Normal weight is for everything else. Do not use bold for emphasis inside body text — use `{colors.primary}` for that.
- Status labels use their status color as the text color. This reinforces the symbol + badge encoding.
- There is no italic, no underline, no strikethrough in the TUI. If you need to distinguish something, use color or brackets.

## Component Design

All components are Ink `<Box>`, `<Text>`, and `<Newline>` compositions. There are no third-party UI components. Every component below is built from these primitives.

### TabBar
`{component.tab-bar}` is a single-row horizontal strip at the top of the terminal. It shows clickable (keyboard-accessible) tab labels and the quit/help hints right-aligned.

- Active tab: `{component.tab-bar.active-tab-bg}` background, `{component.tab-bar.active-tab-text}` text, wrapped in `[brackets]`
- Inactive tab: plain `{component.tab-bar.text-color}` text
- Right cluster: `[?] Help` and `[Q] Quit` in `{component.status-bar.text-color}`

### StatusBar
`{component.status-bar}` is a single-row strip at the bottom, separated from content by `{component.status-bar.border-top-color}` line. It displays a condensed keymap legend for the current context.

Content pattern: `Tab:Switch  ↑↓/jk:Navigate  Space:Status  Enter:Open  r:Refresh  /:Search`

When search is active, the top bar (TabBar position) is replaced by a `search> ` prompt and the input character shows inline; the content area continues to show live-filtered results.

### StatusBadge
Three variants, each a single character + optional text label:
- `{component.status-badge-todo}` — dimmed gray `○` for todo
- `{component.status-badge-in-progress}` — light blue `●` for in-progress
- `{component.status-badge-done}` — light green `✓` for done

The symbol always precedes the title. Example: `○ 홈페이지 [feature]`

### Milestone Symbols
- `{component.milestone-done}` — `✓` for completed milestones
- `{component.milestone-active}` — `●` for the current/active milestone
- `{component.milestone-future}` — `○` for future milestones

Format: `{symbol} YYYY-MM-DD: Title`

### Folder Icons
- `{component.folder-expanded}` — `▼` prefixing an expanded project node
- `{component.folder-collapsed}` — `▶` prefixing a collapsed project node

### ProjectCard (Dashboard)
A bordered box displaying a project's title, milestone timeline, and a compact task count. Used inside the Dashboard's project section.

- Default: `{component.project-card.background}` with `{component.project-card.border-color}` border
- Selected/focused: background becomes `{component.project-card.selected-bg}`
- Title: `{component.project-card.title-color}` bold
- Milestones listed inline with their symbols, one per line

### TaskTreeItem (Explorer tree)
A single-row entry in the project tree. Indentation level is `{component.task-tree-item.indent-unit}` spaces per depth level.

- Default: `{component.task-tree-item.text-color}` text
- Selected: entire row background becomes `{component.task-tree-item.selected-bg}`
- Subtasks are indented under their parent with no additional connector lines

### DetailPanel (Explorer detail)
The right panel in Explorer view, displays the selected task's full content.

**Read mode:** `{component.detail-panel.background}` with `{component.detail-panel.border-color}` left border. Content is static text in `body` / `body-muted` typography. Subtasks, when present, use the same status vocabulary (`○` todo, `●` in-progress, `✓` done) so the symbol language stays consistent across the app.

**Edit mode** (toggled by `e`):
- Background shifts to `{component.detail-panel.edit-mode-bg}`
- Left border becomes `{component.detail-panel.edit-mode-border}` (bright blue) — this is the only visual state change. No "edit" label or icon appears.
- Title field becomes an editable `{component.text-input}` line:
  - `{component.text-input.background}` background
  - Text in `{component.text-input.text-color}`
  - Cursor shown as a block at the current character position in `{component.text-input.cursor-color}`
- Description field becomes a multi-line `{component.text-input}` area below the title, separated by one blank line
- A **save-action row** is rendered at the bottom of the panel while editing: `[S] Save   [Esc] Cancel` — the `S`/`Esc` key hints in `{colors.primary}`, labels in `{colors.text-muted}`. This is the final step in the Tab focus cycle.
- **Tab** cycles focus locally: title → description → save action (the global view-switch `Tab` is suspended while editing)
- **Esc** cancels all changes and returns to read mode
- **Ctrl+S** saves changes to store, triggers auto-save to disk, returns to read mode

### HelpModal
A full-content-area overlay triggered by `?`. Shows a table of keybindings grouped by context.

- `{component.help-modal.background}` background, `{component.help-modal.border-color}` border
- Key labels rendered in `{component.help-modal.key-color}` (primary blue) for visual scanning
- Action descriptions in `{component.help-modal.text-color}`

### TagBadge
Displays a short tag label inside `[brackets]` after a task title. Used for categorization (e.g., `[feature]`, `[bugfix]`, `[docs]`).

- Bracket delimiters: `{component.tag-badge.text-color}`
- Tag text: `{component.tag-badge.text-color}`
- No background fill — tags are inline text only, never boxes

Format: `Task Title [tagname]`

### SearchInput
Triggered by `/`. The top bar (TabBar position) is replaced by `search> ` prompt. As the user types, the tree view filters in real-time.

- Prompt prefix: `search> ` in `{component.search-input.placeholder-color}`
- User input: `{component.search-input.text-color}`
- Background: `{component.search-input.background}` (same as top-bar background)
- Matched text in tree items is highlighted with `{component.search-highlight.background}` background and `{component.search-highlight.text-color}` text. The rest of the item uses normal colors.
- Empty results: when no matches exist, the content area shows `No matches` in `{colors.text-muted}`.

## StatusBar States

The StatusBar has three visual states depending on context:

### Normal Mode
Shows keymap hints for the current view. All text in `{component.status-bar-normal.text-color}`.
```
Tab:Switch  ↑↓/jk:Navigate  Space:Status  Enter:Open  r:Refresh  /:Search
```

### Search Mode
Triggered by `/`. The top bar is replaced by `search> <input>` while the content area shows the live-filtered results.
```
search> keyword_                                                                  
```
- `search> ` prefix in `{component.status-bar-search.prompt-color}`
- User input in `{component.status-bar-search.text-color}`
- Esc exits search mode and restores the normal StatusBar

### Error Mode
When a parse error or operation failure occurs, a one-line message appears in `{component.status-bar-error.text-color}`.
```
ERROR: projects/proj-001.md: invalid frontmatter — missing 'id' field        
```
Error messages auto-clear after 5 seconds or on the next keypress.

## Layout Principles

### Three-Band Layout
Every screen is exactly three rows of Ink components stacked vertically:
```
┌─ TabBar (1 line) ──────────────────────────────────────────┐
│                                                             │
│  Content (fills remaining height, scrolls independently)    │
│                                                             │
├─ StatusBar (1 line) ──────────────────────────────────────┤
│ Tab:Switch  ↑↓/jk:Navigate  Space:Status  Enter:Open       │
└─────────────────────────────────────────────────────────────┘
```

### Responsive Fallback
When the terminal width drops below 80 columns (or the content area height is insufficient), the Dashboard's two-column split collapses into a single vertical column (project cards stacked above the task sections). The Explorer keeps both columns but reduces the tree width proportionally; below 60 columns the detail panel stacks below the tree. The three-band structure (TabBar / Content / StatusBar) is never broken.

### Dashboard Layout
The content area splits into two columns optionally:
```
┌─ ProjectCards ──────┐ ┌─ Task Sections ───────────────────┐
│ ▼ Web Project       │ │ In Progress (2)                   │
│ ✓ 07/15 기획        │ │ ● 홈페이지 [feature]             │
│ ● 07/30 알파        │ │ ● 로그인 [bugfix]                │
│ ○ 08/15 베타        │ │ Upcoming (3)                     │
│                     │ │ ○ API 문서 [docs]                │
│ ▼ Mobile App        │ │ Done This Week                    │
│ ● 08/01 프로토타입  │ │ ✓ 푸터 [feature]                 │
│ ○ 08/20 출시        │ └──────────────────────────────────┘
└─────────────────────┘
```

### Explorer Layout
Two-column split: project tree (left, ~30% width) + detail panel (right, ~70% width). Both columns scroll independently.

### Whitespace & Dividers
- No extra blank lines between related items (e.g., subtasks under a task)
- Section headers (e.g., "In Progress (2)") have `{spacing.sm}` padding above
- Cards have `{spacing.md}` internal padding on all sides
- Tree items use `{spacing.xs}` internal padding
- `{component.divider}` (`─`) is used as a horizontal separator:
  - Between Dashboard project card and task sections
  - Between tab bar and content area represented by `{component.status-bar.border-top-color}`
  - Never used inside a card or panel — borders serve that role

## Focus and Selection

This is a keyboard-only interface. There is no mouse cursor, no hover state, no click interaction.

- **Focus**: indicated by `{colors.selected}` background on the active tree item or card
- **Tab**: switches between Dashboard and Explorer views (not between individual elements) — except while the DetailPanel is in edit mode (see below)
- **Arrow keys**: navigate within the current view (sections in Dashboard, tree items in Explorer)
- **Enter**: opens the focused item (project expands in tree, task opens in detail panel)
- **Space**: cycles status of the focused task (todo → in-progress → done → todo)
- **Edit mode (DetailPanel)**: when editing a task, `Tab` is captured locally to cycle focus (title → description → save action); the global view-switch binding is suspended until edit mode ends (`Esc` or `Ctrl+S`)

When editing, the DetailPanel's border color changes to `{component.detail-panel.edit-mode-border}` (primary blue) — this is the only visual feedback for entering edit mode. The edited field is indicated by cursor position within the text input.

## Do's and Don'ts

### Do
- Use `{colors.primary}` (bright blue) for the active tab, focus indicators, and keyboard shortcut keys — it is the system's primary attention color.
- Use `{component.status-badge-done}` for any completed task or milestone. Green means done everywhere.
- Apply `{colors.selected}` background to exactly one element at a time — the currently focused tree item or dashboard card.
- Keep all text readable by using the Ayu palette's contrast ratios. The light gray `{colors.text}` (`#B3B1AD`) against the deep navy `{colors.bg}` (`#0A0E14`) passes WCAG AA.
- Use the symbol prefix (`○ ● ✓`) before every task title. Symbols are the primary status indicator; color is the reinforcement.
- Render section headers (e.g., `In Progress (2)`) in `{colors.text-muted}` with bold — they should be distinguishable from task items at a glance.
- Use `{component.detail-panel.edit-mode-border}` as the only visual state change for entering edit mode. It is subtle by design — the user knows they're editing because they pressed `e`.

### Don't
- Don't use any color outside the defined token set (21 tokens). The palette is deliberately constrained — introducing a new hex value without ADR review will break visual consistency. Reference `{colors.*}` only; never hardcode a hex literal in components.
- Don't use color as the only status indicator. Always pair with the symbol (`○ ● ✓`) — some terminals render colors differently or the user may have colorblindness.
- Don't add shadows, gradients, or any visual effect that Ink's `<Text>` components cannot render natively. If Ink can't do it with color + bold + symbols, it doesn't belong in this system.
- Don't create overlapping or floating UI elements. The three-band layout is the only layout. The Help modal replaces content rather than overlaying it.
- Don't animate transitions. Terminal re-renders should be instant — any visual delay feels like a bug in a keyboard-driven interface.
- Don't use `{colors.danger}` for non-destructive actions. Red is reserved for delete confirmations and error messages only.
- Don't add mouse-dependent interactions. Every feature must be accessible via keyboard alone.
- Don't introduce new symbols without considering existing ones. The symbol vocabulary (`✓ ● ○ ▼ ▶`) is intentionally small — memorize it before adding to it.

## Known Gaps

- **Light terminal variant not documented** — the palette is designed for dark backgrounds (`{colors.bg}` = `#0A0E14`, Ayu Dark). A light variant with inverted surfaces would need a separate color set.
- **Loading/empty states not fully defined** — there is no "spinner" or "skeleton" pattern. Dashboard shows "No tasks" in `{colors.text-muted}` for empty sections. Search shows "No matches" in `{colors.text-muted}` when there are zero results (see SearchInput).
- **Error states** — parse errors display as a single-line message in `{colors.danger}` inside the StatusBar (canonical color `#F07178`). No multi-line error UI exists yet.

## Implementation Divergences

The following specs in this document were **not yet reflected in the current codebase** at the time of writing. They are recorded so the design stays the single source of truth. Reconciled items are marked **(resolved)** with the commit/changed files noted; open items remain *Planned*.

- **Palette not wired (B7, resolved)** — a theme module `src/tui/theme.ts` now exports the full `{colors.*}` token set (21 tokens) plus a `statusColor(status)` helper. All 8 TUI components (`DetailPanel`, `TaskTreeItem`, `ProjectDetail`, `SearchBar`, `SearchOverlay`, `StatusBar`, `HelpModal`, `Dashboard`, `Explorer`) reference `{colors.*}` tokens; zero hardcoded hex literals remain. The tokens in this document are now enforced by code.
- **Edit mode & delete not implemented (B8)** — the DetailPanel edit mode (`e`) and task delete (`d`) described above are specified but not yet built. Marked *Planned*.
- **Error color mismatch (B9, resolved)** — `StatusBar` now renders error messages in `{colors.danger}` (`#F07178`) instead of the former `#E8B4B4`. The spec was correct; the code has been updated.
- **Bar height mismatch (B10, resolved)** — this document previously specified `height: 3` for TabBar and StatusBar (and the three-band diagram showed 3 lines each) while the implementation renders 1-line bars. The document and diagram have been updated to 1-line bars to match the implementation; no code change is required for height.
