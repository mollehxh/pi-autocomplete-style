import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

/**
 * Paint the autocomplete menu as a panel: every row gets a background, the selected row gets a
 * full-height bar on the left instead of Pi's native `→ ` arrow.
 *
 * The renderer only needs these three theme methods, so it works with the live `Theme` instance
 * (via `ctx.ui.theme`) as well as with a stub in tests.
 */
export interface StyledTheme {
  fg(color: string, text: string): string;
  bg(color: string, text: string): string;
}

export interface SelectItemLike {
  value: string;
  label: string;
  description?: string;
}

/** The parts of pi-tui's `SelectList` this renderer reads. */
export interface SelectListLike {
  filteredItems: readonly SelectItemLike[];
  selectedIndex: number;
  maxVisible: number;
  getVisibleRange(): { startIndex: number; endIndex: number };
  getPrimaryColumnWidth(): number;
  truncatePrimary(item: SelectItemLike, isSelected: boolean, maxWidth: number, columnWidth: number): string;
  getDisplayValue(item: SelectItemLike): string;
}

/** Rendered on the selected row. One column wide plus a separating space. */
export const SELECTED_BAR = "▌";

const PREFIX_WIDTH = 2;
const PRIMARY_COLUMN_GAP = 2;
const MIN_DESCRIPTION_WIDTH = 10;

/** Borderless panels of the built-in themes: neutral, unlike `customMessageBg` (violet) or `userMessageBg` (blue). */
const PANEL_BG_TOKENS = ["toolPendingBg", "customMessageBg", "selectedBg"];
const SELECTED_BG_TOKENS = ["selectedBg", "searchMatchBg"];

export function renderMenu(list: SelectListLike, width: number, theme: StyledTheme): string[] {
  const lineWidth = Math.max(1, width);
  const items = list.filteredItems;
  if (items.length === 0) {
    return [paintPanel(theme, padTo(theme.fg("warning", "  No matching commands"), lineWidth))];
  }

  const primaryColumnWidth = list.getPrimaryColumnWidth();
  const { startIndex, endIndex } = list.getVisibleRange();
  const lines: string[] = [];
  for (let index = startIndex; index < endIndex; index++) {
    const item = items[index];
    if (!item) continue;
    lines.push(
      renderRow(list, item, index === list.selectedIndex, lineWidth, primaryColumnWidth, theme),
    );
  }

  if (startIndex > 0 || endIndex < items.length) {
    const counter = `  (${list.selectedIndex + 1}/${items.length})`;
    lines.push(paintPanel(theme, padTo(theme.fg("muted", truncateToWidth(counter, lineWidth - 2, "")), lineWidth)));
  }
  return lines;
}

function renderRow(
  list: SelectListLike,
  item: SelectItemLike,
  isSelected: boolean,
  width: number,
  primaryColumnWidth: number,
  theme: StyledTheme,
): string {
  const bar = isSelected ? theme.fg("accent", SELECTED_BAR) : " ";
  const prefix = `${bar} `;
  const styleValue = (value: string): string => (isSelected ? theme.fg("accent", value) : value);
  const description = item.description ? item.description.replace(/[\r\n]+/g, " ").trim() : undefined;

  let line: string | undefined;
  if (description && width > 40) {
    const columnWidth = Math.max(1, Math.min(primaryColumnWidth, width - PREFIX_WIDTH - 4));
    const valueWidth = Math.max(1, columnWidth - PRIMARY_COLUMN_GAP);
    const value = truncatePrimary(list, item, isSelected, valueWidth, columnWidth);
    const spacing = " ".repeat(Math.max(1, columnWidth - visibleWidth(value)));
    const descriptionStart = PREFIX_WIDTH + visibleWidth(value) + spacing.length;
    const remaining = width - descriptionStart - 2;
    if (remaining > MIN_DESCRIPTION_WIDTH) {
      const text = truncateToWidth(description, remaining, "");
      line = `${prefix}${styleValue(value)}${theme.fg("muted", `${spacing}${text}`)}`;
    }
  }
  if (line === undefined) {
    const valueWidth = Math.max(1, width - PREFIX_WIDTH - 2);
    line = `${prefix}${styleValue(truncatePrimary(list, item, isSelected, valueWidth, valueWidth))}`;
  }

  const padded = padTo(line, width);
  return isSelected ? paint(theme, SELECTED_BG_TOKENS, padded) : paint(theme, PANEL_BG_TOKENS, padded);
}

function truncatePrimary(
  list: SelectListLike,
  item: SelectItemLike,
  isSelected: boolean,
  maxWidth: number,
  columnWidth: number,
): string {
  const truncated = list.truncatePrimary(item, isSelected, maxWidth, columnWidth);
  return truncateToWidth(typeof truncated === "string" ? truncated : list.getDisplayValue(item), maxWidth, "");
}

/** Paint the first token the theme knows. Tokens differ between built-in, custom, and `system` themes. */
function paint(theme: StyledTheme, tokens: readonly string[], text: string): string {
  for (const token of tokens) {
    try {
      return theme.bg(token, text);
    } catch {
      // Token is not part of this theme; try the next one.
    }
  }
  return text;
}

function paintPanel(theme: StyledTheme, text: string): string {
  return paint(theme, PANEL_BG_TOKENS, text);
}

function padTo(line: string, width: number): string {
  const missing = width - visibleWidth(line);
  return missing > 0 ? line + " ".repeat(missing) : line;
}
