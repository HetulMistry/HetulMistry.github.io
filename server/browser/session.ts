import type { Browser, BrowserContext, CDPSession, Page } from "playwright-core";
import type { WebSocket } from "ws";
import { parseTarget } from "../../api/_lib/browser.ts";
import type { BrowserPolicy } from "../../src/lib/ide/browserPolicy.ts";
import type { ClientMessage, ServerMessage, Viewport } from "./protocol.ts";

const MAX_TABS = 4;
const IDLE_MS = 2 * 60_000;
/** Pages a visitor may open per minute, however they get there. */
const PAGES_PER_MINUTE = 30;
/** Far above any real mouse or keyboard. More than this is a script. */
const MESSAGES_PER_SECOND = 300;
const MAX_PASTE = 2000;

interface Tab {
  id: number;
  page: Page;
  cdp: CDPSession;
  viewport: Viewport;
  /** The next main-frame navigation was asked for here, so it adds no history. */
  expected: boolean;
  url: string;
  /** An opened address that has not replaced the old page yet. */
  leaving: boolean;
}

const clamp = (value: unknown, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? (value as number) : min));

const safeViewport = (v: Viewport): Viewport => ({
  width: Math.round(clamp(v?.width, 200, 2560)),
  height: Math.round(clamp(v?.height, 120, 1600)),
  scale: clamp(v?.scale, 1, 2),
  mobile: Boolean(v?.mobile),
});

/** One visitor: a private Chromium context whose visible tab is streamed. */
export class BrowserSession {
  private tabs = new Map<number, Promise<Tab>>();
  private shown: Tab | null = null;
  private idle: NodeJS.Timeout;
  private expiry: NodeJS.Timeout;
  private cursorAt = 0;
  private still: NodeJS.Timeout | undefined;
  private pendingAcks: (() => void)[] = [];
  private closed = false;
  private queue: Promise<void> = Promise.resolve();
  private socket: WebSocket;
  private context: BrowserContext;
  private policy: BrowserPolicy;
  private messages = { count: 0, second: 0 };
  private pages: number[] = [];

  static async start(
    browser: Browser,
    socket: WebSocket,
    lifetimeMs: number,
    policy: BrowserPolicy,
  ) {
    const context = await browser.newContext({
      viewport: null,
      acceptDownloads: false,
      serviceWorkers: "block",
      permissions: [],
    });
    return new BrowserSession(context, socket, lifetimeMs, policy);
  }

  private constructor(
    context: BrowserContext,
    socket: WebSocket,
    lifetimeMs: number,
    policy: BrowserPolicy,
  ) {
    this.context = context;
    this.policy = policy;
    this.socket = socket;
    this.idle = setTimeout(() => this.end("idle"), IDLE_MS);
    this.expiry = setTimeout(() => this.end("expired"), lifetimeMs);
    this.send({ type: "ready", expiresAt: Date.now() + lifetimeMs });
    socket.on("message", (data) => {
      const second = Math.floor(Date.now() / 1000);
      if (this.messages.second !== second) this.messages = { count: 0, second };
      if (++this.messages.count > MESSAGES_PER_SECOND) {
        this.end("limited");
        return;
      }
      let message: ClientMessage;
      try {
        message = JSON.parse(String(data)) as ClientMessage;
      } catch {
        return;
      }
      // An acknowledgement is automatic, so it does not count as activity.
      if (message.type === "ack") {
        this.pendingAcks.shift()?.();
        return;
      }
      this.idle.refresh();
      // In order: a click must not overtake the tab switch before it.
      this.queue = this.queue.then(() => this.handle(message)).catch(() => {});
    });
    socket.on("close", () => void this.dispose());
    context.on("close", () => this.end("crashed"));
  }

  private send(message: ServerMessage) {
    if (this.socket.readyState === 1) this.socket.send(JSON.stringify(message));
  }

  private end(reason: "idle" | "expired" | "crashed" | "limited") {
    if (this.closed) return;
    this.send({ type: "ended", reason });
    this.socket.close();
    void this.dispose();
  }

  async dispose() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.idle);
    clearTimeout(this.expiry);
    clearTimeout(this.still);
    await this.context.close().catch(() => {});
  }

  /* -------------------------------- tabs -------------------------------- */

  private async createTab(id: number, viewport: Viewport): Promise<Tab> {
    const page = await this.context.newPage();
    const cdp = await this.context.newCDPSession(page);
    const tab: Tab = { id, page, cdp, viewport, expected: false, url: "", leaving: false };

    const report = async () => {
      const url = page.url();
      if (!/^https?:/.test(url)) return;
      // Scripts can change the address without a request, past the check below.
      const refused = this.policy.check(url);
      if (refused) {
        this.refuse(tab, url, refused);
        await this.leave(tab);
        return;
      }
      const title = await page.title().catch(() => "");
      if (page.url() !== url) return;
      const replace = tab.expected || url === tab.url;
      tab.expected = false;
      tab.url = url;
      this.send({ type: "location", tab: id, url, title, replace });
    };
    page.on("framenavigated", (frame) => {
      if (frame !== page.mainFrame()) return;
      tab.leaving = false;
      void report();
    });
    page.on("load", () => void report());
    page.on("domcontentloaded", () => void report());
    // Only the page itself counts. Embedded frames start and stop all the time,
    // and the old page stops loading just before the new one takes its place.
    cdp.on("Page.frameStartedLoading", ({ frameId }) => {
      if (frameId === this.mainFrameId(tab)) this.send({ type: "loading", tab: id, loading: true });
    });
    cdp.on("Page.frameStoppedLoading", ({ frameId }) => {
      if (frameId === this.mainFrameId(tab) && !tab.leaving) {
        this.send({ type: "loading", tab: id, loading: false });
      }
    });
    // A new window never loads: its address is judged here and opened as a tab.
    page.on("popup", (popup) => void popup.close().catch(() => {}));
    cdp.on("Page.windowOpen", ({ url }) => {
      if (!/^https?:/.test(url)) return;
      const refused = this.policy.check(url);
      if (refused) this.refuse(tab, url, refused);
      else this.send({ type: "popup", url });
    });
    page.on("crash", () => this.send({ type: "failed", tab: id, message: "This page crashed." }));
    let previous = "";
    cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
      const next = () => void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
      // Taking the sharp still repaints the page, which reports the same picture again.
      if (this.shown !== tab || this.socket.readyState !== 1 || data === previous) return next();
      previous = data;
      clearTimeout(this.still);
      this.still = setTimeout(() => void this.sendStill(tab), 220);
      // Chromium waits for this, so a slow connection lowers the frame rate
      // instead of building up a delay.
      this.pendingAcks.push(next);
      this.sendFrame(tab, data);
    });
    await cdp.send("Page.enable");
    await cdp.send("Page.setInterceptFileChooserDialog", { enabled: true });
    await this.guard(tab);
    await this.resize(tab, viewport);
    return tab;
  }

  /**
   * Stops every document that is not allowed before it is requested: typed
   * addresses, links, redirects, forms and frames alike.
   */
  private async guard(tab: Tab) {
    const { cdp } = tab;
    cdp.on("Fetch.requestPaused", ({ requestId, request, frameId }) => {
      const main = frameId === this.mainFrameId(tab);
      const refused = this.policy.check(request.url) ?? (main ? this.countPage() : null);
      if (!refused) {
        void cdp.send("Fetch.continueRequest", { requestId }).catch(() => {});
        return;
      }
      void cdp.send("Fetch.failRequest", { requestId, errorReason: "Aborted" }).catch(() => {});
      if (main) this.refuse(tab, request.url, refused);
    });
    await cdp.send("Fetch.enable", {
      patterns: [{ urlPattern: "*", resourceType: "Document", requestStage: "Request" }],
    });
    const { frameTree } = await cdp.send("Page.getFrameTree");
    this.mainFrames.set(tab, frameTree.frame.id);
  }

  private mainFrames = new WeakMap<Tab, string>();
  private mainFrameId(tab: Tab) {
    return this.mainFrames.get(tab);
  }

  private countPage(): string | null {
    const now = Date.now();
    this.pages = this.pages.filter((at) => now - at < 60_000);
    if (this.pages.length >= PAGES_PER_MINUTE) return "Too many pages in a minute. Take a short break.";
    this.pages.push(now);
    return null;
  }

  private refuse(tab: Tab, url: string, message: string) {
    tab.expected = false;
    tab.leaving = false;
    this.send({ type: "loading", tab: tab.id, loading: false });
    this.send({ type: "refused", tab: tab.id, message, url: url.slice(0, 500) });
  }

  /** Returns to the last allowed page, or to nothing at all. */
  private async leave(tab: Tab) {
    const back = tab.url && !this.policy.check(tab.url) ? tab.url : "about:blank";
    tab.expected = true;
    await tab.page.goto(back, { waitUntil: "commit", timeout: 10_000 }).catch(() => {});
  }

  private sendFrame(tab: Tab, data: string) {
    this.send({ type: "frame", tab: tab.id });
    this.socket.send(Buffer.from(data, "base64"));
  }

  /** Moving pictures come at normal resolution. Once still, send full sharpness. */
  private async sendStill(tab: Tab) {
    if (tab.viewport.scale <= 1.05) return;
    const shot = await tab.cdp
      .send("Page.captureScreenshot", { format: "jpeg", quality: 88 })
      .catch(() => null);
    if (!shot || this.shown !== tab || this.socket.readyState !== 1) return;
    this.pendingAcks.push(() => {});
    this.sendFrame(tab, shot.data);
  }

  private tab(id: number, viewport: Viewport): Promise<Tab> {
    let tab = this.tabs.get(id);
    if (!tab) {
      if (this.tabs.size >= MAX_TABS) throw new Error("Too many tabs");
      tab = this.createTab(id, viewport);
      this.tabs.set(id, tab);
      tab.catch(() => this.tabs.delete(id));
    }
    return tab;
  }

  private async resize(tab: Tab, viewport: Viewport) {
    tab.viewport = viewport;
    await tab.cdp.send("Emulation.setDeviceMetricsOverride", {
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: viewport.scale,
      mobile: viewport.mobile,
    });
    // Many sites choose their phone layout from the user agent, not the width.
    const { product, userAgent } = await tab.cdp.send("Browser.getVersion");
    const phone = `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) ${product} Mobile Safari/537.36`;
    await tab.cdp.send("Emulation.setUserAgentOverride", {
      userAgent: viewport.mobile ? phone : userAgent,
    });
  }

  private async show(tab: Tab, viewport: Viewport) {
    const v = tab.viewport;
    const changed =
      v.width !== viewport.width ||
      v.height !== viewport.height ||
      v.scale !== viewport.scale ||
      v.mobile !== viewport.mobile;
    if (this.shown === tab && !changed) return;
    await this.hide();
    if (changed) await this.resize(tab, viewport);
    this.shown = tab;
    await tab.page.bringToFront();
    await tab.cdp.send("Page.startScreencast", {
      format: "jpeg",
      quality: 82,
      maxWidth: Math.round(viewport.width * viewport.scale),
      maxHeight: Math.round(viewport.height * viewport.scale),
    });
  }

  private async hide() {
    const tab = this.shown;
    this.shown = null;
    this.pendingAcks = [];
    if (tab) await tab.cdp.send("Page.stopScreencast").catch(() => {});
  }

  private async open(tab: Tab, raw: string, delta: number) {
    const url = parseTarget(raw, { keepHash: true }).href;
    const refused = this.policy.check(url);
    if (refused) {
      this.refuse(tab, url, refused);
      return;
    }
    tab.expected = true;
    tab.leaving = true;
    this.send({ type: "loading", tab: tab.id, loading: true });
    if (delta !== 0) {
      // Real back and forward keep the scroll position and form contents.
      const { currentIndex, entries } = await tab.cdp.send("Page.getNavigationHistory");
      const entry = entries[currentIndex + delta];
      if (entry?.url === url) {
        await tab.cdp.send("Page.navigateToHistoryEntry", { entryId: entry.id });
        return;
      }
    }
    // Not awaited: the page can be seen and stopped while it is still loading.
    tab.page.goto(url, { waitUntil: "commit", timeout: 20_000 }).catch((error: Error) => {
      tab.leaving = false;
      this.send({ type: "loading", tab: tab.id, loading: false });
      if (/ERR_ABORTED|interrupted/.test(error.message)) return;
      this.send({
        type: "failed",
        tab: tab.id,
        message: /TUNNEL|PROXY|NAME_NOT_RESOLVED/.test(error.message)
          ? "No public site was found at that address."
          : /Timeout/.test(error.message)
            ? "That site took too long to answer."
            : "That site could not be opened.",
      });
    });
  }

  /* -------------------------------- input ------------------------------- */

  private async handle(message: ClientMessage) {
    switch (message.type) {
      case "open": {
        const viewport = safeViewport(message.viewport);
        const tab = await this.tab(message.tab, viewport);
        await this.show(tab, viewport);
        try {
          await this.open(tab, message.url, Math.sign(message.delta) as -1 | 0 | 1);
        } catch (error) {
          this.send({ type: "loading", tab: tab.id, loading: false });
          this.send({ type: "failed", tab: tab.id, message: (error as Error).message });
        }
        return;
      }
      case "show": {
        const tab = await this.tabs.get(message.tab);
        if (tab) await this.show(tab, safeViewport(message.viewport));
        return;
      }
      case "hide":
        return this.hide();
      case "close": {
        const tab = await this.tabs.get(message.tab);
        this.tabs.delete(message.tab);
        if (this.shown === tab) await this.hide();
        await tab?.page.close();
        return;
      }
      case "stop": {
        const tab = await this.tabs.get(message.tab);
        await tab?.cdp.send("Page.stopLoading");
        return;
      }
    }

    const tab = this.shown;
    if (!tab) return;
    const x = clamp("x" in message ? message.x : 0, 0, tab.viewport.width);
    const y = clamp("y" in message ? message.y : 0, 0, tab.viewport.height);
    switch (message.type) {
      case "mouse":
        // Not awaited: Chromium answers only once the page has handled it.
        void tab.cdp
          .send("Input.dispatchMouseEvent", {
            type: message.kind,
            x,
            y,
            button: message.button,
            buttons: message.buttons,
            clickCount: clamp(message.clicks, 0, 3),
            modifiers: message.modifiers,
          })
          .catch(() => {});
        if (message.kind === "mouseMoved") void this.reportCursor(tab, x, y);
        return;
      case "wheel":
        void tab.cdp
          .send("Input.dispatchMouseEvent", {
            type: "mouseWheel",
            x,
            y,
            deltaX: clamp(message.dx, -3000, 3000),
            deltaY: clamp(message.dy, -3000, 3000),
            modifiers: message.modifiers,
          })
          .catch(() => {});
        return;
      case "key":
        if (await this.inPassword(tab)) return;
        await tab.cdp.send("Input.dispatchKeyEvent", {
          type: message.kind,
          key: message.key,
          code: message.code,
          windowsVirtualKeyCode: message.keyCode,
          ...(message.text ? { text: message.text } : {}),
          modifiers: message.modifiers,
        });
        return;
      case "text":
        if (await this.inPassword(tab)) return;
        await tab.cdp.send("Input.insertText", { text: String(message.text).slice(0, MAX_PASTE) });
        return;
      case "copy": {
        const text = await tab.page.evaluate<string>("String(getSelection())");
        this.send({ type: "copied", text: text.slice(0, 100_000) });
      }
    }
  }

  /** Secrets never belong in a shared browser, even on an allowed page. */
  private async inPassword(tab: Tab): Promise<boolean> {
    const looked = tab.page
      .evaluate<boolean | null>(
        `(() => {
          let el = document.activeElement;
          while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
          return el?.matches?.("input[type=password],[autocomplete^=cc-],[autocomplete*=password],[autocomplete=one-time-code]") ?? false;
        })()`,
      )
      .catch(() => null);
    // A page that is changing or does not answer gets no keystrokes, and cannot stall the session.
    const secret = await Promise.race([
      looked,
      new Promise<null>((done) => setTimeout(() => done(null), 400)),
    ]);
    if (secret === null) return true;
    if (secret) {
      this.send({
        type: "refused",
        tab: tab.id,
        message: "Passwords and card details cannot be typed here.",
        url: tab.url,
      });
    }
    return secret;
  }

  private async reportCursor(tab: Tab, x: number, y: number) {
    const now = Date.now();
    if (now - this.cursorAt < 90) return;
    this.cursorAt = now;
    const cursor = await tab.page
      // Text, because this file is type-checked without browser globals.
      .evaluate<string>(
        `(() => {
          const el = document.elementFromPoint(${x}, ${y});
          if (!el) return "default";
          const value = getComputedStyle(el).cursor;
          if (value !== "auto") return value;
          return el.matches("input:not([type=button],[type=submit],[type=checkbox],[type=radio]),textarea,[contenteditable=true]") ? "text" : "default";
        })()`,
      )
      .catch(() => "default");
    this.send({ type: "cursor", cursor });
  }
}
