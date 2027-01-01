import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BrowserPanel from "../../src/components/ide/BrowserPanel";
import {
  closeTab, currentEntry, getBrowserState, navigate, openPlayground,
  openTab, PLAYGROUND_URL, resolveInput, selectTab, START_URL, syncLocation,
} from "../../src/lib/ide/browserStore";

afterEach(() => {
  act(() => {
    for (const tab of getBrowserState().tabs) closeTab(tab.id);
  });
  vi.unstubAllGlobals();
});

describe("IDE browser playground", () => {
  it("opens the working copy from the explorer and reuses its tab for the lens", () => {
    expect(resolveInput("index.html")).toBe(PLAYGROUND_URL);
    openPlayground("source");
    const original = getBrowserState().activeId;
    openTab();
    openPlayground("lens");
    const state = getBrowserState();
    expect(state.tabs).toHaveLength(2);
    expect(state.activeId).toBe(original);
    expect(state.tabs[0].tool).toBe("lens");
    expect(currentEntry(state.tabs[1]).url).toBe(START_URL);
  });

  it("keeps edited HTML in an isolated frame and writes lens edits back to the file", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    openPlayground("source");
    render(<BrowserPanel />);
    const editor = screen.getByLabelText("Edit index.html") as HTMLTextAreaElement;
    const initial = editor.value;
    const frame = screen.getByTitle("Workspace index.html") as HTMLIFrameElement;
    expect(frame).toHaveAttribute("sandbox", "allow-scripts");
    expect(frame).toHaveAttribute("src", "/playground-frame.html");
    const post = vi.spyOn(frame.contentWindow!, "postMessage").mockImplementation(() => {});
    const ready = (origin: string) => fireEvent(window, new MessageEvent("message", {
      data: { type: "ide:ready" }, origin, source: frame.contentWindow,
    }));
    // Only the sandboxed document, which has an opaque origin, gets the source.
    ready("https://example.com");
    expect(post).not.toHaveBeenCalled();
    const edited = initial.replace("<h1>Orbit</h1>", "<h1>Demo</h1>");
    fireEvent.change(editor, { target: { value: edited } });
    const reload = vi.spyOn(frame, "src", "set").mockImplementation(() => {});
    await waitFor(() => expect(reload).toHaveBeenCalledWith("/playground-frame.html"));
    ready("null");
    expect(post).toHaveBeenCalledWith(
      { type: "ide:render", html: expect.stringContaining("<h1>Demo</h1>") }, "*",
    );
    expect(document.querySelector("h1")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Token Lens" }));
    fireEvent.change(screen.getByLabelText("Accent"), { target: { value: "#ffbb00" } });
    fireEvent.change(screen.getByLabelText("Radius"), { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: "Edit source" }));
    expect(screen.getByLabelText("Edit index.html")).toHaveValue(
      edited.replace("--accent: #543de0;", "--accent: #ffbb00;").replace("--radius: 8px;", "--radius: 20px;"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Reset file" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset file" }));
    expect(screen.getByLabelText("Edit index.html")).toHaveValue(initial);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps the playground mounted across browser tabs and restores it through history", () => {
    openPlayground();
    const id = getBrowserState().activeId;
    render(<BrowserPanel />);
    const frame = screen.getByTitle("Workspace index.html");
    act(() => openTab());
    expect(frame).not.toBeVisible();
    act(() => selectTab(id));
    expect(screen.getByTitle("Workspace index.html")).toBe(frame);
    act(() => navigate(START_URL));
    expect(screen.queryByTitle("Workspace index.html")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByTitle("Workspace index.html")).toBeVisible();
  });

  it("defers the local frame while the spatial overlay is active", () => {
    const overlay = document.createElement("div");
    overlay.dataset.heroOverlay = "true";
    document.body.append(overlay);
    try {
      openPlayground();
      render(<BrowserPanel />);
      expect(document.querySelector("iframe")).toBeNull();
      act(() => {
        window.dispatchEvent(new CustomEvent("runtime:ide-docked", { detail: { docked: true } }));
      });
      expect(screen.getByTitle("Workspace index.html")).toBeVisible();
    } finally {
      overlay.remove();
    }
  });

  it("follows a streamed page: redirects replace the entry and links add one", () => {
    navigate("google.com");
    const id = getBrowserState().activeId;
    const tab = () => getBrowserState().tabs.find((t) => t.id === id)!;
    const before = tab().entries.length;
    const { loadKey } = tab();
    syncLocation(id, "https://www.google.com/", "Google", true);
    expect(tab().entries).toHaveLength(before);
    expect(currentEntry(tab())).toEqual({ url: "https://www.google.com/", title: "Google" });
    syncLocation(id, "https://www.google.com/about", "", false);
    expect(tab().entries).toHaveLength(before + 1);
    // The page already moved by itself, so it must not be loaded again.
    expect(tab().loadKey).toBe(loadKey);
  });
});
