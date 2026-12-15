---
version: alpha
name: dtask-design-system
description: |
  A dark, keyboard-driven terminal task manager built on Ink v7 + React 19, using
  the Ayu Dark palette. Status is conveyed by a shared symbol vocabulary
  (○ ◐ ●) paired with color — never color alone. Single source of truth for
  tokens, status encoding, layout, and principles.

colors:
  primary: "#59C2FF"
  secondary: "#CAACFA"
  accent: "#86B300"
  onAccent: "#0A0E14"
  warning: "#FFB454"
  onWarning: "#0A0E14"
  danger: "#F07178"
  onDanger: "#0A0E14"
  text: "#B3B1AD"
  textMuted: "#62656A"
  bg: "#0A0E14"
  bgPanel: "#11151C"
  border: "#2A2F3A"
  selected: "#1B2632"
  statusTodo: "#62656A"
  statusInProgress: "#59C2FF"
  statusDone: "#86B300"
  helpBg: "#11151C"
  searchBg: "#0A0E14"

typography:
  fontFamily: "Monospace (terminal-native; renders in the host emulator's mono face)"
  tab:
    weight: bold
    role: "Active tab label and the [bracket] active-tab container"
  body:
    weight: normal
    role: "Default readable text — titles, descriptions, tree rows"
  title:
    weight: bold
    role: "Project / section headers, card titles"
  key:
    weight: bold
    color: "{colors.primary}"
    role: "Shortcut key labels inside [ ] (e.g. [Q], [S], [Esc])"
  status:
    weight: normal
    color: "{colors.textMuted}"
    role: "Footer hints and metadata lines"
  help:
    weight: normal
    role: "HelpModal key/action reference text"

rounded:
  none: 0px

spacing:
  xxs: 1
  xs: 2
  sm: 4
  md: 8
  lg: 16
  column-2: 72
  column-detail: 60

ratios:
  dashboardColumns: "5:5 top / 4:6 bottom"
  dashboardRows: "3:7"

layout:
  explorerSidebarWidth: 30

components:
  header:
    backgroundColor: "{colors.bg}"
    titleColor: "{colors.secondary}"
    tabTextColor: "{colors.textMuted}"
    textColor: "{colors.text}"
    typography: "{typography.tab}"
    height: 1
  footer:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.textMuted}"
    errorTextColor: "{colors.danger}"
    borderColor: "{colors.border}"
    typography: "{typography.status}"
    height: 1
  project-card:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    titleColor: "{colors.text}"
    typography: "{typography.title}"
  task-tree-item:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    selectedBackgroundColor: "{colors.selected}"
    typography: "{typography.body}"
  detail-panel:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    editBorderColor: "{colors.primary}"
    typography: "{typography.body}"
  help-modal:
    backgroundColor: "{colors.helpBg}"
    textColor: "{colors.text}"
    keyColor: "{colors.primary}"
    typography: "{typography.help}"
  tag-badge:
    textColor: "{colors.textMuted}"
    typography: "{typography.body}"
  search-input:
    backgroundColor: "{colors.searchBg}"
    textColor: "{colors.textMuted}"
    highlightBackgroundColor: "{colors.selected}"
    typography: "{typography.status}"
---

## 1. Overview

dtask is a full-terminal task manager. Every surface is rendered via Ink
components inside a terminal — no HTML/CSS/browser APIs. Visual hierarchy comes
from color, bold weight, whitespace, and a shared symbol vocabulary. The
interface is a strict three-band stack (Header / Content / Footer); the only
overlay is the Help modal, which replaces the content area.

The system is keyboard-only. There is no mouse, no hover, and no animation —
every re-render is instant. Depth is expressed through flat color blocks
(`{colors.bg}` canvas vs `{colors.bgPanel}` panels vs `{colors.selected}` focus
inversion), never through shadows or gradients.

## 2. Colors

> Source of truth: `src/tui/theme.ts`. Components must reference `{colors.*}`
> only — never hardcode a hex. All 21 tokens are listed in the front matter.

### Brand & Accent
- **Primary** (`{colors.primary}` — `#59C2FF`): focus ring, active tab fill, shortcut-key labels, edit-mode border. The single brightest signal in the UI and the required `primary` token for the design system.
- **Secondary** (`{colors.secondary}` — `#CAACFA`): 포인트 색. Header의 SW 제목(`DTASK`) 표시에 사용되는 보조 강조색.
- **Accent** (`{colors.accent}` — `#86B300`): success / completed-state color, also the `statusDone` phase color.
- **Warning** (`{colors.warning}` — `#FFB454`): caution signals.
- **Danger** (`{colors.danger}` — `#F07178`): delete confirmation, error messages in the Footer.

Each of the above carries an `on*` pair (`{colors.onAccent}`, `{colors.onWarning}`, `{colors.onDanger}`) set to the near-black canvas (`#0A0E14`) for text placed on a filled background. (`{colors.onPrimary}` and `{colors.onSecondary}` were removed — the Header uses no filled background, so no on-color is needed for them.)

### Surface
- **Canvas** (`{colors.bg}` — `#0A0E14`): the terminal background; every screen floor.
- **Panel** (`{colors.bgPanel}` — `#11151C`): contained panel surface (Help overlay, secondary regions). One step above canvas.
- **Border** (`{colors.border}` — `#2A2F3A`): structural lines — the Footer rule, panel edges.
- **Selected** (`{colors.selected}` — `#1B2632`): focused-item background. The system's only "elevation" cue — a flat color inversion, no shadow.
- **Help Background** (`{colors.helpBg}` — `#11151C`): HelpModal surface (equals `{colors.bgPanel}`).
- **Search Background** (`{colors.searchBg}` — `#0A0E14`): search-prompt surface (equals `{colors.bg}`).

### Text
- **Text** (`{colors.text}` — `#B3B1AD`): primary readable text — titles, descriptions, tree rows.
- **Text Muted** (`{colors.textMuted}` — `#62656A`): secondary / metadata — Footer hints, tags, footer-adjacent lines.
- **On Primary / On Accent / etc.** (`{colors.onPrimary}` `#0A0E14`): text rendered on a filled (primary/accent/warning/danger) background.

### Semantic & Status
- **Status Todo** (`{colors.statusTodo}` — `#62656A`): the `todo` phase color (equals `{colors.textMuted}`).
- **Status In-Progress** (`{colors.statusInProgress}` — `#59C2FF`): the `progress` phase color (equals `{colors.primary}`).
- **Status Done** (`{colors.statusDone}` — `#86B300`): the `done` phase color (equals `{colors.accent}`).

The three status colors are intentionally aliases of the brand/accent/muted tokens so that status reading is consistent with the rest of the UI.

> **Contrast note (WCAG AA):** the default text-on-canvas pair
> `{colors.text}` `#B3B1AD` on `{colors.bg}` `#0A0E14` clears the 4.5:1 minimum.
> Muted text (`{colors.textMuted}` on `{colors.bg}`) is used only for non-essential
> metadata and stays above 3:1 for large/secondary text. Never place body text in
> a color below these thresholds.

## 3. Status Encoding

Tasks, Milestones, and Risks all encode state through the **same three-phase
vocabulary**. Shape (`phaseSym`) and color (`phaseColor`) derive from one phase
value, then map per domain. This keeps all three domains visually identical
across Dashboard and Explorer.

| phase | symbol | color token | Task | Milestone | Risk |
|-------|--------|-------------|------|-----------|------|
| todo | `○` | `statusTodo` | todo | future | open |
| progress | `◐` | `statusInProgress` | in-progress | active | progress |
| done | `●` | `statusDone` | done | done | closed |

Symbols: `○` (open) `◐` (in progress) `●` (done) `▼` (expanded) `▶` (collapsed).
Do not introduce new symbols without updating this table. Status is **never
color alone** — every state shows its symbol first, then the color.

## 4. Typography

### Font Family
The terminal renders in the host emulator's native monospace face — there is no
web font and no font loading. Every text role uses the same mono family; hierarchy
is carried by **weight** (normal vs bold) and **color**, not by typeface. Token
roles are defined in the front-matter `typography:` block.

### Hierarchy

| Token | Weight | Color | Use |
|---|---|---|---|
| `{typography.tab}` | bold | title in `{header.titleColor}`, tab in `{header.tabTextColor}` | Header SW title `DTASK` + active tab name |
| `{typography.title}` | bold | `{colors.text}` | Project / section headers, card titles |
| `{typography.body}` | normal | `{colors.text}` | Default readable text, tree rows, descriptions |
| `{typography.key}` | bold | `{colors.primary}` | Shortcut key labels inside `[ ]` |
| `{typography.status}` | normal | `{colors.textMuted}` | Footer hints, search prompt |
| `{typography.help}` | normal | `{colors.text}` (keys in `{colors.primary}`) | HelpModal reference text |

### Principles
- Weight and color are the only levers — no italic, no size scaling beyond what the terminal cell permits.
- Shortcut keys are always wrapped in `[ ]` and set in `{typography.key}` (bold, primary color) so they read as affordances.
- Status/metadata lines stay in `{colors.textMuted}` to recede behind primary content.

## 5. Layout

Strict three-band vertical stack; never broken:

```
┌──────────────────────────────────────────────────────┐
│ Header (1 line)                                      │
├──────────────────────────────────────────────────────│
│ ...                                                  │
│ Content (fills height, scrolls independently)        │
│ ...                                                  │
├──────────────────────────────────────────────────────│
│ Footer (1 line)                                      │ 
└──────────────────────────────────────────────────────┘
```

- **Dashboard**: 2×2 grid (4 panes: top 2 / bottom 2). Column flex ratio
  `{ratios.dashboardColumns}` (left:right, top row 5:5 and bottom row 4:6), row flex ratio
  `{ratios.dashboardRows}` (top:bottom). Collapses to one column below
  `{spacing.column-2}` (72 columns).
- **Explorer**: flex layout — left region (hierarchy) has a fixed min-width of
  `{layout.explorerSidebarWidth}` columns; right region (detail) uses `flexGrow`
  to fill the remaining width. Below `{spacing.column-detail}` (60 columns) the
  layout switches to a stacked column (detail under hierarchy). This is a
  fixed-width + flex-grow hybrid, distinct from Dashboard's pure flex-ratio
  split (`{ratios.dashboardColumns}`).

### Spacing System
- **Base unit**: 1 terminal row / 1 column. Scales: `{spacing.xxs}` 1 · `{spacing.xs}` 2 · `{spacing.sm}` 4 · `{spacing.md}` 8 · `{spacing.lg}` 16.
- **Layout breakpoints**: `{spacing.column-2}` 72 cols (Dashboard 2-col) · `{spacing.column-detail}` 60 cols (Explorer detail-panel stack).
- **Flex ratios** (`{ratios.*}`): relative column/row proportions for the
  Dashboard grid. Distinct from the fixed `{spacing.*}` gap tokens above — ratios
  are flex proportions (e.g. `{ratios.dashboardColumns}` = left:right width split),
  not absolute units.
- **Fixed layout dimensions** (`{layout.*}`): absolute sizes such as
  `{layout.explorerSidebarWidth}` (cols). Used where a region needs a minimum
  fixed width before `flexGrow` takes over (Explorer hybrid layout).

## 6. Elevation & Depth

| Level | Treatment | Use |
|---|---|---|
| 0 — Flat canvas | `{colors.bg}` fill, no border | Default screen floor, body content |
| 1 — Panel | `{colors.bgPanel}` fill | HelpModal, contained secondary regions |
| 2 — Selected inversion | `{colors.selected}` fill | Focused tree row / list item |
| Border rule | 1px-equivalent `{colors.border}` line | Footer top rule, panel edges |

There are **no drop shadows, gradients, or blur** in the system — terminals cannot
render them. Depth is purely the contrast between `{colors.bg}`, `{colors.bgPanel}`,
and `{colors.selected}`. The selected background is the system's only "lifted"
treatment.

## 7. Shapes

### Border Radius Scale

| Token | Value | Use |
|---|---|---|
| `{rounded.none}` | 0px | Everything. Terminals have no rounding. |

The radius vocabulary is a single value: `0px`. There are no pills, cards-with-
corners, or rounded avatars — every element is a rectangular block of text.

## 8. Components

Each component references the tokens (§2) and the status encoding (§3); it never
redefines symbols or colors. Named entries mirror the front-matter `components:`
block. Examples are shown inline as code within each component's description.

- **Header** (`header`): top, 1 line, **no background fill**. Left: SW title
  `DTASK` in `{header.titleColor}` (point color). Immediately right: the active
  tab name in `{header.tabTextColor}`. Emphasis is color/weight only — never a
  filled background. Header is separated from the Content band below by a
  `{colors.border}` rule, mirroring the Footer's top rule.
- **Footer** (`footer`): bottom, 1 line, separated from content by a
  `{colors.border}` rule. Error messages render in `{colors.danger}`. The search
  prompt is shown as `search> ` in `{colors.textMuted}`.
- **ProjectCard / ProjectDetail** (`project-card`): title, milestone list, risk
  list, task list. Milestones/Risks/Tasks use the §3 symbols with their phase
  colors. Milestone format: `{symbol} YYYY-MM-DD: Title`. Risk format:
  `{symbol} Severity: description`. Example rows:
  `▼ Web Project` · `● 07-15 기획` · `◐ 07-30 알파` · `○ 08-15 베타` ·
  `▼ Mobile App` · `◐ 08-01 프로토타입` · `○ 08-20 출시`.
- **TaskTreeItem** (`task-tree-item`): one row per tree node, `{colors.text}` text,
  `{colors.selected}` background when focused. Symbol prefix from §3. Example:
  `▶ Features` (collapsed) vs `▼ Features` (expanded), focused row gets
  `{colors.selected}` background.
- **DetailPanel** (`detail-panel`): right panel for a selected task. Subtasks use
  the §3 symbols. In edit state the left border uses `{colors.primary}`.
- **HelpModal** (`help-modal`): full content-area overlay. Keys in
  `{colors.primary}`, actions in `{colors.text}`.
- **TagBadge** (`tag-badge`): `[tag]` inline text in `{colors.textMuted}`, no background. Example: `[feature]` `[bugfix]` `[docs]`.
- **SearchInput / SearchOverlay** (`search-input`): `search> ` prompt in
  `{colors.textMuted}`; matched items highlighted with `{colors.selected}`
  background; projects use `○`, tasks use §3 symbol. Example: `search> api` with
  matched `○ API 문서 [docs]` row highlighted.

## 9. Do's and Don'ts

### Do
- Reference `{colors.*}` tokens only — never hardcode a hex in components or docs.
- Use `{colors.primary}` for focus, active Header item, and shortcut-key labels.
- Pair every status with its §3 symbol — never color alone.
- Keep the three-band layout; no floating/overlapping UI beyond the Help modal.
- Use `{colors.selected}` as the only "elevation" cue (flat focus inversion).
- Reserve `{colors.danger}` for destructive actions and errors.
- Collapse Dashboard to one column below 72 cols and stack Explorer's detail panel below 60 cols.

### Don't
- Don't introduce drop shadows, gradients, blur, or rounded corners — the terminal can't render them.
- Don't add new status symbols outside the §3 table.
- Don't use color as the sole status signal — always pair with the `○ ◐ ●` glyph.
- Don't add hover or animation states; re-renders are instant and keyboard-only.
- Don't repurpose `{colors.secondary}` without documenting the new usage here.
- Don't break the three-band stack or overlay anything except the Help modal.

## 10. Responsive Behavior

### Breakpoints (by terminal width)

| Name | Width | Key Changes |
|---|---|---|
| wide | ≥ 72 cols | Dashboard 2-column; Explorer tree + detail side-by-side |
| narrow-dashboard | < 72 cols | Dashboard collapses to single column |
| narrow-explorer | < 60 cols | Explorer detail panel stacks under the tree |

### Touch Targets
Not applicable — dtask is keyboard-only; there are no mouse/touch affordances.

### Collapsing Strategy
- **Dashboard**: 2-up (project cards / task sections) → 1-up stack below 72 cols.
- **Explorer**: tree + detail side-by-side → detail stacks beneath tree below 60 cols.
- **Header / Footer**: always 1 line; they never wrap or collapse.
- The three-band stack and the `{colors.border}` Footer rule hold at every width.

### Image Behavior
No raster images, icons, or logos. All visuals are text, box-drawing, and the
`○ ◐ ● ▼ ▶` symbol vocabulary. Nothing scales by aspect ratio.

## 11. Iteration Guide

1. Focus on ONE component at a time. Pull its YAML entry under `components:` and verify every property resolves to a `{colors.*}` or `{typography.*}` token.
2. Reference token names directly (`{colors.primary}`, `{typography.key}`, `{rounded.none}`) — do not paraphrase or inline hex.
3. When adding a status, extend the §3 table first, then wire the symbol + color through the domain mapping.
4. Keep the three-band layout intact; new surfaces live inside the Content band or as the Help modal overlay.
5. Default text to `{typography.body}`; reach for `{typography.title}` for headers and `{typography.key}` for shortcut labels.
6. Treat `{colors.selected}` as the only elevation cue — never add shadows.
7. When introducing a new component, ask whether it can be expressed with the existing token set before adding new colors.

## 12. Known Gaps

- **No pixel-accurate typography**: terminals render the host's mono face; sizes/weights are relative, not absolute px. The `typography:` block documents roles, not measured metrics.
- **No light mode**: the design system ships only the Ayu Dark palette.
- **Responsive behavior is width-driven only**: there is no height-based or device-based adaptation beyond the two column-breakpoint thresholds.
