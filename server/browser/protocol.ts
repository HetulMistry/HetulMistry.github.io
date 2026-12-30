/** Messages between the IDE browser panel and the streamed Chromium. */

export interface Viewport {
  width: number;
  height: number;
  /** Device pixel ratio of the visitor's screen. */
  scale: number;
  mobile: boolean;
}

export type ClientMessage =
  | { type: "open"; tab: number; url: string; delta: number; viewport: Viewport }
  | { type: "show"; tab: number; viewport: Viewport }
  | { type: "hide" }
  | { type: "close"; tab: number }
  | { type: "stop"; tab: number }
  | {
      type: "mouse";
      kind: "mousePressed" | "mouseReleased" | "mouseMoved";
      x: number;
      y: number;
      button: "none" | "left" | "middle" | "right";
      buttons: number;
      clicks: number;
      modifiers: number;
    }
  | { type: "wheel"; x: number; y: number; dx: number; dy: number; modifiers: number }
  | {
      type: "key";
      kind: "keyDown" | "rawKeyDown" | "keyUp";
      key: string;
      code: string;
      keyCode: number;
      text?: string;
      modifiers: number;
    }
  | { type: "text"; text: string }
  | { type: "copy" }
  | { type: "ack" };

/** Frames arrive separately, as binary JPEG messages for the shown tab. */
export type ServerMessage =
  | { type: "ready"; expiresAt: number }
  | { type: "location"; tab: number; url: string; title: string; replace: boolean }
  | { type: "loading"; tab: number; loading: boolean }
  | { type: "failed"; tab: number; message: string }
  /** The page tried something the rules forbid. It stays where it was. */
  | { type: "refused"; tab: number; message: string; url: string }
  | { type: "popup"; url: string }
  | { type: "cursor"; cursor: string }
  | { type: "copied"; text: string }
  | { type: "frame"; tab: number }
  | { type: "ended"; reason: "busy" | "idle" | "expired" | "crashed" | "limited" };
