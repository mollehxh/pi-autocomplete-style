import { afterEach, describe, expect, it } from "vitest";

import { SelectList, visibleWidth, type SelectListTheme } from "@earendil-works/pi-tui";

import { installAutocompleteStyle, setAutocompleteThemeProvider } from "../src/autocomplete-style.ts";
import { SELECTED_BAR, type StyledTheme } from "../src/render.ts";

const identity = (text: string): string => text;
const nativeTheme: SelectListTheme = {
  selectedPrefix: identity,
  selectedText: identity,
  description: identity,
  scrollInfo: identity,
  noMatch: identity,
};

const FG = (token: string) => `\x1b[38;5;${String(token.length).padStart(3, "0")}m`;
const BG = (token: string) => `\x1b[48;5;${String(token.length).padStart(3, "0")}m`;
const RESET_FG = "\x1b[39m";
const RESET_BG = "\x1b[49m";

/** A theme that records which tokens were used, so assertions can be exact. */
const testTheme: StyledTheme = {
  fg: (token, text) => `${FG(token)}${text}${RESET_FG}`,
  bg: (token, text) => {
    if (token === "toolPendingBg" || token === "selectedBg" || token === "muted") {
      return `${BG(token)}${text}${RESET_BG}`;
    }
    throw new Error(`Unknown theme color: ${token}`);
  },
};

const stripAnsi = (text: string): string => text.replace(/\[[0-9;]*m/g, "");

const ITEMS = [
  { value: "/help", label: "/help", description: "Show help" },
  { value: "/model", label: "/model", description: "Switch model" },
  { value: "/theme", label: "/theme", description: "Change theme" },
];

/** Marks a list the way the patched `Editor#createAutocompleteList` does. */
function markedList(items = ITEMS, maxVisible = 5): SelectList {
  installAutocompleteStyle();
  const list = new SelectList(items, maxVisible, nativeTheme);
  (list as unknown as Record<symbol, unknown>)[Symbol.for("pi-autocomplete-style:list")] = true;
  return list;
}

afterEach(() => {
  setAutocompleteThemeProvider(undefined);
});

describe("autocomplete menu styling", () => {
  it("replaces the arrow with a bar and keeps rows aligned", () => {
    setAutocompleteThemeProvider(() => testTheme);
    const rows = markedList().render(80);

    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain(`${FG("accent")}${SELECTED_BAR}${RESET_FG}`);
    expect(rows.join("\n")).not.toContain("→");
    expect(stripAnsi(rows[1] ?? "")).toMatch(/^ {2}\/model/);
  });

  it("gives every row a background and pads it to the full width", () => {
    setAutocompleteThemeProvider(() => testTheme);
    const rows = markedList().render(80);

    expect(rows[0]?.startsWith(BG("selectedBg"))).toBe(true);
    for (const row of rows) {
      expect(row.endsWith(RESET_BG)).toBe(true);
      expect(visibleWidth(row)).toBe(80);
    }
  });

  it("keeps the native look for unmarked lists", () => {
    setAutocompleteThemeProvider(() => testTheme);
    installAutocompleteStyle();
    const list = new SelectList(ITEMS, 5, nativeTheme);

    const rows = list.render(80);

    expect(rows[0]).toContain("→ /help");
    expect(rows[0]).not.toContain(BG("selectedBg"));
  });

  it("renders rows natively when no theme provider is registered yet", () => {
    installAutocompleteStyle();
    const rows = markedList().render(80);

    expect(rows[0]).toContain("→ /help");
  });

  it("paints the scroll counter and the empty state", () => {
    setAutocompleteThemeProvider(() => testTheme);
    const scrolled = markedList(ITEMS, 2).render(80);
    expect(scrolled).toHaveLength(3);
    expect(scrolled.at(-1)).toContain("(1/3)");
    expect(scrolled.at(-1)?.startsWith(BG("toolPendingBg"))).toBe(true);
    expect(scrolled.at(-1)?.endsWith(RESET_BG)).toBe(true);

    const empty = markedList([]).render(80);
    expect(empty).toHaveLength(1);
    expect(empty[0]).toContain("No matching commands");
    expect(visibleWidth(empty[0] ?? "")).toBe(80);
  });

  it("falls back to the terminal default when the theme lacks panel tokens", () => {
    setAutocompleteThemeProvider(() => ({ fg: (_token, text) => text, bg: () => { throw new Error("nope"); } }));
    const rows = markedList().render(40);

    expect(rows[0]).toContain(SELECTED_BAR);
    expect(visibleWidth(rows[0] ?? "")).toBe(40);
  });
});
