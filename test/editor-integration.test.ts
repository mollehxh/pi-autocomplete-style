import { afterEach, describe, expect, it } from "vitest";

import {
  Editor,
  KeybindingsManager,
  TUI_KEYBINDINGS,
  setKeybindings,
  type AutocompleteProvider,
  type EditorTheme,
  type SelectListTheme,
  type TUI,
} from "@earendil-works/pi-tui";

import { installAutocompleteStyle, setAutocompleteThemeProvider } from "../src/autocomplete-style.ts";

const identity = (text: string): string => text;
const selectListTheme: SelectListTheme = {
  selectedPrefix: identity,
  selectedText: identity,
  description: identity,
  scrollInfo: identity,
  noMatch: identity,
};
const editorTheme: EditorTheme = { borderColor: identity, selectList: selectListTheme };

const provider: AutocompleteProvider = {
  triggerCharacters: ["@"],
  async getSuggestions() {
    return {
      prefix: "/",
      items: [
        { value: "/help", label: "/help", description: "Show help" },
        { value: "/model", label: "/model", description: "Switch model" },
      ],
    };
  },
  applyCompletion(lines, cursorLine, cursorCol) {
    return { lines, cursorLine, cursorCol };
  },
};

function createEditor(): Editor {
  const tui = { requestRender: () => {}, terminal: { rows: 40, columns: 100 } } as unknown as TUI;
  const editor = new Editor(tui, editorTheme, { paddingX: 0, autocompleteMaxVisible: 5 });
  editor.setAutocompleteProvider(provider);
  return editor;
}

const stripAnsi = (text: string): string => text.replace(/\x1b\[[0-9;]*m/g, "");

afterEach(() => {
  setAutocompleteThemeProvider(undefined);
});

describe("editor integration", () => {
  it("styles the menu the real editor creates", async () => {
    installAutocompleteStyle();
    setKeybindings(new KeybindingsManager(TUI_KEYBINDINGS));
    setAutocompleteThemeProvider(() => ({
      fg: (token, text) => `\x1b[38;5;1m${text}\x1b[39m<${token}>`,
      bg: (_token, text) => `\x1b[48;5;1m${text}\x1b[49m`,
    }));

    const editor = createEditor();
    editor.handleInput("/");
    await new Promise((resolve) => setTimeout(resolve, 50));

    const rows = editor.render(60).map(stripAnsi);
    const menuRow = rows.find((row) => row.includes("/help"));

    expect(menuRow).toBeDefined();
    expect(menuRow).toContain("▌");
    expect(menuRow).not.toContain("→");
  });

  it("leaves the menu native without a registered theme", async () => {
    installAutocompleteStyle();
    setKeybindings(new KeybindingsManager(TUI_KEYBINDINGS));

    const editor = createEditor();
    editor.handleInput("/");
    await new Promise((resolve) => setTimeout(resolve, 50));

    const rows = editor.render(60).map(stripAnsi);
    const menuRow = rows.find((row) => row.includes("/help"));

    expect(menuRow).toContain("→");
  });
});
