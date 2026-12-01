import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { installAutocompleteStyle, setAutocompleteThemeProvider } from "../src/autocomplete-style.ts";

/**
 * Renders Pi's native autocomplete menu as a panel: no `→ ` arrow, a bar marks the selected row,
 * and every row carries a background so the menu is obvious against the transcript.
 *
 * The editor, the provider, keybindings, and menu placement stay native; only the menu rows are
 * restyled, so this composes with extensions that replace the editor (for example
 * pi-autocomplete-above or a custom prompt).
 */
export default function autocompleteStyle(pi: ExtensionAPI): void {
  installAutocompleteStyle();

  pi.on("session_start", (_event, ctx) => {
    if (ctx.mode !== "tui") return;
    // `ctx.ui.theme` is a live getter, so /settings theme switches and hot-reloaded palettes are
    // picked up on the next render without reinstalling anything.
    setAutocompleteThemeProvider(() => ctx.ui.theme);
  });

  pi.on("session_shutdown", () => {
    setAutocompleteThemeProvider(undefined);
  });
}
