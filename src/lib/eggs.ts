import { useSyncExternalStore } from "react";

/** Hidden "bugs" planted around the site. Finding one closes its ticket. */
export const EGGS = [
  { id: "source", hint: "The name at the top is made of something", done: "Read the source behind the name" },
  { id: "bug", hint: "Something crawls out when you explore", done: "Caught the bug that was loose on the site" },
  { id: "lights", hint: "The tallest building on the skyline has a light switch", done: "Switched on the whole city" },
  { id: "konami", hint: "Up, up, down, down. You know the rest", done: "Entered the oldest cheat code" },
  { id: "palette", hint: "Type the name of my project anywhere", done: "Dealt the Stylenome swatches" },
  { id: "sudo", hint: "The terminal respects authority", done: "Asked the terminal with sudo" },
  { id: "console", hint: "Real developers open DevTools", done: "Called hetul() from the console" },
  { id: "fullstack", hint: "Four layers make a full stack. Pick one tool from each", done: "Picked a tool from every layer" },
  { id: "letters", hint: "Some letters at the bottom are asleep", done: "Woke every letter in the footer" },
  { id: "knock", hint: "Knock on the way home", done: "Knocked five times on ~/" },
  { id: "mail", hint: "Copy, copy, copy", done: "Copied the email three times. Now paste it" },
  { id: "inception", hint: "Use the IDE browser to visit the site you are on", done: "Opened the portfolio inside the portfolio" },
  { id: "blame", hint: "git knows whose fault it is", done: "Ran git blame" },
  { id: "lasttab", hint: "The IDE's red light always wants one more tab", done: "Tried to close the last tab" },
] as const;
export type EggId = (typeof EGGS)[number]["id"];

const KEY = "portfolio-bugs-fixed";
const listeners = new Set<() => void>();

function load(): EggId[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return EGGS.map((egg) => egg.id).filter(
      (id) => Array.isArray(raw) && raw.includes(id),
    );
  } catch {
    return [];
  }
}

export interface EggState {
  found: readonly EggId[];
  /** The latest find, for the toast. `n` changes on every find. */
  latest: { id: EggId; n: number } | null;
}
const empty: EggState = { found: [], latest: null };
let state: EggState | null = null;
const current = () => (state ??= { found: load(), latest: null });

export function findEgg(id: EggId) {
  const { found, latest } = current();
  if (found.includes(id)) return;
  state = { found: [...found, id], latest: { id, n: (latest?.n ?? 0) + 1 } };
  try {
    localStorage.setItem(KEY, JSON.stringify(state.found));
  } catch {
    // Private browsing can disable storage. The count lasts for the page.
  }
  listeners.forEach((listener) => listener());
}

export function useEggs() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    current,
    () => empty,
  );
}

type Line = { text: string; tone?: "accent" | "success" | "warn" | "muted" };

/** Joke answers for the IDE terminal. Returns null for every real command. */
export function runTerminalEgg(input: string): Line[] | null {
  const command = input.trim().toLowerCase();
  if (command.startsWith("sudo")) {
    findEgg("sudo");
    return /hire/.test(command)
      ? [
          { text: "[sudo] permission granted.", tone: "success" },
          { text: "Next step: run 'contact' and send the offer." },
        ]
      : [
          { text: "visitor is not in the sudoers file. This incident will be reported to Hetul.", tone: "warn" },
          { text: "Try: sudo hire hetul", tone: "muted" },
        ];
  }
  if (command.startsWith("git blame")) {
    findEgg("blame");
    return [
      { text: "100% Hetul Mistry. The commits agree: run 'git log'.", tone: "accent" },
    ];
  }
  if (/^rm\s+-\w*r/.test(command))
    return [
      { text: "rm: cannot remove 'portfolio': he backs up to GitHub.", tone: "warn" },
    ];
  if (/^(vim?|nano|emacs)\b/.test(command))
    return [
      { text: "You are now in vim. Just kidding, nobody should be trapped here.", tone: "accent" },
    ];
  if (/^:(q|wq|q!)$/.test(command))
    return [{ text: "You made it out.", tone: "success" }];
  if (command === "make coffee" || command === "coffee")
    return [{ text: "418 I'm a teapot", tone: "warn" }];
  return null;
}
