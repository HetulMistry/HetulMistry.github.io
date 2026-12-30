import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import CommandPaletteModal from "@/components/CommandPaletteModal";

afterEach(cleanup);

function setup() {
  const props = {
    onOpenChange: vi.fn(),
    onNavigateSection: vi.fn(),
    onOpenFileInIDE: vi.fn(),
    onToggleTerminal: vi.fn(),
    onRunTerminalCommand: vi.fn(),
  };
  render(
    <MemoryRouter>
      <CommandPaletteModal open {...props} />
    </MemoryRouter>,
  );
  const input = screen.getByPlaceholderText("Search or jump to");
  const search = (value: string) => fireEvent.change(input, { target: { value } });
  const enter = () => fireEvent.keyDown(input, { key: "Enter" });
  return { ...props, search, enter };
}

describe("CommandPaletteModal", () => {
  it("prefers a match in the name over one in a hint", () => {
    const { search, enter, onToggleTerminal } = setup();
    search("term");
    enter();
    expect(onToggleTerminal).toHaveBeenCalledOnce();
  });

  it("opens a file by name", () => {
    const { search, enter, onOpenFileInIDE, onOpenChange } = setup();
    search("contact.tsx");
    enter();
    expect(onOpenFileInIDE).toHaveBeenCalledWith("contact");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("says what was not found", () => {
    const { search } = setup();
    search("zzqx");
    expect(screen.getByText(/Nothing matches “zzqx”/)).toBeInTheDocument();
  });
});
