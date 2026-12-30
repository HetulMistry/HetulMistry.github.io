import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IdeTerminal } from "../../src/components/IdeTerminal";
import PortfolioIDE, { IdeExplorerPanel, IdeHeaderPanel } from "../../src/components/PortfolioIDE";
import { Command, CommandItem, CommandList } from "../../src/components/ui/command";
import { LazySection } from "../../src/components/ui/LazySection";
import { ProjectDetails } from "../../src/components/Projects";
import Skills from "../../src/components/Skills";
import { AboutSkeleton, SpatialIDESkeleton } from "../../src/components/ui/skeletons";
import { GitHubContributions } from "../../src/components/ui/github-contributions";
import { ErrorBoundary } from "../../src/components/ErrorBoundary";
import { MotionProvider } from "../../src/lib/motion";
import { revealPortfolioSection } from "../../src/lib/section-reveal";
import { getTheme, initTheme, setTheme, toggleTheme } from "../../src/lib/theme";
import { portfolioData } from "../../src/data/portfolioData";
import { fallbackActivityData } from "../../src/data/fallback-commits";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("React component & hook white-box tests", () => {
  it("IdeTerminal executes commands, autocomplete, history, and file navigation", async () => {
    const user = userEvent.setup();
    const onOpenFile = vi.fn();
    const onScrollTop = vi.fn();
    const onToggleOpen = vi.fn();

    render(
      <IdeTerminal
        isOpen
        onToggleOpen={onToggleOpen}
        activeFile="project:stylenome"
        onOpenFile={onOpenFile}
        activityData={fallbackActivityData}
        onScrollTop={onScrollTop}
      />,
    );

    const input = screen.getByLabelText("IDE terminal command input");

    // Tab autocomplete: "wh" -> "whoami"
    await user.type(input, "wh");
    fireEvent.keyDown(input, { key: "Tab" });
    expect((input as HTMLInputElement).value).toBe("whoami");

    await user.keyboard("{Enter}");
    expect(screen.getByText(/B\.Tech/i)).toBeInTheDocument();

    // Open project via command
    await user.type(input, "open stylenome{Enter}");
    expect(onOpenFile).toHaveBeenCalledWith("project:stylenome");

    // Unknown command warning
    await user.type(input, "nonexistent-cmd{Enter}");
    expect(screen.getByText(/Command not found/i)).toBeInTheDocument();

    // History ArrowUp recalls previous command
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect((input as HTMLInputElement).value).toBe("nonexistent-cmd");

    // Clear command clears output
    await user.clear(input);
    await user.type(input, "clear{Enter}");
    expect(screen.queryByText(/Command not found/i)).not.toBeInTheDocument();

    // Top command triggers scroll callback
    await user.type(input, "top{Enter}");
    expect(onScrollTop).toHaveBeenCalledTimes(1);
  });

  it("IdeHeaderPanel renders tabs, switches files, and prevents closing last tab", async () => {
    const user = userEvent.setup();
    const onOpenFile = vi.fn();
    const onCloseTab = vi.fn();

    const { rerender } = render(
      <IdeHeaderPanel
        activeFile="about"
        openTabs={["about", "skills"]}
        terminalOpen={false}
        onOpenFile={onOpenFile}
        onCloseTab={onCloseTab}
        onToggleTerminal={vi.fn()}
        onSearchClick={vi.fn()}
      />,
    );

    await user.click(within(screen.getByRole("group", { name: /open workspace tabs/i })).getByRole("button", { name: /^skills\.ts$/i }));
    expect(onOpenFile).toHaveBeenCalledWith("skills");

    await user.click(screen.getByLabelText("Close skills.ts"));
    expect(onCloseTab).toHaveBeenCalledWith("skills");

    // Single tab hides close buttons
    rerender(
      <IdeHeaderPanel
        activeFile="about"
        openTabs={["about"]}
        terminalOpen={false}
        onOpenFile={onOpenFile}
        onCloseTab={onCloseTab}
        onToggleTerminal={vi.fn()}
        onSearchClick={vi.fn()}
      />,
    );
    expect(screen.queryByLabelText("Close about.json")).not.toBeInTheDocument();
  });

  it("ProjectDetails toggles Preview/Architecture and prevents self-recursive iframe", async () => {
    const user = userEvent.setup();
    const project = {
      ...portfolioData.projectsSection.categories[0]!.projects[0]!,
      demo: "https://hetulmistry.tech/",
      previewImage: undefined,
    };

    // Simulate production origin matching project.demo to test self-embed guard
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: new URL("https://hetulmistry.tech/"),
    });

    try {
      render(
        <MotionProvider>
          <ProjectDetails
            project={project}
            commits={fallbackActivityData[project.id] ?? []}
            isLoading={false}
          />
        </MotionProvider>,
      );

      // Should NOT self-embed https://hetulmistry.tech/ in an iframe
      expect(document.querySelector("iframe")).toBeNull();
      expect(
        screen.getByText(/currently viewing this live application/i),
      ).toBeInTheDocument();

      // Switch to Architecture tab
      await user.click(screen.getByRole("button", { name: /Architecture/i }));
      expect(screen.getByText(/System Architecture Layers/i)).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it("ProjectDetails shows a linked screenshot when a demo blocks embedding", () => {
    const project = {
      ...portfolioData.projectsSection.categories[0]!.projects[0]!,
      demo: "https://example.com/",
      previewImage: "/previews/example.jpg",
    };
    render(
      <MotionProvider>
        <ProjectDetails project={project} commits={[]} isLoading={false} />
      </MotionProvider>,
    );

    expect(document.querySelector("iframe")).toBeNull();
    expect(
      screen.getByRole("link", { name: `Open ${project.title} live site` }),
    ).toHaveAttribute("href", "https://example.com/");
  });

  it("Skills keys report which projects use the pressed skill", async () => {
    const user = userEvent.setup();
    const { container } = render(<Skills embedded />);

    await user.click(screen.getByRole("button", { name: "Redis" }));
    expect(container).toHaveTextContent(/grep -r "Redis".*used in Stylenome/);

    await user.click(screen.getByRole("button", { name: "Pandas" }));
    expect(container).toHaveTextContent(/grep -r "Pandas".*no match/);
    expect(container).not.toHaveTextContent(/used in Stylenome/);
  });

  it("GitHubContributions renders 371 cells with ONE delegated tooltip on hover", async () => {
    const contributions = Array.from({ length: 371 }, (_, idx) => {
      const d = new Date(Date.UTC(2025, 0, 1 + idx));
      return {
        date: d.toISOString().slice(0, 10),
        count: idx % 5,
        level: idx % 5,
      };
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ contributions }),
      }),
    );

    render(
      <GitHubContributions
        username="test-user-cache-check"
        githubProfileUrl="https://github.com/HetulMistry"
      />,
    );

    await waitFor(() => {
      expect(document.querySelectorAll("rect[data-date]").length).toBe(371);
    });

    // No 371 Radix tooltips rendered initially
    expect(screen.queryByRole("tooltip")).toBeNull();

    const firstCell = document.querySelector("rect[data-date='2025-01-01']")!;
    fireEvent.mouseOver(firstCell);
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent(/0 contributions on Jan 1, 2025/i);

    fireEvent.mouseLeave(firstCell.closest(".relative")!);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("useActivityData & useTotalCommits deduplicate requests and fall back safely on network failure", async () => {
    vi.resetModules();
    const fetchMock = vi.fn().mockRejectedValue(new Error("Offline"));
    vi.stubGlobal("fetch", fetchMock);

    const { useActivityData } = await import("../../src/hooks/useActivityData");
    const { useTotalCommits } = await import("../../src/hooks/useTotalCommits");

    const act1 = renderHook(() => useActivityData());
    const act2 = renderHook(() => useActivityData());
    const tot1 = renderHook(() => useTotalCommits());

    await waitFor(() => expect(act1.result.current.isLoading).toBe(false));
    await waitFor(() => expect(tot1.result.current.isLoading).toBe(false));

    expect(act1.result.current.data["stylenome"]?.length).toBeGreaterThan(0);
    expect(act2.result.current.data).toEqual(act1.result.current.data);
    expect(tot1.result.current.totalCommits).toBe(0);
    expect(tot1.result.current.isFallback).toBe(true);
    // In-flight deduplication: /api/github/commits called ONCE across 2 hook mounts
    const commitCalls = fetchMock.mock.calls.filter((c) =>
      String(c[0]).includes("/api/github/commits"),
    );
    expect(commitCalls.length).toBe(1);
  });

  it("PortfolioIDE renders fallback IDE showcase with mobile file chips", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 404, statusText: "Not Found" }),
    );

    render(
      <MemoryRouter>
      <MotionProvider>
        <PortfolioIDE
          activeFile="about"
          openTabs={["about", "skills"]}
          terminalOpen
          externalCommand={null}
          onOpenFile={vi.fn()}
          onCloseTab={vi.fn()}
          onToggleTerminal={vi.fn()}
          onSearchClick={vi.fn()}
          onScrollTop={vi.fn()}
        />
      </MotionProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Workspace & IDE Showcase")).toBeInTheDocument();
    });
    expect(screen.getByText("UTF-8")).toBeInTheDocument();
  });

  it("uses a straight left accent border on explorer items and a filled row on command items", () => {
    render(
      <>
        <IdeExplorerPanel activeFile="about" onOpenFile={vi.fn()} />
        <Command>
          <CommandList>
            <CommandItem>Test Item</CommandItem>
          </CommandList>
        </Command>
      </>,
    );

    const activeExplorerBtn = screen.getByRole("button", { name: "about.json" });
    expect(activeExplorerBtn.className).toContain("rounded-none");
    expect(activeExplorerBtn.className).toContain("border-l-2");
    expect(activeExplorerBtn.className).not.toContain("rounded-md");

    const cmdItem = screen.getByText("Test Item").closest("[data-slot='command-item']")!;
    expect(cmdItem.className).toContain("menu-row");
    expect(cmdItem.className).not.toContain("border-l-2");
  });

  it("ErrorBoundary records lastError in sessionStorage and redirects to /500", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const replaceSpy = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, replace: replaceSpy },
    });

    function Boom(): React.ReactNode {
      throw new Error("Simulated test boom");
    }

    try {
      render(
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>,
      );

      expect(replaceSpy).toHaveBeenCalledWith("/500");
      const saved = JSON.parse(sessionStorage.getItem("lastError") || "{}");
      expect(saved.message).toBe("Simulated test boom");
    } finally {
      consoleSpy.mockRestore();
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it("LazySection renders skeleton until revealPortfolioSection triggers hydration", async () => {
    render(
      <>
        <SpatialIDESkeleton />
        <LazySection id="about" fallback={<AboutSkeleton />}>
          <div data-testid="lazy-about-body">About Hydrated</div>
        </LazySection>
      </>,
    );

    expect(screen.getByLabelText("Loading 3D Spatial IDE")).toBeInTheDocument();
    expect(screen.queryByTestId("lazy-about-body")).toBeNull();

    act(() => {
      revealPortfolioSection("skills");
    });
    expect(screen.queryByTestId("lazy-about-body")).toBeNull();

    act(() => {
      revealPortfolioSection("about");
    });

    await waitFor(() => {
      expect(screen.getByTestId("lazy-about-body")).toBeInTheDocument();
    });
  });

  it("switches dark and light themes cleanly and updates IDE header toggle", async () => {
    localStorage.clear();
    expect(initTheme()).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    render(
      <IdeHeaderPanel
        activeFile="about"
        openTabs={["about"]}
        terminalOpen={false}
        onOpenFile={vi.fn()}
        onCloseTab={vi.fn()}
        onToggleTerminal={vi.fn()}
        onSearchClick={vi.fn()}
      />,
    );

    const toggleBtn = screen.getByRole("button", { name: /switch to light theme/i });
    fireEvent.click(toggleBtn);
    expect(getTheme()).toBe("light");
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(localStorage.getItem("portfolio-theme")).toBe("light");
    expect(screen.getByRole("button", { name: /switch to dark theme/i })).toBeInTheDocument();

    act(() => {
      expect(toggleTheme()).toBe("dark");
      setTheme("dark");
    });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
