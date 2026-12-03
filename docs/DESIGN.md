---
name: libex (NothingOS pixel terminal)
description: Dark-only personal workout PWA styled as a NothingOS pixel terminal — absolute black, white mono text, one signal red, 8x8 bitmap icons.
colors:
  ground: "#000"
  ground-deep: "#000"
  ground-lift: "#111"
  ink: "#fff"
  muted: "#8c8c8c"
  accent: "#ef2d20"
  accent-text: "#ff4a3d"
  accent-deep: "#b81f16"
  rule: "#2a2a2a"
  rule-strong: "#3a3a3a"
  danger: "#ef2d20"
typography:
  pixel-display:
    fontFamily: "'Press Start 2P', 'JetBrains Mono', monospace"
    fontWeight: 400
  headline:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', monospace"
    fontSize: "1.3rem"
    fontWeight: 700
    letterSpacing: "0.02em"
  title:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', monospace"
    fontSize: "1.1rem"
    fontWeight: 700
    lineHeight: 1.2
  entry:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', monospace"
    fontSize: "1.05rem"
  body:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', monospace"
    fontSize: "1rem"
    lineHeight: 1.5
  meta:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', monospace"
    fontSize: "0.85rem"
    fontFeature: "tabular-nums"
  label:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', monospace"
    fontSize: "0.8rem"
    fontWeight: 700
    letterSpacing: "0.1em"
  timer:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', monospace"
    fontSize: "3.25rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.02em"
    fontFeature: "tabular-nums"
rounded:
  none: "0"
  legacy-sm: "2px"
spacing:
  xs: "0.35rem"
  sm: "0.5rem"
  row: "0.7rem"
  list-row: "0.9rem"
  gutter: "1.25rem"
  section: "1.4rem"
  tab-clearance: "4.5rem"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ground}"
    rounded: "{rounded.none}"
    padding: "0.6rem 1.1rem"
  button-primary-hover:
    backgroundColor: "{colors.accent-deep}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.6rem 1.1rem"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.accent-text}"
    padding: "0"
  field-input:
    backgroundColor: "{colors.ground-lift}"
    textColor: "{colors.ink}"
    rounded: "{rounded.legacy-sm}"
    padding: "0.6rem 0.7rem"
  run-timer:
    backgroundColor: "transparent"
    textColor: "{colors.accent}"
    typography: "{typography.timer}"
  dialog-content:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "1.4rem"
---

# Design System: libex (NothingOS pixel terminal)

## Overview

**Creative North Star: "NothingOS — пиксельный терминал"**

This is a personal workout journal rendered as a machine terminal: pixel grid, monospaced text, machine precision. Zero decoration, zero rounding, zero half-tones — only black, white, and one signal red. The world was chosen explicitly by the user (NothingOS, not from the direction roll) and the shipped build carries it: absolute black ground (`#000`), white text, a single red accent spent on selection and execution, everything else grey and ruled lines. There is no gamification: no progress rings, streaks, or badges — the machine keeps the training protocol, the record itself is the content.

The system runs on two faces. JetBrains Mono (self-hosted, variable 400–700, cyrillic + latin subsets, `font-display: swap`) carries every shipped pixel of UI text; Press Start 2P is loaded and staged as the `--pixel` token for display accents, but no component applies it yet — pixel rendering currently lives only in the icons (8×8 bitmap SVGs). Structure is drawn, not boxed: 1px rules (`#2a2a2a`) separate rows and cells, 2px rules (`#3a3a3a`) close page headers. The one loud color moment in the whole app: the selected day of the week timeline — a solid red square on an otherwise black-and-white grid.

Dark-only by design (`color-scheme: dark`, `theme-color #000000`). All UI copy flows through the i18n layer (`src/ui/shared/i18n`): the ru dictionary defines `MessageKey`, en mirrors every key (`Record<MessageKey, MessageValue>`), **en is the default locale**; the nanostores `localeStore` persists the choice to `localStorage` (`app-locale`) and syncs `document.lang` at boot (`index.html` hardcodes `lang="ru"` as the pre-boot fallback). Locale-aware weekday names, Russian plurals (`pluralRu`), and `t(key, params)` everywhere instead of hardcoded template strings.

**Key Characteristics:**
- Absolute black ground, white ink, one signal red — nothing else carries hue.
- Two reds with two jobs: `#ef2d20` for fills, `#ff4a3d` for small text on black.
- Square corners everywhere; the shipped tree still carries 2px remnants on the shared kit (see Shapes).
- Structure drawn with line, not boxes: 1px row rules, 2px header rules, bordered control outlines.
- Icons are 8×8 pixel bitmaps drawn as inline SVG, never icon fonts.
- Tabular numerals on all dates, durations, sets, and the run timer.
- Motion is mechanical and minimal: entry-only keyframes on dialogs and banners, tokens `--motion-fast` 120ms / `--motion-base` 180ms with `--ease-out`; state changes themselves stay instant. `prefers-reduced-motion` kills all motion globally.

## Colors

A three-value terminal palette — black, white, grey — plus a single signal red in three stops. Not warm, not soft: every color is either structure or signal.

### Primary
- **Signal red** (`accent`, #ef2d20): the fill red. Selected day cell in the week timeline, selected language option, primary button fill (hover drops to `accent-deep` #b81f16), checked slot-mode toggle, checked weekday checkbox via `accent-color`, `::selection` background, caret. It is also `--brass` in the legacy aliases, so the shared kit resolves to the same red.
- **Accent text** (`accent-text`, #ff4a3d): the small-on-black red, one step lighter for AA on `#000`. Execution marks ("✓ / ✓ N мин"), the "запланирована" status, active tab icon, view-mode slot numbers, kebab menu items, danger icon button, checked weekday chip text and border, hover color of row links and names, the letter placeholder on photoless exercises, text-action underline, the "Данные заменены" note.
- **Pressed red** (`accent-deep`, #b81f16): hover fill under signal red, nothing else.

### Neutral
- **Absolute black** (`ground`, #000): page background, tab bar, dialog surface. `ground-deep` is the same `#000` kept as a separate token for the tab bar slot.
- **Lifted panel** (`ground-lift`, #111): the only tonal step — inputs, kebab menu surface, photoless photo tiles, slot editor cards at rest (via legacy kit styles).
- **Ink white** (`ink`, #fff): all primary text, headings, active tab label, filled-cell text on red (as literal `#fff` in the shipped selected-state rules).
- **Terminal grey** (`muted`, #8c8c8c): secondary text — inactive tabs, day cells at rest, field labels, hints, crumbs, meta lines, placeholders, empty states.
- **Rule dark** (`rule`, #2a2a2a): 1px separators between rows, day cells, and list items; menu item highlight background.
- **Rule strong** (`rule-strong`, #3a3a3a): 2px header underlines, 1px control borders (icon buttons, secondary buttons, inputs, weekday chips, language switch, timeline outer frame, dialog and menu borders), toggle track, scrollbar thumb.

### Danger
- **Danger** (`danger`, #ef2d20): aliased to the accent hue. Destructive button border and error text — functionally the same red, semantically reserved for delete and errors.

### Named Rules
**The One Red Rule.** Red is the entire accent budget: selected/filled states, execution marks and status, destructive moments. A new surface earns color only by joining that list; grey and rules do all the rest.

**The Two Shades Rule.** Fill red and small-text red are not interchangeable: `#ef2d20` only as a fill (or large surface), `#ff4a3d` only as small text/border on black. Swapping them costs contrast.

## Typography

**Display Font:** Press Start 2P (self-hosted woff2, subsets cyrillic / latin via `unicode-range`, weight 400, `font-display: swap`) — staged as `--pixel`, no shipped element applies it yet; display accents are its only sanctioned use.
**Body/Apparatus Font:** JetBrains Mono (self-hosted woff2, same two subsets, variable 400–700, `font-display: swap`), fallback ui-monospace, 'SF Mono', monospace. Set on `body` at 1rem/1.5 and on h1–h3 at 700.
**No second text face.** The legacy aliases `--serif` and `--sans` both resolve to JetBrains Mono, so the old-world consumers (empty state, run screen, slot editor, section heads) render mono too.

**Character:** a terminal readout — monospaced, tabular, unromantic. Weight does the hierarchy work (400 body, 700 everything with a name), size steps are few and close together, letterspacing is uppercase-only furniture.

### Hierarchy
- **Timer** (mono 600, 3.25rem, lh 1, ls 0.02em, tabular): the run-screen chronometry line — the largest numeral in the app; a carried-over size from the previous scale.
- **Headline** (mono 700, 1.3rem, ls 0.02em): page h1 via `PageHeader`. The run screen overrides its h1 to 1.7rem — legacy remnant, not the ramp.
- **Title** (mono 700, 1.1–1.2rem, lh 1.2): row-level names — workout list names 1.2rem, exercise/day rows and view slots 1.1rem, workout-name input 1.15rem, dialog h2 1.15rem (AssignDialog 1.3rem, legacy).
- **Entry** (mono 400, 1.05rem): day execution lines; the run screen's slot names (1.25rem/600) and slot numbers (1.05rem/600) still use the legacy scale via `--serif`.
- **Body** (mono 400, 1rem, lh 1.5): forms, day title (1rem/700/muted), buttons (inherit).
- **Meta** (mono, tabular): weekday/date lines 0.9rem, hints and crumbs 0.85rem, slot params 0.85rem, day-cell and tab captions 0.7rem.
- **Label** (mono 700, 0.8rem, ls 0.1em, uppercase, muted): field labels and view-mode section labels; section running heads use ls 0.14em.

### Named Rules
**The Tabular Numerals Rule.** Every date, duration, set/reps count, and the timer renders with `font-variant-numeric: tabular-nums`. A protocol must not jitter; the chronometry must not reflow.

**The Mono Protocol Rule.** JetBrains Mono carries all shipped text; Press Start 2P may carry only display accents (counters, marks), never body copy, labels, or meta.

## Layout

One mobile-first column: `.page` is centered at `max-width 40rem` with `padding-bottom: 4.5rem` to clear the fixed tab bar. The 1.25rem gutter lives on each block (headers, timeline, lists, forms), not on the page. Desktop is the same column, centered, nothing added.

Vertical rhythm: section running heads (uppercase label) sit on `padding: 1.4rem 0 0.55rem` inside the gutter, closed by a 1px rule that stays inside the gutter like every row rule; rows breathe at `0.7rem 0` (day content, view slots) or `0.9rem 0` (list pages); forms stack with a 1.25rem gap; field internals use a 0.35rem gap.

The bottom tab bar is a fixed 4-column grid (`repeat(4, minmax(0, 10rem))`, centered) on ground with a 1px `rule` top border: pixel icon (16px) above a 0.7rem caption, 0.3rem apart.

First viewport (Home): the horizontal week timeline — exactly 7 day cells (Пн–Вс) in a bordered grid — then the selected day's content: date line, scheduled workouts with status, executions with done-marks, and the small "Назначить" action. Today is selected by default; the week strip is the first thing on the page, there is no page title above it.

## Elevation & Depth

Flat by conviction. There is not a single `box-shadow` in the system. Depth is tonal and structural: ground `#000` for the page and tab bar, `#111` for lifted fills (inputs, menus, tiles), and 1px/2px lines for everything else. Overlays are plain black washes: dialog backdrops at `rgb(0 0 0 / 80%)` (AssignDialog keeps the old-world warm `rgb(10 8 6 / 70%)` — a legacy tint, not the system value). Menus stack by z-index (20) above dialogs (10).

### Named Rules
**The Flat Black Rule.** No shadows, no gradients, no glow. If something needs to come forward, lift it to `#111` or draw a border — never a shadow.

## Shapes

Square by conviction: the target corner is `border-radius: 0`, and every new-world surface ships square — icon buttons, page header, timeline and day cells, weekday chips, kebab menu, delete dialogs, language switch, photo frames, letter tiles. The shipped tree still carries legacy rounding on components not yet migrated to the new tokens: the shared `AppButton` and `AppField` inputs, data-section buttons, AssignDialog, photo picker, and the slot-editor card all hold the old 2px radius, and the slot-mode toggle keeps the old 999px pill with a round knob. Borders are 1px `rule-strong` on controls; the danger variant draws its border in red. No clipping tricks, no notched corners.

## Components

### Buttons
- **Shape:** rectangle, square corners in the current page-local styles (the shared `AppButton` still rounds 2px — legacy); base padding 0.6rem × 1.1rem, gap 0.4rem, weight 600–700.
- **Primary (red fill):** `#ef2d20` background, white text, hover `#b81f16`. Shipped twice: the page-local `.button-primary` on workout/exercise edit (square, `#fff` text) and the shared `AppButton` variant (via `--brass`, text `var(--ground)` = black) — the page-local form is the current pattern; full-width for Start/Save.
- **Secondary:** transparent on black, 1px `rule-strong` border, ink text — the everyday action ("Назначить", "Показать…", export/import, cancel).
- **Danger:** transparent, 1px red border, red text (`--danger` / `--accent-text`); reserved for the delete confirmation.
- **Text action:** borderless underline, `text-underline-offset: 3px`, red (`--brass`→red in the kit, `--accent-text` in exercise-edit); disabled fades to muted and loses the underline.
- **Disabled:** opacity 0.45, `cursor: not-allowed`. **Focus:** global `:focus-visible` is 2px solid `--ink`, offset 2px (offset −2px inside filled cells); the shared kit still overrides focus to `--brass` — legacy, pending migration.

### Fields
- Uppercase mono label (Label role, muted) above the control; hint lines in muted 0.85rem below; 0.35rem internal gap.
- Inputs/textarea/select: `ground-lift` fill, 1px `rule-strong` border, 0.6rem × 0.7rem padding, ink text, red caret, placeholder in muted at full opacity; focus = 2px outline (white in new-world pages, `--brass` in the shared kit).

### Pixel icons (Icon)
Every icon is an 8×8 bitmap (`icon-names.ts`, `'X'`/`'.'` rows) compiled to a single SVG path — one rect per horizontal run — rendered at `viewBox="0 0 8 8"`, `shape-rendering: crispEdges`, `fill="currentColor"`, `aria-hidden`. No icon font, no external assets. Current set: `home`, `workouts`, `exercises`, `settings` (tab bar), `plus` (page-header add), `edit` / `eye` (view↔edit toggle), `kebab` (menu trigger), `trash` (defined, not yet used), `arrow-left` (crumbs). Rendered sizes in code: 16px (tabs, icon buttons), 8px (crumb arrows).

### Icon button (IconButton)
2.2rem square, transparent, 1px `rule-strong` border, ink icon at 16px; hover lifts the border to ink; focus = 2px white outline. `danger` variant swaps text/icon and hover border to `--accent-text`. Renders a `RouterLink` when given `to`, else a button; always `aria-label` + `title` from the label prop.

### Page header (PageHeader)
`margin: 0 1.25rem`, `padding: 1.5rem 0 0.9rem`, closed by a 2px `rule-strong` underline. Optional crumb row above the title: `arrow-left` pixel icon (8px) + label in muted 0.85rem (hover → ink), `aria-label` from `t('nav.breadcrumbs')`. Title row: h1 (1.3rem/700) left, `#actions` slot right (flex, 0.5rem gap) — edit/eye icon buttons and the kebab menu live there. List pages show the `plus` action only when their list is non-empty: on an empty state, creation moves into the empty-state block.

### Tab bar
Fixed bottom terminal footer: ground strip, 1px `rule` top border, four centered columns. At rest: muted caption under a grey pixel icon. Active (`router-link-active`): ink caption, red (`--accent-text`) icon.

### Week timeline (signature)
A bordered strip on `1px rule-strong`, seven equal cells split by 1px `rule`. Each cell: uppercase weekday over a tabular `DD.MM` date in muted 0.7rem; an executed day carries a 4px red dot. The selected day is the system's one loud moment: solid `#ef2d20` fill, white text, white dot, `aria-pressed` on the button, focus outline drawn inside the cell (offset −2px). Below, the day content reads as a protocol: scheduled rows (name link 1.1rem/700, status "запланирована" in `--accent-text` 0.8rem) and execution rows (name 1.05rem, mark "✓" or "✓ N мин" in `--accent-text`/700/tabular), all on 1px `rule` separators.

### Kebab menu (Ark UI Menu)
`Menu.Trigger` wraps an `IconButton` with the `kebab` icon; the positioned content is a square panel: `ground-lift` fill, 1px `rule-strong` border, `min-width 10rem`, 0.25rem padding; items in `--accent-text` 0.9rem with `[data-highlighted]` background `rule`. One item today: delete.

### Dialogs (Ark UI)
`DialogRoot/Backdrop/Positioner/Content/Title/Description/CloseTrigger` with app classes: black-wash backdrop, centered positioner, content card max-width 28rem, ground fill, 1px `rule-strong` border, square corners, 1.4rem padding; h2 (1.15rem), muted description; actions right-aligned (secondary cancel + primary/danger submit). Used for assign (Home) and both delete confirmations.

### Weekday chips / slot editor
Weekday options: 1px `rule-strong` bordered square chips (0.4rem × 0.6rem padding, 0.9rem tabular) wrapping in a row; checked chip turns red (`--accent-text` border and text, weight 700), native checkbox colored via `accent-color`. The slot editor is the one boxed object: a 1px `rule`-bordered stack (2px legacy radius) with a numbered header row over a 1px rule and text-variant move/remove actions (↑/↓/удалить). Its reps/seconds toggle is the old-world pill (999px track, round knob, 0.15s transitions) — the last non-square control in the app.

### Empty states
Centered muted mono column (`AppEmptyState`, 1.1rem text, 3rem vertical padding, `--serif` alias = mono), one clear action underneath — usually the primary "add" action, which replaces the header's plus button on empty lists. No illustrations, no emoji — an empty terminal line.

### Data / photo
Export/import as a wrapped row of secondary buttons (the import label wraps an `sr-only` file input); errors in red text, the "Данные заменены" note in red 600. Exercise photos: 56×56px squares with 1px `rule-strong` border, object-fit cover; photoless exercises get a letter tile (`ground-lift`, red 1.3rem letter). View-mode photo: bordered square up to 22rem/20rem, object-fit contain.

## Do's and Don'ts

### Do:
- **Do** set every numeral (dates, durations, sets, timer) with `font-variant-numeric: tabular-nums`.
- **Do** separate content with 1px `rule` lines and close headers with 2px `rule-strong` — structure is drawn, not boxed.
- **Do** keep red for the accent list only: selected/filled states, execution marks and status, active tab icon, destructive emphasis, focus in new-world components.
- **Do** use the two reds by job: `#ef2d20` fills, `#ff4a3d` small text and thin borders on black.
- **Do** draw icons as 8×8 bitmaps in `icon-names.ts` (single path, `crispEdges`, `currentColor`) — never an icon font or SVG sprite.
- **Do** stay dark-only: `color-scheme: dark`, `theme-color #000000`; new surfaces pick `#000`, `#111`, and the two rules, never white backgrounds.
- **Do** route all copy through `t()` from `src/ui/shared/i18n` and extend both dictionaries together (en must cover every `MessageKey`); en is the default locale.
- **Do** keep AA where the palette allows: ink/ground 21:1, muted/ground 6.2:1, `--accent-text`/ground 6.3:1, accent/ground 5.1:1, black-on-accent 5.1:1. Watch the white-on-accent pair (`#fff` on `#ef2d20` = 4.1:1) — it ships on the selected day cell, selected language, and primary buttons; keep it out of small body text.

### Don't:
- **Don't** add a second accent, progress rings, streaks, badges, or neon fitness colors — red is the whole budget; grey, black, white do everything else.
- **Don't** use shadows, gradients, or elevated cards; depth comes from `#111` lifts and line weight.
- **Don't** round corners in new work (radius 0), and don't copy the legacy 2px/pill rounding from the shared kit into new surfaces — that rounding is unmigrated debt, not a license.
- **Don't** swap the two reds: never set small text on black in `#ef2d20` when `#ff4a3d` exists, and never fill a surface with `#ff4a3d`.
- **Don't** animate decoration: motion is entry-only (dialogs, banners) or a state transition already in the build — no hover motion, no bounce, no looping effects, no exit choreography. Keep durations on the tokens (`--motion-fast`/`--motion-base`, `--ease-out`); `prefers-reduced-motion` kills both `transition` and `animation` globally.
- **Don't** apply `--pixel`/Press Start 2P to body copy, labels, meta, or buttons; display accents only.
