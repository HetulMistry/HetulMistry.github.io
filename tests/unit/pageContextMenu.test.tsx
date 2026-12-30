import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageContextMenu } from "@/components/PageContextMenu";

afterEach(cleanup);

function setup() {
  const onNavigateSection = vi.fn();
  render(
    <PageContextMenu
      terminalOpen={false}
      onOpenPalette={vi.fn()}
      onToggleTerminal={vi.fn()}
      onNavigateSection={onNavigateSection}
    >
      <div>
        <p>Plain text</p>
        <a href="https://example.com/">
          <span>A link</span>
        </a>
        <a href="mailto:me@example.com">Mail</a>
        <input aria-label="Field" />
      </div>
    </PageContextMenu>,
  );
  return { onNavigateSection };
}

describe("PageContextMenu", () => {
  it("offers page actions and no link actions on plain content", () => {
    const { onNavigateSection } = setup();
    fireEvent.contextMenu(screen.getByText("Plain text"));
    expect(screen.getByRole("menuitem", { name: "Reload" })).toBeInTheDocument();
    expect(screen.queryByText("Open link in new tab")).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Skills" }));
    expect(onNavigateSection).toHaveBeenCalledWith("skills");
  });

  it("leads with link actions when a link is clicked", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    setup();
    fireEvent.contextMenu(screen.getByText("A link"));
    fireEvent.click(screen.getByText("Open link in new tab"));
    expect(open).toHaveBeenCalledWith("https://example.com/", "_blank", "noopener");
    open.mockRestore();
  });

  it("offers the address of a mail link", () => {
    setup();
    fireEvent.contextMenu(screen.getByText("Mail"));
    expect(screen.getByText("Copy email address")).toBeInTheDocument();
  });

  it("leaves text fields to the browser's own menu", () => {
    setup();
    const allowed = fireEvent.contextMenu(screen.getByLabelText("Field"));
    expect(allowed).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("leaves a long press on touch screens to the phone", () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      ...original(query),
      matches: query === "(pointer: coarse)",
    })) as typeof window.matchMedia;
    try {
      setup();
      expect(fireEvent.contextMenu(screen.getByText("Plain text"))).toBe(true);
      expect(screen.queryByRole("menu")).toBeNull();
    } finally {
      window.matchMedia = original;
    }
  });
});
