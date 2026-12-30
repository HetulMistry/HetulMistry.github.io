const isApple =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);

/** Shortcut labels as they are printed on the visitor's own keyboard. */
export const PALETTE_KEYS = isApple ? "⌘K" : "Ctrl K";
export const TERMINAL_KEYS = isApple ? "⌃`" : "Ctrl `";
