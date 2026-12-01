# Supported versions and private-API assumptions

Verified against `@earendil-works/pi-coding-agent` 1.6.0 and `@earendil-works/pi-tui` 1.6.0
(`peerDependencies: "*"`). Re-check this file when the host updates.

## Why patching, not a theme file

Pi theme files control colors only. The menu row prefix is hardcoded in pi-tui's
`SelectList#renderItem` (`"→ "` / `"  "`), and the selected row is styled by
`selectList.selectedText`, which the host maps to `theme.fg("accent", …)` — foreground only, no
background. There is no theme token for a menu background or for the arrow glyph, so a theme JSON
alone cannot deliver the bar or the panel background.

## Private APIs used

| API | Kind | Use |
|---|---|---|
| `Editor#createAutocompleteList` | prototype method | Wrapped to mark the created list |
| `SelectList#render` | prototype method | Replaced for marked lists |
| `SelectList#filteredItems` | runtime field | Items to draw |
| `SelectList#selectedIndex` | runtime field | Which row gets the bar |
| `SelectList#getVisibleRange()` | runtime method | Scrolling window |
| `SelectList#getPrimaryColumnWidth()` | runtime method | Description column |
| `SelectList#truncatePrimary()` | runtime method | Honors `layout.truncatePrimary` |
| `SelectList#getDisplayValue()` | runtime method | `label || value` |
| `EditorTheme.selectList` | public type | Passed through untouched for unmarked lists |

`SelectList#maxVisible` is not read: the scrolling window comes from `getVisibleRange()`.

## Fallbacks

- No theme provider registered (non-TUI mode, or before `session_start`): the native `render` runs,
  so the menu looks exactly like stock Pi.
- A background token missing from the active theme: the next token in the list is tried; if all are
  missing, the row is rendered without a background.
- Another extension already wraps or replaces the editor: the patch is applied to the shared
  prototypes, so it still styles the menu its editor creates (for example the overlay in
  `pi-autocomplete-above`).
- Extension loaded twice (duplicate package declarations, jiti vs node module roots): patch flags and
  the theme provider live on `globalThis`/the prototypes under `Symbol.for(...)` keys, so wrappers do
  not stack.

## Verification

- `test/render.test.ts`: bar, background, width padding, scroll counter, empty state, unmarked lists,
  missing tokens.
- `test/editor-integration.test.ts`: real `Editor`, real `SelectList`, real patch; asserts the menu
  produced by typing `/` contains the bar and no arrow, and stays native without a theme provider.

Not verified automatically: an interactive terminal session (colors depend on the host theme and
terminal capabilities). Check with `npm run preview` or `pi -e .`.
