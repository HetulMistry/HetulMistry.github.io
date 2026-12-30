import { Link } from "react-router-dom";
import { STYLENOME_ROUTE } from "@/data/seoRoutes";
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m, type PanInfo } from "framer-motion";
import { PALETTE_KEYS } from "@/lib/shortcuts";
import { MotionProvider } from "@/lib/motion";
import { IdeBufferSkeleton } from "@/components/ui/skeletons";
import {
  Copy,
  Cpu,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCode2,
  FileJson,
  FileText,
  FolderOpen,
  FolderTree,
  GitBranch,
  GitCommitHorizontal,
  Globe,
  Mail,
  Maximize2,
  Minus,
  Search,
  Terminal as TerminalIcon,
  X,
} from "lucide-react";
import { ThemeControls } from "@/components/ThemeSwitcher";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { File, Folder, Tree } from "@/components/ui/file-tree";
import { ProjectDetails, ProjectFileIcon } from "@/components/Projects";
import {
  IdeTerminal,
  type TerminalCommandRequest,
  type WorkspaceFileId,
} from "@/components/IdeTerminal";
import { portfolioData, type Project } from "@/data/portfolioData";
import { useActivityData, type ActivityCommit } from "@/hooks/useActivityData";
import { openInBrowser, openPlayground, setExpanded } from "@/lib/ide/browserStore";
import { findEgg } from "@/lib/eggs";
import { languageFor } from "@/lib/ide/highlight";
import { parseCommitId, parseSourceId } from "@/lib/ide/repoSource";
import { SourceExplorer } from "@/components/ide/SourceExplorer";

const IdeBrowser = lazy(() => import("@/components/ide/BrowserPanel"));
const SourceView = lazy(() => import("@/components/ide/SourceView"));
const CommitView = lazy(() => import("@/components/ide/CommitView"));
const About = lazy(() => import("@/components/About"));
const Skills = lazy(() => import("@/components/Skills"));
const Contact = lazy(() => import("@/components/Contact"));

const { categories } = portfolioData.projectsSection;
const allProjects = categories.flatMap((c) => c.projects);
const projectMap = new Map<string, Project>(allProjects.map((p) => [p.id, p]));
const ALL_FOLDER_IDS = [
  "workspace-root",
  "projects-dir",
  ...categories.map((c) => c.id),
];

/** Buffers that manage their own scrolling and need a fixed height. */
const isToolBuffer = (fileId: WorkspaceFileId) => /^(browser$|source:|commit:)/.test(fileId);

/** The project a buffer belongs to, or the first one when it has none. */
function projectIdFor(fileId: WorkspaceFileId): string | undefined {
  return (
    parseSourceId(fileId)?.projectId ??
    parseCommitId(fileId)?.projectId ??
    (projectMap.get(fileId.replace("project:", "")) ?? allProjects[0])?.id
  );
}

export interface WorkspaceFileMeta {
  id: WorkspaceFileId;
  label: string;
  breadcrumb: string;
  language: string;
}

function getWorkspaceFileMeta(fileId: WorkspaceFileId): WorkspaceFileMeta {
  if (fileId === "browser") {
    return { id: fileId, label: "Browser", breadcrumb: "workspace > browser", language: "Web" };
  }
  const source = parseSourceId(fileId);
  if (source) {
    return {
      id: fileId,
      label: source.path.split("/").pop()!,
      breadcrumb: [source.projectId, ...source.path.split("/")].join(" > "),
      language: languageFor(source.path),
    };
  }
  const commit = parseCommitId(fileId);
  if (commit) {
    return {
      id: fileId,
      label: commit.sha.slice(0, 7),
      breadcrumb: `${commit.projectId} > commits > ${commit.sha.slice(0, 7)}`,
      language: "Diff",
    };
  }
  if (fileId === "about") {
    return {
      id: fileId,
      label: "about.json",
      breadcrumb: "src > about.json",
      language: "JSON",
    };
  }
  if (fileId === "skills") {
    return {
      id: fileId,
      label: "skills.ts",
      breadcrumb: "src > skills.ts",
      language: "TypeScript",
    };
  }
  if (fileId === "contact") {
    return {
      id: fileId,
      label: "contact.tsx",
      breadcrumb: "src > contact.tsx",
      language: "TypeScript React",
    };
  }
  const projectId = fileId.replace("project:", "");
  const project = projectMap.get(projectId) ?? allProjects[0];
  if (!project) {
    return {
      id: fileId,
      label: "empty.tsx",
      breadcrumb: "src > projects",
      language: "TypeScript React",
    };
  }
  const ext = project.filename.endsWith(".md")
    ? "Markdown"
    : project.filename.endsWith(".js")
      ? "JavaScript"
      : "TypeScript React";
  return {
    id: fileId,
    label: project.filename,
    breadcrumb: `src > projects > ${project.filename}`,
    language: ext,
  };
}

function WorkspaceFileIcon({ fileId }: { fileId: WorkspaceFileId }) {
  if (fileId === "browser") return <Globe size={14} className="shrink-0 text-sky-400" />;
  if (fileId.startsWith("commit:")) {
    return <GitCommitHorizontal size={14} className="shrink-0 text-amber-400" />;
  }
  if (fileId === "about") {
    return <FileJson size={14} className="shrink-0 text-amber-400" />;
  }
  if (fileId === "skills") {
    return <Cpu size={14} className="shrink-0 text-purple-400" />;
  }
  if (fileId === "contact") {
    return <Mail size={14} className="shrink-0 text-emerald-400" />;
  }
  const project = projectMap.get(fileId.replace("project:", ""));
  return project ? (
    <ProjectFileIcon filename={project.filename} />
  ) : (
    <FileText size={14} className="shrink-0 text-sky-400" />
  );
}

export interface PortfolioIDEProps {
  activeFile: WorkspaceFileId;
  openTabs: WorkspaceFileId[];
  terminalOpen: boolean;
  externalCommand: TerminalCommandRequest | null;
  onOpenFile: (fileId: WorkspaceFileId) => void;
  onCloseTab: (fileId: WorkspaceFileId) => void;
  onToggleTerminal: () => void;
  onSearchClick: () => void;
  onScrollTop: () => void;
}

export const IdeHeaderPanel = memo(function IdeHeaderPanel({
  activeFile,
  openTabs,
  terminalOpen,
  onOpenFile,
  onCloseTab,
  onToggleTerminal,
  onSearchClick,
  showTabs = true,
}: {
  activeFile: WorkspaceFileId;
  openTabs: WorkspaceFileId[];
  terminalOpen: boolean;
  onOpenFile: (fileId: WorkspaceFileId) => void;
  onCloseTab: (fileId: WorkspaceFileId) => void;
  onToggleTerminal: () => void;
  onSearchClick: () => void;
  showTabs?: boolean;
}) {
  const activeMeta = getWorkspaceFileMeta(activeFile);
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = tabsRef.current;
    const active = rail?.querySelector<HTMLElement>('[aria-current="true"]')?.parentElement;
    if (!rail || !active) return;
    const left = active.offsetLeft;
    if (left < rail.scrollLeft) rail.scrollLeft = left;
    else if (left + active.offsetWidth > rail.scrollLeft + rail.clientWidth) {
      rail.scrollLeft = left + active.offsetWidth - rail.clientWidth;
    }
  }, [activeFile]);

  return (
    <div className="flex h-full w-full flex-col bg-[#0a0e16]/98">
      {/* Title Bar */}
      <div className="flex h-[44px] items-center justify-between gap-3 border-b border-white/8 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="ide-lights group/lights -ml-1 flex shrink-0">
            {[
              {
                label: `Close ${activeMeta.label} tab`,
                color: "bg-[#ff5f57]/85",
                icon: X,
                run: () => {
                  if (openTabs.length > 1) onCloseTab(activeFile);
                  else findEgg("lasttab");
                },
              },
              {
                label: terminalOpen ? "Minimize terminal" : "Restore terminal",
                color: "bg-[#ffbd2e]/85",
                icon: Minus,
                run: onToggleTerminal,
              },
              {
                label: "Browser in a large window",
                color: "bg-[#28c840]/85",
                icon: Maximize2,
                run: () => {
                  onOpenFile("browser");
                  setExpanded(true);
                },
              },
            ].map(({ label, color, icon: Icon, run }) => (
              <button key={color} type="button" title={label} aria-label={label} onClick={run} className="grid h-6 w-[18px] place-items-center">
                <span className={`grid h-3 w-3 place-items-center rounded-full ${color}`}>
                  <Icon size={8} strokeWidth={3} className="text-[#000]/70 opacity-0 group-focus-within/lights:opacity-100 group-hover/lights:opacity-100" />
                </span>
              </button>
            ))}
          </div>
          <span className="truncate font-mono text-xs text-slate-400 select-none">
            ~/{portfolioData.personal.githubUsername}
          </span>
          <span className="hidden font-mono text-xs text-slate-600 sm:inline">
            /
          </span>
          <span className="hidden truncate font-mono text-xs text-slate-300 sm:inline">
            {activeMeta.breadcrumb}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onSearchClick}
            className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-2.5 py-1 font-mono text-[11px] text-slate-300 transition hover:border-sky-400/35 hover:text-white"
          >
            <Search size={12} className="text-sky-400" />
            <span className="hidden lg:inline">Go to file / command</span>
            <kbd className="rounded border border-white/10 bg-white/5 px-1 text-[10px] text-slate-400">
              {PALETTE_KEYS}
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => onOpenFile("browser")}
            aria-label="Open IDE browser"
            aria-pressed={activeFile === "browser"}
            className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/30 bg-sky-400/10 px-2.5 py-1 font-mono text-[11px] text-sky-300 transition hover:border-sky-400/60 hover:bg-sky-400/20 aria-pressed:bg-sky-400/20"
          >
            <Globe size={13} /> Browser
          </button>
          <button
            type="button"
            onClick={onToggleTerminal}
            aria-pressed={terminalOpen}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] transition ${
              terminalOpen
                ? "border-sky-400/40 bg-sky-400/12 text-sky-300"
                : "border-white/10 bg-white/4 text-slate-400 hover:text-white"
            }`}
          >
            <TerminalIcon size={12} />
            <span>Terminal</span>
          </button>

          <ThemeControls size="sm" />
        </div>
      </div>

      {/* Tabs Strip */}
      {showTabs && (
        <div
          ref={tabsRef}
          role="group"
          aria-label="Open workspace tabs"
          className="scrollbar-none relative flex h-[38px] items-center overflow-x-auto border-b border-white/8 bg-[#080b11]/85"
        >
          {openTabs.map((tabId) => {
            const meta = getWorkspaceFileMeta(tabId);
            const isActive = tabId === activeFile;
            return (
              <div
                key={tabId}
                className={`group flex h-full shrink-0 items-center border-r border-white/6 ${
                  isActive
                    ? "border-t-2 border-t-sky-400 bg-[#0d121d] text-white"
                    : "border-t-2 border-t-transparent text-slate-400 hover:bg-white/3 hover:text-slate-200"
                }`}
              >
                <button
                  type="button"
                  aria-current={isActive ? "true" : undefined}
                  onClick={() => onOpenFile(tabId)}
                  className="flex items-center gap-2 px-3.5 py-1.5 font-mono text-xs"
                >
                  <WorkspaceFileIcon fileId={tabId} />
                  <span>{meta.label}</span>
                </button>
                {openTabs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onCloseTab(tabId)}
                    aria-label={`Close ${meta.label}`}
                    className="mr-1.5 rounded p-0.5 text-slate-500 opacity-0 transition hover:bg-white/10 hover:text-white focus:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

export const IdeExplorerPanel = memo(function IdeExplorerPanel({
  activeFile,
  onOpenFile,
}: {
  activeFile: WorkspaceFileId;
  onOpenFile: (fileId: WorkspaceFileId) => void;
}) {
  const sourceProject = projectIdFor(activeFile);
  const handleTreeSelect = useCallback(
    (id: string) => {
      if (id === "about" || id === "skills" || id === "contact") {
        onOpenFile(id);
        return;
      }
      if (projectMap.has(id)) {
        onOpenFile(`project:${id}`);
      }
    },
    [onOpenFile],
  );

  return (
    <aside
      aria-label="Workspace file explorer"
      className="flex h-full w-full flex-col border-r border-white/8 bg-[#080b11]/98"
    >
      <div className="border-b border-white/6 px-4 py-2.5 font-mono text-[11px] font-semibold text-slate-500">
        Explorer
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        <Tree
          initialSelectedId={
            activeFile.startsWith("project:")
              ? activeFile.replace("project:", "")
              : activeFile
          }
          initialExpandedItems={ALL_FOLDER_IDS}
          sort="none"
          className="h-auto text-sm [&_[data-slot=scroll-area-viewport]>div]:block!"
        >
          <Folder
            value="workspace-root"
            element={portfolioData.personal.githubUsername.toLowerCase()}
          >
            <File
              value="about"
              isSelect={activeFile === "about"}
              fileIcon={<WorkspaceFileIcon fileId="about" />}
              handleSelect={handleTreeSelect}
              className={
                activeFile === "about"
                  ? "w-full rounded-none border-l-2 border-sky-400 bg-sky-400/12 px-2 py-1 text-white"
                  : "w-full rounded-none border-l-2 border-transparent px-2 py-1 text-slate-400 hover:bg-white/4 hover:text-slate-200"
              }
            >
              <span className="truncate font-mono text-xs">about.json</span>
            </File>
            <File
              value="skills"
              isSelect={activeFile === "skills"}
              fileIcon={<WorkspaceFileIcon fileId="skills" />}
              handleSelect={handleTreeSelect}
              className={
                activeFile === "skills"
                  ? "w-full rounded-none border-l-2 border-sky-400 bg-sky-400/12 px-2 py-1 text-white"
                  : "w-full rounded-none border-l-2 border-transparent px-2 py-1 text-slate-400 hover:bg-white/4 hover:text-slate-200"
              }
            >
              <span className="truncate font-mono text-xs">skills.ts</span>
            </File>

            <Folder value="projects-dir" element="projects">
              {categories.map((cat) => (
                <Folder key={cat.id} value={cat.id} element={cat.label}>
                  {cat.projects.map((p) => {
                    const selected = activeFile === `project:${p.id}`;
                    return (
                      <ContextMenu key={p.id}>
                        <ContextMenuTrigger asChild>
                          <File
                            value={p.id}
                            isSelect={selected}
                            fileIcon={<ProjectFileIcon filename={p.filename} />}
                            handleSelect={handleTreeSelect}
                            className={
                              selected
                                ? "w-full rounded-none border-l-2 border-sky-400 bg-sky-400/12 px-2 py-1 text-white"
                                : "w-full rounded-none border-l-2 border-transparent px-2 py-1 text-slate-400 hover:bg-white/4 hover:text-slate-200"
                            }
                          >
                            <span className="truncate font-mono text-xs">
                              {p.filename}
                            </span>
                          </File>
                        </ContextMenuTrigger>
                        <ContextMenuContent className="w-52">
                          <ContextMenuLabel className="truncate">
                            {p.filename}
                          </ContextMenuLabel>
                          <ContextMenuItem
                            onSelect={() => handleTreeSelect(p.id)}
                          >
                            <FolderOpen />
                            Open file
                          </ContextMenuItem>
                          {p.status === "live" && p.demo && (
                            <>
                              <ContextMenuSeparator />
                              <ContextMenuItem onSelect={() => {
                                openInBrowser(p.demo!);
                                onOpenFile("browser");
                              }}>
                                <Globe />
                                Open in IDE browser
                              </ContextMenuItem>
                              <ContextMenuItem
                                onSelect={() => window.open(p.demo, "_blank")}
                              >
                                <ExternalLink />
                                Open demo
                              </ContextMenuItem>
                              <ContextMenuItem
                                onSelect={() =>
                                  navigator.clipboard.writeText(p.demo!)
                                }
                              >
                                <Copy />
                                Copy demo URL
                              </ContextMenuItem>
                            </>
                          )}
                          {p.repo && (
                            <>
                              <ContextMenuSeparator />
                              <ContextMenuItem
                                onSelect={() => window.open(p.repo, "_blank")}
                              >
                                <GitBranch />
                                View on GitHub
                                <ExternalLink className="ml-auto size-3! opacity-50" />
                              </ContextMenuItem>
                            </>
                          )}
                        </ContextMenuContent>
                      </ContextMenu>
                    );
                  })}
                </Folder>
              ))}
            </Folder>

            <File
              value="contact"
              isSelect={activeFile === "contact"}
              fileIcon={<WorkspaceFileIcon fileId="contact" />}
              handleSelect={handleTreeSelect}
              className={
                activeFile === "contact"
                  ? "w-full rounded-none border-l-2 border-sky-400 bg-sky-400/12 px-2 py-1 text-white"
                  : "w-full rounded-none border-l-2 border-transparent px-2 py-1 text-slate-400 hover:bg-white/4 hover:text-slate-200"
              }
            >
              <span className="truncate font-mono text-xs">contact.tsx</span>
            </File>
          </Folder>
        </Tree>
        {sourceProject && (
          <div className="mt-3">
            <SourceExplorer
              projectId={sourceProject}
              activeFile={activeFile}
              onOpenFile={onOpenFile}
            />
          </div>
        )}
        <div className="mx-3 border-t border-white/8 pt-3">
          <div className="mb-1 px-1 font-mono text-[11px] font-semibold text-slate-500">
            Playground
          </div>
          <button
            type="button"
            onClick={() => { openPlayground("source"); onOpenFile("browser"); }}
            className="flex w-full items-center gap-2 px-2 py-1.5 font-mono text-xs text-slate-300 hover:bg-white/4 hover:text-white"
          >
            <FileCode2 size={14} className="text-amber-400" />
            index.html
          </button>
        </div>
      </div>
    </aside>
  );
});

export const IdeEditorPanel = memo(function IdeEditorPanel({
  activeFile,
  activityData,
  isLoading,
  deferPreview = false,
  browserOpen = false,
}: {
  activeFile: WorkspaceFileId;
  activityData: Record<string, ActivityCommit[]>;
  isLoading: boolean;
  deferPreview?: boolean;
  /** Keeps loaded pages alive behind other files while the browser tab exists. */
  browserOpen?: boolean;
}) {
  const activeProject = useMemo(() => {
    if (!activeFile.startsWith("project:")) return null;
    const id = activeFile.replace("project:", "");
    return projectMap.get(id) ?? allProjects[0];
  }, [activeFile]);

  return (
    <div className="h-full w-full overflow-y-auto bg-[#0b0f17]/98">
      <Suspense fallback={<IdeBufferSkeleton />}>
        {(browserOpen || activeFile === "browser") && (
          <div hidden={activeFile !== "browser"} className="h-full">
            <IdeBrowser />
          </div>
        )}
        {activeFile.startsWith("source:") && <SourceView fileId={activeFile} />}
        {activeFile.startsWith("commit:") && <CommitView fileId={activeFile} />}
        {activeFile === "about" && <About embedded />}
        {activeFile === "skills" && <Skills embedded />}
        {activeFile === "contact" && <Contact embedded />}
        {activeProject && (
          <ProjectDetails
            project={activeProject}
            commits={activityData[activeProject.id] ?? []}
            isLoading={isLoading}
            deferPreview={deferPreview}
            ideMode
          />
        )}
      </Suspense>
    </div>
  );
});

export const IdeStatusPanel = memo(function IdeStatusPanel({
  activeFile,
  terminalOpen,
  onToggleTerminal,
}: {
  activeFile: WorkspaceFileId;
  terminalOpen: boolean;
  onToggleTerminal: () => void;
}) {
  const activeMeta = getWorkspaceFileMeta(activeFile);

  return (
    <div className="flex h-full w-full items-center justify-between gap-2 whitespace-nowrap border-t border-white/8 bg-[#070a10] px-3 font-mono text-[11px] text-slate-500 sm:px-4">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <span className="inline-flex items-center gap-1.5 text-sky-400">
          <GitBranch size={11} />
          main
        </span>
        <span className="hidden sm:inline">{allProjects.length + 4} workspace files</span>
      </div>
      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        {activeFile !== "browser" && <span className="hidden sm:inline">UTF-8</span>}
        <span className="text-slate-300">{activeMeta.language}</span>
        <button
          type="button"
          onClick={onToggleTerminal}
          className="text-slate-400 transition hover:text-sky-300"
        >
          {terminalOpen ? "Hide Terminal" : "Show Terminal"}
        </button>
      </div>
    </div>
  );
});


function useIsPhone() {
  const [phone, setPhone] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const on = () => setPhone(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}

/**
 * Phone-native IDE: swipe the editor to flip between files, a thumb-reach dock
 * for files / prev / next / terminal, and the explorer as a bottom sheet.
 */
function PocketIDE(props: PortfolioIDEProps & {
  files: WorkspaceFileId[];
  activityData: Record<string, ActivityCommit[]>;
  isLoading: boolean;
}) {
  const { activeFile, onOpenFile } = props;
  // Source files and commits join the rail only while they are open.
  const files = useMemo(
    () => (props.files.includes(activeFile) ? props.files : [activeFile, ...props.files]),
    [activeFile, props.files],
  );
  const index = Math.max(0, files.indexOf(activeFile));
  const [sheet, setSheet] = useState(false);
  const [dir, setDir] = useState(1);
  const railRef = useRef<HTMLDivElement>(null);
  const meta = getWorkspaceFileMeta(activeFile);

  const go = useCallback(
    (next: number) => {
      const n = (next + files.length) % files.length;
      setDir(next >= index ? 1 : -1);
      onOpenFile(files[n]);
    },
    [files, index, onOpenFile],
  );

  useEffect(() => {
    const el = railRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    // Moves the strip only. scrollIntoView would also pull the page down on load.
    const strip = el?.parentElement;
    strip?.scrollTo?.({
      left: el!.offsetLeft - (strip.clientWidth - el!.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [activeFile]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 70 && Math.abs(info.velocity.x) < 450) return;
    go(index + (info.offset.x < 0 ? 1 : -1));
  };

  return (
    <div className="touch-ide surface-card relative overflow-visible rounded-2xl border border-white/12">
      {/* Compact title bar */}
      <div className="flex h-14 items-center justify-between gap-2 rounded-t-2xl border-b border-white/8 bg-[#0a0e16] px-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="flex shrink-0 gap-1" aria-hidden>
            <span className="h-2 w-2 rounded-full bg-[#ff5f57]/85" />
            <span className="h-2 w-2 rounded-full bg-[#ffbd2e]/85" />
            <span className="h-2 w-2 rounded-full bg-[#28c840]/85" />
          </span>
          <span className="truncate font-mono text-[11px] text-slate-400">
            ~/{portfolioData.personal.githubUsername} / <span className="text-slate-200">{meta.label}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpenFile("browser")}
          aria-label="Open IDE browser"
          aria-pressed={activeFile === "browser"}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md border border-sky-400/30 bg-sky-400/10 px-2 font-mono text-[11px] text-sky-300"
        >
          <Globe size={14} /> Browser
        </button>
        <button
          type="button"
          onClick={props.onSearchClick}
          aria-label="Search files and commands"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/4 text-sky-400"
        >
          <Search size={14} />
        </button>
      </div>

      {/* Single file rail with progress */}
      <div className="relative border-b border-white/8 bg-[#080c13]">
        <div ref={railRef} className="scrollbar-none flex items-center gap-1.5 overflow-x-auto px-3 py-2">
          {files.map((id) => {
            const active = id === activeFile;
            return (
              <button
                key={id}
                type="button"
                aria-current={active}
                onClick={() => { setDir(files.indexOf(id) > index ? 1 : -1); onOpenFile(id); }}
                className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3.5 font-mono text-xs transition ${
                  active
                    ? "border-sky-400/50 bg-sky-400/15 text-white"
                    : "border-white/8 bg-white/3 text-slate-400"
                }`}
              >
                <WorkspaceFileIcon fileId={id} />
                {getWorkspaceFileMeta(id).label}
              </button>
            );
          })}
        </div>
        <span
          aria-hidden
          className="absolute bottom-0 left-0 h-px w-full origin-left bg-sky-400 transition-transform duration-300"
          style={{ transform: `scaleX(${(index + 1) / files.length})` }}
        />
      </div>

      {/* The dock sticks within this box, so it can never cover the file rail. */}
      <div className="relative">
      {/* Swipeable editor */}
      <div className="relative min-h-[460px] overflow-hidden bg-[#0b0f17]">
        <AnimatePresence initial={false} mode="popLayout" custom={dir}>
          <m.div
            key={activeFile}
            custom={dir}
            initial={{ opacity: 0, x: dir * 48 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -48 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className={isToolBuffer(activeFile) ? "h-[clamp(460px,68svh,680px)]" : undefined}
            drag={isToolBuffer(activeFile) ? false : "x"}
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.18}
            onDragEnd={onDragEnd}
            style={{ touchAction: isToolBuffer(activeFile) ? "auto" : "pan-y" }}
          >
            <IdeEditorPanel
              activeFile={activeFile}
              activityData={props.activityData}
              isLoading={props.isLoading}
              deferPreview
            />
          </m.div>
        </AnimatePresence>
      </div>

      <IdeTerminal
        isOpen={props.terminalOpen}
        onToggleOpen={props.onToggleTerminal}
        activeFile={activeFile}
        onOpenFile={onOpenFile}
        activityData={props.activityData}
        externalCommand={props.externalCommand}
        onScrollTop={props.onScrollTop}
      />

      {/* Thumb dock */}
      <div className="sticky bottom-3 z-30 mx-auto -mb-5 mt-3 flex w-fit items-center gap-1 rounded-full border border-white/12 bg-[#0a0e16] p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.9)]">
        <button type="button" onClick={() => setSheet(true)} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 font-mono text-[11px] text-slate-200 active:bg-white/10">
          <FolderTree size={15} className="text-sky-400" /> Files
        </button>
        <span className="h-5 w-px bg-white/10" aria-hidden />
        <button type="button" aria-label="Previous file" onClick={() => go(index - 1)} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-300 active:bg-white/10">
          <ChevronLeft size={18} />
        </button>
        <span className="min-w-[2.75rem] text-center font-mono text-[11px] tabular-nums text-slate-400">
          {index + 1}/{files.length}
        </span>
        <button type="button" aria-label="Next file" onClick={() => go(index + 1)} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-300 active:bg-white/10">
          <ChevronRight size={18} />
        </button>
        <span className="h-5 w-px bg-white/10" aria-hidden />
        <button
          type="button"
          aria-pressed={props.terminalOpen}
          aria-label="Toggle terminal"
          onClick={props.onToggleTerminal}
          className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${props.terminalOpen ? "bg-sky-400/15 text-sky-300" : "text-slate-300 active:bg-white/10"}`}
        >
          <TerminalIcon size={16} />
        </button>
      </div>
      </div>

      {/* Explorer bottom sheet */}
      <AnimatePresence>
        {sheet && (
          <>
            <m.button
              type="button"
              aria-label="Close file explorer"
              className="fixed inset-0 z-[60] bg-black/70"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setSheet(false)}
            />
            <m.div
              role="dialog"
              aria-label="Workspace files"
              className="fixed inset-x-0 bottom-0 z-[61] flex max-h-[72svh] flex-col overflow-hidden rounded-t-2xl border-t border-white/12 bg-[#080b11]"
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 340 }}
              drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.5 }}
              onDragEnd={(_, i) => i.offset.y > 90 && setSheet(false)}
            >
              <div className="flex justify-center py-2.5"><span className="h-1 w-10 rounded-full bg-white/20" /></div>
              <div className="min-h-0 flex-1 overflow-y-auto pb-6">
                <IdeExplorerPanel
                  activeFile={activeFile}
                  onOpenFile={(id) => { setDir(files.indexOf(id) > index ? 1 : -1); onOpenFile(id); setSheet(false); }}
                />
              </div>
            </m.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Full-page fallback IDE showcase for mobile, reduced-motion, or WebGL-unavailable contexts.
 */
export default function PortfolioIDE(props: PortfolioIDEProps) {
  const { data: activityData, isLoading } = useActivityData();
  const isPhone = useIsPhone();
  const mobileFiles: WorkspaceFileId[] = useMemo(
    () => [
      ...allProjects.map((p) => `project:${p.id}` as WorkspaceFileId),
      "browser",
      "about",
      "skills",
      "contact",
    ],
    [],
  );

  return (
    <MotionProvider>
      <section
        id="projects"
        aria-label="Workspace & IDE Showcase"
        className="section-shell"
      >
      <div id="workspace" className="mx-auto max-w-7xl px-6">
        <div
          className="section-heading"
        >
          <span className="section-kicker">
            // {portfolioData.projectsSection.title}
          </span>
          <h2>{portfolioData.projectsSection.subtitle}</h2>
          <p>{portfolioData.projectsSection.description}</p>
        </div>

        {isPhone ? (
          <PocketIDE
            {...props}
            files={mobileFiles}
            activityData={activityData}
            isLoading={isLoading}
          />
        ) : (
        <div className="touch-ide surface-card flex flex-col overflow-hidden rounded-xl border border-white/12">
          <IdeHeaderPanel
            activeFile={props.activeFile}
            openTabs={props.openTabs}
            terminalOpen={props.terminalOpen}
            onOpenFile={props.onOpenFile}
            onCloseTab={props.onCloseTab}
            onToggleTerminal={props.onToggleTerminal}
            onSearchClick={props.onSearchClick}
          />

          <div className="flex h-[clamp(520px,70svh,800px)]">
            <div className="hidden w-60 shrink-0 md:block">
              <IdeExplorerPanel
                activeFile={props.activeFile}
                onOpenFile={props.onOpenFile}
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-hidden">
                <IdeEditorPanel
                  activeFile={props.activeFile}
                  activityData={activityData}
                  isLoading={isLoading}
                  browserOpen={props.openTabs.includes("browser")}
                />
              </div>
              <IdeTerminal
                isOpen={props.terminalOpen}
                onToggleOpen={props.onToggleTerminal}
                activeFile={props.activeFile}
                onOpenFile={props.onOpenFile}
                activityData={activityData}
                externalCommand={props.externalCommand}
                onScrollTop={props.onScrollTop}
              />
            </div>
          </div>

          <div className="h-[30px] pointer-coarse:h-11">
            <IdeStatusPanel
              activeFile={props.activeFile}
              terminalOpen={props.terminalOpen}
              onToggleTerminal={props.onToggleTerminal}
            />
          </div>
        </div>
        )}

        <div className="mt-12 flex flex-wrap gap-3 md:mt-8">
          <Link
            to={STYLENOME_ROUTE.path}
            className="key key-primary h-12 px-5 text-sm font-semibold"
          >
            How Stylenome works
          </Link>
          <a
            href={`${portfolioData.personal.githubProfileUrl}?tab=repositories`}
            target="_blank"
            rel="noreferrer"
            className="key h-12 gap-2 px-5 text-sm font-semibold"
          >
            <GitBranch size={17} />
            {portfolioData.projectsSection.viewAllReposText}
            <ExternalLink size={15} />
          </a>
        </div>
      </div>
    </section>
    </MotionProvider>
  );
}
