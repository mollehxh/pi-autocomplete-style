import { Editor, SelectList } from "@earendil-works/pi-tui";

import { renderMenu, type SelectListLike, type StyledTheme } from "./render.ts";

type ThemeProvider = () => StyledTheme;

/**
 * State lives on `globalThis` and on the patched prototypes so `/reload` and duplicate module
 * instances (extension loaded twice, jiti vs node) never stack a second wrapper.
 */
const MARKED_LIST = Symbol.for("pi-autocomplete-style:list");
const EDITOR_PATCHED = Symbol.for("pi-autocomplete-style:editor-patched");
const LIST_PATCHED = Symbol.for("pi-autocomplete-style:list-patched");
const THEME_PROVIDER = Symbol.for("pi-autocomplete-style:theme-provider");

interface PatchableEditor {
  createAutocompleteList?: (prefix: string, items: unknown[]) => unknown;
}

export function setAutocompleteThemeProvider(provider: ThemeProvider | undefined): void {
  (globalThis as Record<symbol, unknown>)[THEME_PROVIDER] = provider;
}

function currentTheme(): StyledTheme | undefined {
  const provider = (globalThis as Record<symbol, unknown>)[THEME_PROVIDER] as ThemeProvider | undefined;
  return provider?.();
}

/**
 * Wraps two host prototypes:
 *
 * - `Editor#createAutocompleteList` marks the list it creates, so regular `SelectList`s (model
 *   pickers, settings, extension dialogs) keep their native look.
 * - `SelectList#render` renders a marked list through {@link renderMenu}.
 *
 * `render` is patched instead of `renderItem` so the scroll counter and the "no matches" row are
 * painted too. Private fields (`filteredItems`, `selectedIndex`, `maxVisible`) and helpers
 * (`getVisibleRange`, `getPrimaryColumnWidth`, `truncatePrimary`, `getDisplayValue`) are read at
 * runtime; see docs/supported-versions.md.
 */
export function installAutocompleteStyle(): void {
  const editorPrototype = Editor.prototype as unknown as PatchableEditor & Record<symbol, unknown>;
  if (!editorPrototype[EDITOR_PATCHED]) {
    editorPrototype[EDITOR_PATCHED] = true;
    const createList = editorPrototype.createAutocompleteList;
    if (typeof createList === "function") {
      editorPrototype.createAutocompleteList = function marked(this: unknown, ...args: [string, unknown[]]) {
        const list = createList.apply(this, args);
        if (list) (list as Record<symbol, unknown>)[MARKED_LIST] = true;
        return list;
      };
    }
  }

  const listPrototype = SelectList.prototype as unknown as {
    render: (width: number) => string[];
  } & Record<symbol, unknown>;
  if (!listPrototype[LIST_PATCHED]) {
    listPrototype[LIST_PATCHED] = true;
    const render = listPrototype.render;
    listPrototype.render = function styled(this: unknown, width: number): string[] {
      const marked = (this as Record<symbol, unknown>)[MARKED_LIST] === true;
      const theme = marked ? currentTheme() : undefined;
      if (!theme) return render.call(this, width);
      return renderMenu(this as SelectListLike, width, theme);
    };
  }
}
