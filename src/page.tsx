import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { getPerfTier } from "@/lib/perfTier";
import { hasHardwareWebGL } from "@/lib/webglSupport";
import { useLocation } from "react-router-dom";
import {
  ArrowUp,
  ArrowUpRight,
  Copy,
  Cpu,
  FolderGit2,
  Mail,
  Moon,
  Search,
  Sun,
  Terminal as TerminalIcon,
  User,
} from "lucide-react";
import Hero from "@/components/Hero";
import type {
  TerminalCommandRequest,
  WorkspaceFileId,
} from "@/components/IdeTerminal";
import Navbar from "@/components/Navbar";
import { portfolioData } from "@/data/portfolioData";
import { HOME_TITLE, findSeoRouteByPath } from "@/data/seoRoutes";
import { toggleTheme, useTheme } from "@/lib/theme";
import { resolveIdeSize, useIdeSize, useViewportSize } from "@/lib/ideSize";
import { IdeResizeHandles } from "@/components/IdeResizeHandles";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { LazySection } from "@/components/ui/LazySection";
import { revealPortfolioSection } from "@/lib/section-reveal";
import {
  AboutSkeleton,
  ContactSkeleton,
  PortfolioIDESkeleton,
  SkillsSkeleton,
} from "@/components/ui/skeletons";

const About = lazy(() => import("@/components/About"));
const Skills = lazy(() => import("@/components/Skills"));
const Contact = lazy(() => import("@/components/Contact"));
const PortfolioIDE = lazy(() => import("@/components/PortfolioIDE"));
const RuntimeCanvas = lazy(
  () => import("@/components/3d/runtime/RuntimeCanvas"),
);
const CommandPaletteModal = lazy(
  () => import("@/components/CommandPaletteModal"),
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

function scrollToSection(id: string) {
  revealPortfolioSection(id);
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

const allProjects = portfolioData.projectsSection.categories.flatMap(
  (category) => category.projects,
);

export default function Portfolio() {
  const [activeOverlay, setActiveOverlay] = useState<
    "palette" | "mobile-menu" | null
  >(null);
  const [paletteMounted, setPaletteMounted] = useState(false);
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
  const [runtimeMounted, setRuntimeMounted] = useState(false);
  const [runtimeReady, setRuntimeReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const paletteOpen = activeOverlay === "palette";
  const location = useLocation();
  const { isLight } = useTheme();
  const ideSize = useIdeSize();
  const { vw, vh } = useViewportSize();
  const resolved = resolveIdeSize(ideSize, vw, vh);

  const openPalette = useCallback(() => {
    setPaletteMounted(true);
    setActiveOverlay("palette");
  }, []);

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
    scrollToSection("projects");
  }, []);

  const handleToggleTerminal = useCallback(() => {
    setTerminalOpen((prev) => !prev);
  }, []);

  const handleNavbarToggleTerminal = useCallback(() => {
    setTerminalOpen((prev) => !prev);
    scrollToSection("projects");
  }, []);

  const handleScrollTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleMobileOpenChange = useCallback((open: boolean) => {
    setActiveOverlay(open ? "mobile-menu" : null);
  }, []);

  const handleInspectNextSection = useCallback(() => {
    setRuntimeMounted(true);
    scrollToSection("projects");
  }, []);

  const handleClickPanel = useCallback((panel: string) => {
    if (panel === "terminal") {
      setTerminalOpen(true);
    }
    scrollToSection("projects");
  }, []);

  const handleContextLost = useCallback(() => {
    setContextLost(true);
  }, []);

  const handleRuntimeReady = useCallback(() => {
    setRuntimeReady(true);
  }, []);

  // Section routes (/projects, /about, ...) and legacy #hash links both scroll
  // to their section on the single portfolio page.
  const routeSection = findSeoRouteByPath(location.pathname);
  const targetSectionId =
    location.hash.replace("#", "") || routeSection?.sectionId || "";

  useEffect(() => {
    document.title = routeSection?.title ?? HOME_TITLE;
  }, [routeSection]);

  useEffect(() => {
    const targetId = targetSectionId;
    if (!targetId) return;

    revealPortfolioSection(targetId);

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
  }, [targetSectionId, location.key]);

  useEffect(() => {
    // The 3D runtime is composed for desktop widths; phones and tablets get the 2D layout.
    const compactQuery = window.matchMedia("(max-width: 1023px)");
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
        !compactQuery.matches &&
          !motionQuery.matches &&
          !isLowData &&
          !isFramed &&
          getPerfTier() !== "low" &&
          hasHardwareWebGL(),
      );
    };

    updatePreference();

    compactQuery.addEventListener("change", updatePreference);
    motionQuery.addEventListener("change", updatePreference);
    connection?.addEventListener?.("change", updatePreference);

    return () => {
      compactQuery.removeEventListener("change", updatePreference);
      motionQuery.removeEventListener("change", updatePreference);
      connection?.removeEventListener?.("change", updatePreference);
    };
  }, []);

  // Defer heavy Three.js / 3D RuntimeCanvas mount until after Hero first paint
  // so FCP/LCP and initial interaction stay immediate while skeleton is shown.
  useEffect(() => {
    if (!canRenderRuntime || contextLost) return;
    if (runtimeMounted) return;

    if (targetSectionId === "projects") {
      const id = window.setTimeout(() => setRuntimeMounted(true), 0);
      return () => window.clearTimeout(id);
    }

    // Wait until the page has loaded and the main thread is idle before
    // downloading/initializing the 3D scene chunks, so first paint and the
    // initial interaction window are never blocked by Three.js startup.
    let idleId = 0;
    let timerId = 0;
    const mount = () => setRuntimeMounted(true);
    const scheduleIdle = () => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(mount, { timeout: 2500 });
      } else {
        timerId = window.setTimeout(mount, 600);
      }
    };

    if (document.readyState === "complete") {
      scheduleIdle();
    } else {
      window.addEventListener("load", scheduleIdle, { once: true });
    }

    return () => {
      window.removeEventListener("load", scheduleIdle);
      if (idleId) window.cancelIdleCallback(idleId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, [canRenderRuntime, contextLost, targetSectionId, runtimeMounted]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteMounted(true);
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
      onSearchClick: openPalette,
      onScrollTop: handleScrollTop,
    }),
    [
      activeFile,
      closeTabInIDE,
      externalCommand,
      handleScrollTop,
      handleToggleTerminal,
      openFileInIDE,
      openPalette,
      openTabs,
      terminalOpen,
    ],
  );

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          className={`relative min-h-screen ${show3DHero ? "runtime-3d-on" : "runtime-3d-off"
            }`}
        >
          {show3DHero && runtimeMounted && (
            <Suspense fallback={null}>
              <RuntimeCanvas
                reducedMotion={reducedMotion}
                ideProps={ideProps}
                onClickPanel={handleClickPanel}
                onContextLost={handleContextLost}
                onReady={handleRuntimeReady}
              />
            </Suspense>
          )}

          {paletteMounted && (
            <Suspense fallback={null}>
              <CommandPaletteModal
                open={paletteOpen}
                onOpenChange={(open) =>
                  setActiveOverlay(open ? "palette" : null)
                }
                onNavigateSection={scrollToSection}
                onOpenFileInIDE={openFileInIDE}
                onToggleTerminal={handleToggleTerminal}
                onRunTerminalCommand={runTerminalCommand}
              />
            </Suspense>
          )}

          <Navbar
            mobileOpen={activeOverlay === "mobile-menu"}
            onMobileOpenChange={handleMobileOpenChange}
            onSearchClick={openPalette}
            onToggleTerminal={handleNavbarToggleTerminal}
          />

          <main
            className={`relative min-h-screen overflow-x-hidden ${show3DHero ? "pointer-events-none" : ""
              }`}
          >
            <Hero
              canRenderScene={show3DHero}
              runtimeReady={runtimeReady}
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
                    className="relative w-full"
                    style={
                      ideSize.w === null && ideSize.h === null
                        ? { height: "min(640px, max(480px, calc(100vh - 260px)))" }
                        : {
                            height: resolved.h,
                            width: resolved.w,
                            maxWidth: "none",
                            left: "50%",
                            marginLeft: -resolved.w / 2,
                          }
                    }
                  >
                    {runtimeReady && <IdeResizeHandles />}
                    {!runtimeReady && (
                      <div className="surface-card flex h-full w-full flex-col justify-between rounded-xl border border-white/10 p-5 opacity-60">
                        <div className="flex items-center justify-between border-b border-white/8 pb-4">
                          <span className="skeleton-block h-5 w-48 rounded" />
                          <span className="skeleton-block h-6 w-32 rounded" />
                        </div>
                        <div className="my-4 grid flex-1 gap-4 md:grid-cols-[220px_1fr]">
                          <div className="space-y-2.5 border-r border-white/8 pr-4">
                            <span className="skeleton-block block h-4 w-28 rounded" />
                            <span className="skeleton-block block h-5 w-full rounded" />
                            <span className="skeleton-block block h-5 w-5/6 rounded" />
                            <span className="skeleton-block block h-5 w-4/5 rounded" />
                          </div>
                          <div className="space-y-4">
                            <span className="skeleton-block block h-7 w-64 rounded" />
                            <span className="skeleton-block block h-4 w-full rounded" />
                            <span className="skeleton-block block h-44 w-full rounded-lg" />
                          </div>
                        </div>
                        <div className="flex items-center justify-between border-t border-white/8 pt-3">
                          <span className="skeleton-block h-3.5 w-32 rounded" />
                          <span className="skeleton-block h-3.5 w-24 rounded" />
                        </div>
                      </div>
                    )}
                  </div>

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
                <Suspense fallback={<PortfolioIDESkeleton />}>
                  <PortfolioIDE {...ideProps} />
                </Suspense>
              </div>
            )}

            <div className="pointer-events-auto relative z-20">
              <SectionDivider />
              <LazySection id="about" fallback={<AboutSkeleton />}>
                <About asSection={false} />
              </LazySection>
              <LazySection
                id="skills"
                className="section-shell relative"
                fallback={<SkillsSkeleton />}
              >
                <Skills asSection={false} />
              </LazySection>
              <SectionDivider />
              <LazySection id="contact" fallback={<ContactSkeleton />}>
                <Contact asSection={false} />
              </LazySection>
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
        <ContextMenuItem onSelect={openPalette}>
          <Search />
          Command Palette
          <ContextMenuShortcut>⌘K</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem
          onSelect={() => {
            setTerminalOpen((prev) => !prev);
            scrollToSection("projects");
          }}
        >
          <TerminalIcon />
          {terminalOpen ? "Hide IDE Terminal" : "Open IDE Terminal"}
          <ContextMenuShortcut>^`</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={toggleTheme}>
          {isLight ? <Moon /> : <Sun />}
          {isLight ? "Switch to Dark Theme" : "Switch to Light Theme"}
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
        <ContextMenuItem onSelect={() => scrollToSection("about")}>
          <User />
          About
          <ContextMenuShortcut>#about</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => scrollToSection("skills")}>
          <Cpu />
          Skills
          <ContextMenuShortcut>#skills</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => scrollToSection("projects")}>
          <FolderGit2 />
          IDE Showcase
          <ContextMenuShortcut>#projects</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => scrollToSection("contact")}>
          <Mail />
          Contact
          <ContextMenuShortcut>#contact</ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
