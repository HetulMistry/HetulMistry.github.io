import { useSyncExternalStore } from "react";
import type { ClientMessage, ServerMessage, Viewport } from "../../../server/browser/protocol";
import {
  getBrowserState,
  openTab,
  subscribeBrowser,
  syncLocation,
} from "./browserStore";

export type { ClientMessage, Viewport } from "../../../server/browser/protocol";

/**
 * Connection to the streamed Chromium (server/browser). It is shared by the
 * docked panel and the expanded window, so moving between them, or to another
 * file, never reloads a page.
 */

const env = import.meta.env;
const ENDPOINT: string | null =
  (env.VITE_BROWSER_STREAM_URL as string | undefined) ||
  (env.DEV && env.MODE !== "test"
    ? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/browser-stream`
    : null);

type EndReason = Extract<ServerMessage, { type: "ended" }>["reason"];

export interface RemoteState {
  /** `off`: there is no server, so pages open in a frame or as text instead. */
  status: "idle" | "connecting" | "ready" | "ended" | "off";
  reason: EndReason | null;
  loading: ReadonlySet<number>;
  errors: ReadonlyMap<number, string>;
  /** The last thing the rules stopped. `n` changes every time. */
  refused: { tab: number; message: string; url: string; n: number } | null;
  cursor: string;
  /** Sites that refuse to be embedded, so they need Chromium. */
  hosts: ReadonlySet<string>;
}

interface Target {
  tab: number;
  url: string;
  loadKey: number;
  delta: number;
  viewport: Viewport;
}

let state: RemoteState = {
  status: ENDPOINT ? "idle" : "off",
  reason: null,
  loading: new Set(),
  errors: new Map(),
  refused: null,
  cursor: "default",
  hosts: new Set(),
};
const listeners = new Set<() => void>();
const painters = new Set<(tab: number, frame: ImageBitmap) => void>();
const frames = new Map<number, ImageBitmap>();
/** The load of each tab that the server already knows about. */
const opened = new Map<number, number>();
let socket: WebSocket | null = null;
let target: Target | null = null;
let frameTab = 0;

function update(changes: Partial<RemoteState>) {
  state = { ...state, ...changes };
  listeners.forEach((l) => l());
}

export function useRemoteBrowser(): RemoteState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
}

export function onFrame(paint: (tab: number, frame: ImageBitmap) => void) {
  painters.add(paint);
  return () => {
    painters.delete(paint);
  };
}
export const lastFrame = (tab: number) => frames.get(tab);

export function send(message: ClientMessage) {
  if (state.status === "ready" && socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

function setLoading(tab: number, loading: boolean) {
  if (state.loading.has(tab) === loading) return;
  const next = new Set(state.loading);
  if (loading) next.add(tab);
  else next.delete(tab);
  update({ loading: next });
}

function setError(tab: number, message: string | null) {
  if ((state.errors.get(tab) ?? null) === message) return;
  const next = new Map(state.errors);
  if (message) next.set(tab, message);
  else next.delete(tab);
  update({ errors: next });
}

async function receiveFrame(ws: WebSocket, data: Blob) {
  const tab = frameTab;
  try {
    const bitmap = await createImageBitmap(data);
    frames.get(tab)?.close();
    frames.set(tab, bitmap);
    painters.forEach((paint) => paint(tab, bitmap));
  } catch {
    /* a damaged frame is replaced by the next one */
  }
  if (ws.readyState === WebSocket.OPEN) ws.send('{"type":"ack"}');
}

function receive(message: ServerMessage) {
  switch (message.type) {
    case "ready":
      update({ status: "ready", reason: null });
      if (target) show(target);
      return;
    case "frame":
      frameTab = message.tab;
      return;
    case "location":
      setError(message.tab, null);
      syncLocation(message.tab, message.url, message.title, message.replace);
      return;
    case "loading":
      return setLoading(message.tab, message.loading);
    case "failed":
      return setError(message.tab, message.message);
    case "refused": {
      const { tab, message: text, url } = message;
      update({ refused: { tab, message: text, url, n: (state.refused?.n ?? 0) + 1 } });
      return;
    }
    case "popup":
      return openTab(message.url);
    case "cursor":
      if (message.cursor !== state.cursor) update({ cursor: message.cursor });
      return;
    case "copied":
      if (message.text) void navigator.clipboard?.writeText(message.text).catch(() => {});
      return;
    case "ended":
      update({ status: "ended", reason: message.reason });
  }
}

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
};

export const needsStream = (hosts: ReadonlySet<string>, url: string) => hosts.has(hostOf(url));

export function requireStream(url: string) {
  if (!needsStream(state.hosts, url)) update({ hosts: new Set([...state.hosts, hostOf(url)]) });
}

export function dismissRefusal() {
  if (state.refused) update({ refused: null });
}

export function connect() {
  if (!ENDPOINT || state.status === "connecting" || state.status === "ready") return;
  update({ status: "connecting", reason: null, loading: new Set(), errors: new Map() });
  opened.clear();
  const ws = new WebSocket(ENDPOINT);
  socket = ws;
  let reached = false;
  ws.onopen = () => {
    reached = true;
  };
  ws.onmessage = ({ data }: MessageEvent<string | Blob>) => {
    if (typeof data === "string") receive(JSON.parse(data) as ServerMessage);
    else void receiveFrame(ws, data);
  };
  ws.onclose = () => {
    if (socket !== ws) return;
    socket = null;
    if (!reached) update({ status: "off" });
    else if (state.status !== "ended") update({ status: "ended", reason: "crashed" });
  };
}

/** Streams a tab, opening its page first when the server has not loaded it yet. */
export function show(next: Target) {
  target = next;
  if (state.status === "idle") connect();
  if (state.status !== "ready") return;
  const { tab, url, loadKey, viewport } = next;
  if (opened.get(tab) === loadKey) {
    send({ type: "show", tab, viewport });
    return;
  }
  const delta = opened.has(tab) ? next.delta : 0;
  opened.set(tab, loadKey);
  setError(tab, null);
  dismissRefusal();
  setLoading(tab, true);
  send({ type: "open", tab, url, delta, viewport });
}

export function hide() {
  target = null;
  send({ type: "hide" });
}

subscribeBrowser(() => {
  const alive = new Set(getBrowserState().tabs.map((t) => t.id));
  for (const tab of opened.keys()) {
    if (alive.has(tab)) continue;
    opened.delete(tab);
    frames.get(tab)?.close();
    frames.delete(tab);
    send({ type: "close", tab });
  }
});
