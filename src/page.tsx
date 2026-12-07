import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  ArrowUp,
  ArrowUpRight,
  Copy,
  Cpu,
  FileCode2,
  FileJson,
  FileText,
  FolderGit2,
  Mail,
  Search,
  Terminal as TerminalIcon,
  User,
} from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import Hero from "@/components/Hero";
import type {
  TerminalCommandRequest,
  WorkspaceFileId,
} from "@/components/IdeTerminal";
import Navbar from "@/components/Navbar";
import { portfolioData } from "@/data/portfolioData";
import {
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

const About = lazy(() => import("@/components/About"));
const Skills = lazy(() => import("@/components/Skills"));
const Contact = lazy(() => import("@/components/Contact"));
const PortfolioIDE = lazy(() => import("@/components/PortfolioIDE"));
const RuntimeCanvas = lazy(
  () => import("@/components/3d/runtime/RuntimeCanvas"),
);

type NetworkInformation = {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: "change", listener: () => void) => void;
  removeEventListener?: (type: "change", listener: () => void) => void;
};

const SectionDivider = () => (
  <div className="mx-auto max-w-7xl px-6">
    <div className="h-px bg-white/10" />
  </div>
);

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

const allProjects = portfolioData.projectsSection.categories.flatMap(
  (category) => category.projects,
);

function getProjectFileIcon(filename: string) {
  if (filename.endsWith(".tsx")) {
    return <FileCode2 className="text-sky-400!" />;
  }
  if (filename.endsWith(".ts")) {
    return <FileCode2 className="text-indigo-400!" />;
  }
  if (filename.endsWith(".js")) {
    return <FileCode2 className="text-amber-400!" />;
  }
  return <FileText className="text-emerald-400!" />;
}

export default function Portfolio() {
  const [activeOverlay, setActiveOverlay] = useState<
    "palette" | "mobile-menu" | null
  >(null);
  const [activeFile, setActiveFile] = useState<WorkspaceFileId>(
    `project:${allProjects[0]?.id ?? "portfolio-website"}`,
  );
  const [openTabs, setOpenTabs] = useState<WorkspaceFileId[]>([
    `project:${allProjects[0]?.id ?? "portfolio-website"}`,
    "about",
    "skills",
    "contact",
  ]);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [externalCommand, setExternalCommand] =
    useState<TerminalCommandRequest | null>(null);
  const [canRenderRuntime, setCanRenderRuntime] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const paletteOpen = activeOverlay === "palette";
  const location = useLocation();

  const openFileInIDE = useCallback((fileId: WorkspaceFileId) => {
    setActiveFile(fileId);
    setOpenTabs((prev) => (prev.includes(fileId) ? prev : [...prev, fileId]));
  }, []);

  const closeTabInIDE = useCallback(
    (fileId: WorkspaceFileId) => {
      setOpenTabs((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((id) => id !== fileId);
        if (activeFile === fileId) {
          queueMicrotask(() => setActiveFile(next[next.length - 1]));
        }
        return next;
      });
    },
    [activeFile],
  );

  const runTerminalCommand = useCallback((command: string) => {
    setTerminalOpen(true);
    setExternalCommand({ id: Date.now(), command });
    scrollTo("projects");
  }, []);

  const handleToggleTerminal = useCallback(() => {
    setTerminalOpen((prev) => !prev);
  }, []);

  const handleNavbarToggleTerminal = useCallback(() => {
    setTerminalOpen((prev) => !prev);
    scrollTo("projects");
  }, []);

  const handleSearchClick = useCallback(() => {
    setActiveOverlay("palette");
  }, []);

  const handleScrollTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleMobileOpenChange = useCallback((open: boolean) => {
    setActiveOverlay(open ? "mobile-menu" : null);
  }, []);

  const handleInspectNextSection = useCallback(() => {
    scrollTo("projects");
  }, []);

  const handleClickPanel = useCallback((panel: string) => {
    if (panel === "terminal") {
      setTerminalOpen(true);
    }
    scrollTo("projects");
  }, []);

  const handleContextLost = useCallback(() => {
    setContextLost(true);
  }, []);

  useEffect(() => {
    const hash = location.hash;
    if (!hash) return;

    const targetId = hash.replace("#", "");
    if (!targetId) return;

    const element = document.getElementById(targetId);
    if (element) {
      const timer = setTimeout(() => {
        element.scrollIntoView({ behavior: "smooth" });
      }, 100);
      return () => clearTimeout(timer);
    }

    let attempts = 0;
    const maxAttempts = 50;
    const interval = setInterval(() => {
      const el = document.getElementById(targetId);
      if (el) {
        clearInterval(interval);
        setTimeout(() => {
          el.scrollIntoView({ behavior: "smooth" });
        }, 100);
      }
      attempts++;
      if (attempts >= maxAttempts) {
        clearInterval(interval);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [location.hash]);

  useEffect(() => {
    const preload = () => {
      void import("@/components/About");
      void import("@/components/Skills");
      void import("@/components/Contact");
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(preload, { timeout: 1200 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preload, 250);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const mobileQuery = window.matchMedia("(max-width: 767px)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection =
      "connection" in navigator
        ? (navigator as Navigator & { connection?: NetworkInformation })
            .connection
        : undefined;

    const updatePreference = () => {
      const effectiveType = connection?.effectiveType ?? "";
      const isLowData =
        connection?.saveData === true || /2g/.test(effectiveType);
      let isFramed: boolean;
      try {
        isFramed = window.self !== window.top;
      } catch {
        isFramed = true;
      }

      setReducedMotion(motionQuery.matches);
      setCanRenderRuntime(
        !mobileQuery.matches && !motionQuery.matches && !isLowData && !isFramed,
      );
    };

    updatePreference();

    mobileQuery.addEventListener("change", updatePreference);
    motionQuery.addEventListener("change", updatePreference);
    connection?.addEventListener?.("change", updatePreference);

    return () => {
      mobileQuery.removeEventListener("change", updatePreference);
      motionQuery.removeEventListener("change", updatePreference);
      connection?.removeEventListener?.("change", updatePreference);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActiveOverlay((prev) => (prev === "palette" ? null : "palette"));
      } else if (e.ctrlKey && e.key === "`") {
        e.preventDefault();
        setTerminalOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const show3DHero = canRenderRuntime && !contextLost;

  const ideProps = useMemo(
    () => ({
      activeFile,
      openTabs,
      terminalOpen,
      externalCommand,
      onOpenFile: openFileInIDE,
      onCloseTab: closeTabInIDE,
      onToggleTerminal: handleToggleTerminal,
      onSearchClick: handleSearchClick,
      onScrollTop: handleScrollTop,
    }),
    [
      activeFile,
      closeTabInIDE,
      externalCommand,
      handleScrollTop,
      handleSearchClick,
      handleToggleTerminal,
      openFileInIDE,
      openTabs,
      terminalOpen,
    ],
  );

  const close = () => setActiveOverlay(null);
  const run = (fn: () => void) => {
    close();
    fn();
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          className={`relative min-h-screen ${
            show3DHero ? "runtime-3d-on" : "runtime-3d-off"
          }`}
        >
          {show3DHero && (
            <Suspense fallback={null}>
              <RuntimeCanvas
                reducedMotion={reducedMotion}
                ideProps={ideProps}
                onClickPanel={handleClickPanel}
                onContextLost={handleContextLost}
              />
            </Suspense>
          )}

          <main
            className={`relative z-10 min-h-screen overflow-x-hidden ${
              show3DHero ? "pointer-events-none" : ""
            }`}
          >
            <CommandDialog
              open={paletteOpen}
              onOpenChange={(open) =>
                setActiveOverlay(open ? "palette" : null)
              }
              title="Command Palette"
              description="Navigate sections, open files in the IDE showcase, run terminal commands, or open links."
            >
              <CommandInput placeholder="Search sections, IDE files, or terminal commands..." />
              <CommandList>
                <CommandEmpty>No matching commands or files.</CommandEmpty>

                <CommandGroup heading="Navigate Sections">
                  <CommandItem onSelect={() => run(() => scrollTo("about"))}>
                    <User />
                    <span>About</span>
                    <span className="truncate text-xs text-slate-500">
                      Developer profile &amp; commit graph
                    </span>
                    <CommandShortcut>#about</CommandShortcut>
                  </CommandItem>
                  <CommandItem onSelect={() => run(() => scrollTo("skills"))}>
                    <Cpu />
                    <span>Skills</span>
                    <span className="truncate text-xs text-slate-500">
                      Stack &amp; tooling
                    </span>
                    <CommandShortcut>#skills</CommandShortcut>
                  </CommandItem>
                  <CommandItem onSelect={() => run(() => scrollTo("projects"))}>
                    <FolderGit2 />
                    <span>IDE Showcase</span>
                    <span className="truncate text-xs text-slate-500">
                      Workspace explorer &amp; terminal
                    </span>
                    <CommandShortcut>#projects</CommandShortcut>
                  </CommandItem>
                  <CommandItem onSelect={() => run(() => scrollTo("contact"))}>
                    <Mail />
                    <span>Contact</span>
                    <span className="truncate text-xs text-slate-500">
                      Socials &amp; email
                    </span>
                    <CommandShortcut>#contact</CommandShortcut>
                  </CommandItem>
                </CommandGroup>

                <CommandSeparator />

                <CommandGroup heading="Open in IDE Showcase">
                  <CommandItem
                    onSelect={() =>
                      run(() => {
                        openFileInIDE("about");
                        scrollTo("projects");
                      })
                    }
                  >
                    <FileJson className="text-amber-400!" />
                    <span className="font-mono text-xs text-amber-300">
                      about.json
                    </span>
                    <span className="truncate text-slate-400">
                      Open profile in IDE
                    </span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      run(() => {
                        openFileInIDE("skills");
                        scrollTo("projects");
                      })
                    }
                  >
                    <Cpu className="text-purple-400!" />
                    <span className="font-mono text-xs text-purple-300">
                      skills.ts
                    </span>
                    <span className="truncate text-slate-400">
                      Open stack in IDE
                    </span>
                  </CommandItem>
                  {allProjects.map((project) => (
                    <CommandItem
                      key={project.id}
                      onSelect={() =>
                        run(() => {
                          openFileInIDE(`project:${project.id}`);
                          scrollTo("projects");
                        })
                      }
                    >
                      {getProjectFileIcon(project.filename)}
                      <span className="font-mono text-xs text-sky-400">
                        {project.filename}
                      </span>
                      <span className="truncate text-slate-300">
                        {project.title}
                      </span>
                      <CommandShortcut>
                        {project.status === "live"
                          ? "live"
                          : project.status === "working"
                            ? "active"
                            : "soon"}
                      </CommandShortcut>
                    </CommandItem>
                  ))}
                  <CommandItem
                    onSelect={() =>
                      run(() => {
                        openFileInIDE("contact");
                        scrollTo("projects");
                      })
                    }
                  >
                    <Mail className="text-emerald-400!" />
                    <span className="font-mono text-xs text-emerald-300">
                      contact.tsx
                    </span>
                    <span className="truncate text-slate-400">
                      Open contact in IDE
                    </span>
                  </CommandItem>
                </CommandGroup>

                <CommandSeparator />

                <CommandGroup heading="Terminal Commands">
                  <CommandItem
                    onSelect={() =>
                      run(() => {
                        setTerminalOpen((prev) => !prev);
                        scrollTo("projects");
                      })
                    }
                  >
                    <TerminalIcon />
                    <span>Toggle IDE Terminal</span>
                    <CommandShortcut>^`</CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    onSelect={() => run(() => runTerminalCommand("whoami"))}
                  >
                    <TerminalIcon className="text-emerald-400!" />
                    <span className="font-mono text-xs">$ whoami</span>
                    <span className="truncate text-xs text-slate-500">
                      Print developer summary
                    </span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() => run(() => runTerminalCommand("skills"))}
                  >
                    <TerminalIcon className="text-purple-400!" />
                    <span className="font-mono text-xs">$ skills</span>
                    <span className="truncate text-xs text-slate-500">
                      List tech stack in terminal
                    </span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() => run(() => runTerminalCommand("git log"))}
                  >
                    <TerminalIcon className="text-sky-400!" />
                    <span className="font-mono text-xs">$ git log</span>
                    <span className="truncate text-xs text-slate-500">
                      Show recent repo commits
                    </span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() => run(() => runTerminalCommand("help"))}
                  >
                    <TerminalIcon className="text-slate-400!" />
                    <span className="font-mono text-xs">$ help</span>
                    <span className="truncate text-xs text-slate-500">
                      List all shell commands
                    </span>
                  </CommandItem>
                </CommandGroup>

                <CommandSeparator />

                <CommandGroup heading="Links">
                  <CommandItem
                    onSelect={() =>
                      run(() =>
                        window.open(
                          portfolioData.personal.githubProfileUrl,
                          "_blank",
                        ),
                      )
                    }
                  >
                    <FaGithub />
                    <span>Open GitHub</span>
                    <ArrowUpRight className="ml-auto size-3.5 text-slate-500" />
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      run(() =>
                        window.open(
                          portfolioData.personal.linkedinUrl,
                          "_blank",
                        ),
                      )
                    }
                  >
                    <FaLinkedin />
                    <span>Open LinkedIn</span>
                    <ArrowUpRight className="ml-auto size-3.5 text-slate-500" />
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      run(() =>
                        navigator.clipboard.writeText(
                          portfolioData.personal.email,
                        ),
                      )
                    }
                  >
                    <Copy />
                    <span>Copy email</span>
                    <span className="truncate font-mono text-xs text-slate-500">
                      {portfolioData.personal.email}
                    </span>
                    <CommandShortcut>copy</CommandShortcut>
                  </CommandItem>
                </CommandGroup>
              </CommandList>
              <CommandFooter>
                <div className="flex items-center gap-3">
                  <span>↑↓ navigate</span>
                  <span>↵ select</span>
                  <span>esc close</span>
                </div>
                <span className="text-sky-400/80">
                  ~/{portfolioData.personal.githubUsername}
                </span>
              </CommandFooter>
            </CommandDialog>

            <Navbar
              mobileOpen={activeOverlay === "mobile-menu"}
              onMobileOpenChange={handleMobileOpenChange}
              onSearchClick={handleSearchClick}
              onToggleTerminal={handleNavbarToggleTerminal}
            />

            <Hero
              canRenderScene={canRenderRuntime && !contextLost}
              onInspectNextSection={handleInspectNextSection}
            />

            {show3DHero ? (
              <section
                id="projects"
                aria-label="Workspace & IDE Showcase"
                className="section-shell pointer-events-none"
              >
                <div className="mx-auto max-w-7xl px-6">
                  <div className="section-heading pointer-events-auto relative z-20 mb-6!">
                    <span className="section-kicker">
                      // {portfolioData.projectsSection.title}
                    </span>
                    <h2>{portfolioData.projectsSection.subtitle}</h2>
                    <p>{portfolioData.projectsSection.description}</p>
                  </div>

                  {/* Layout slot where the 5 floating 3D IDE panels join edge-to-edge */}
                  <div
                    id="projects-ide-slot"
                    className="w-full"
                    style={{ height: "min(640px, max(480px, calc(100vh - 260px)))" }}
                  />

                  <div className="pointer-events-auto relative z-20 mt-8">
                    <a
                      href={`${portfolioData.personal.githubProfileUrl}?tab=repositories`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/8"
                    >
                      <FolderGit2 size={17} />
                      {portfolioData.projectsSection.viewAllReposText}
                      <ArrowUpRight size={15} />
                    </a>
                  </div>
                </div>
              </section>
            ) : (
              <div className="pointer-events-auto">
                <Suspense fallback={null}>
                  <PortfolioIDE {...ideProps} />
                </Suspense>
              </div>
            )}

            <div className="pointer-events-auto relative z-20">
              <SectionDivider />
              <Suspense fallback={null}>
                <About />
              </Suspense>
              <Suspense fallback={null}>
                <Skills />
              </Suspense>
              <SectionDivider />
              <Suspense fallback={null}>
                <Contact />
              </Suspense>
            </div>
          </main>
        </div>
      </ContextMenuTrigger>

      <ContextMenuContent className="w-60">
        <ContextMenuLabel>~/{portfolioData.personal.githubUsername}</ContextMenuLabel>
        <ContextMenuItem
          onSelect={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <ArrowUp />
          Back to Top
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => setActiveOverlay("palette")}>
          <Search />
          Command Palette
          <ContextMenuShortcut>⌘K</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem
          onSelect={() => {
            setTerminalOpen((prev) => !prev);
            scrollTo("projects");
          }}
        >
          <TerminalIcon />
          {terminalOpen ? "Hide IDE Terminal" : "Open IDE Terminal"}
          <ContextMenuShortcut>^`</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem
          onSelect={() =>
            navigator.clipboard.writeText(portfolioData.personal.email)
          }
        >
          <Copy />
          Copy Email
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuLabel>Sections</ContextMenuLabel>
        <ContextMenuItem onSelect={() => scrollTo("about")}>
          <User />
          About
          <ContextMenuShortcut>#about</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => scrollTo("skills")}>
          <Cpu />
          Skills
          <ContextMenuShortcut>#skills</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => scrollTo("projects")}>
          <FolderGit2 />
          IDE Showcase
          <ContextMenuShortcut>#projects</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => scrollTo("contact")}>
          <Mail />
          Contact
          <ContextMenuShortcut>#contact</ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
