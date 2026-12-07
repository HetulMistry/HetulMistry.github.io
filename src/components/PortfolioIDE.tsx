import { lazy, memo, Suspense, useCallback, useMemo } from "react";
import { m } from "framer-motion";
import { MotionProvider } from "@/lib/motion";
import { IdeBufferSkeleton } from "@/components/ui/skeletons";
import {
  Copy,
  Cpu,
  ExternalLink,
  FileJson,
  FileText,
  FolderOpen,
  GitBranch,
  Mail,
  Moon,
  Search,
  Sun,
  Terminal as TerminalIcon,
  X,
} from "lucide-react";
import { toggleTheme, useTheme } from "@/lib/theme";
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

export interface WorkspaceFileMeta {
  id: WorkspaceFileId;
  label: string;
  breadcrumb: string;
  language: string;
}

function getWorkspaceFileMeta(fileId: WorkspaceFileId): WorkspaceFileMeta {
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
  const { isLight } = useTheme();

  return (
    <div className="flex h-full w-full flex-col bg-[#0a0e16]/98">
      {/* Title Bar */}
      <div className="flex h-[44px] items-center justify-between gap-3 border-b border-white/8 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/85" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]/85" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/85" />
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
            <span className="hidden sm:inline">Go to file / command</span>
            <kbd className="rounded border border-white/10 bg-white/5 px-1 text-[10px] text-slate-400">
              ⌘K
            </kbd>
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

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
            aria-pressed={isLight}
            title={isLight ? "Switch to dark theme" : "Switch to light theme"}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-white/4 text-slate-300 transition hover:border-sky-400/35 hover:text-white"
          >
            {isLight ? (
              <Moon size={12} className="text-sky-600" />
            ) : (
              <Sun size={12} className="text-amber-300" />
            )}
          </button>
        </div>
      </div>

      {/* Tabs Strip */}
      {showTabs && (
        <div
          role="tablist"
          aria-label="Open workspace tabs"
          className="scrollbar-none flex h-[38px] items-center overflow-x-auto border-b border-white/8 bg-[#080b11]/85"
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
                  role="tab"
                  aria-selected={isActive}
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
      <div className="border-b border-white/6 px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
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
          className="text-sm"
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
      </div>
    </aside>
  );
});

export const IdeEditorPanel = memo(function IdeEditorPanel({
  activeFile,
  activityData,
  isLoading,
  deferPreview = false,
}: {
  activeFile: WorkspaceFileId;
  activityData: Record<string, ActivityCommit[]>;
  isLoading: boolean;
  deferPreview?: boolean;
}) {
  const activeProject = useMemo(() => {
    if (!activeFile.startsWith("project:")) return null;
    const id = activeFile.replace("project:", "");
    return projectMap.get(id) ?? allProjects[0];
  }, [activeFile]);

  return (
    <div className="h-full w-full overflow-y-auto bg-[#0b0f17]/98">
      <Suspense fallback={<IdeBufferSkeleton />}>
        {activeFile === "about" && <About embedded />}
        {activeFile === "skills" && <Skills embedded />}
        {activeFile === "contact" && <Contact embedded />}
        {activeProject && (
          <ProjectDetails
            project={activeProject}
            commits={activityData[activeProject.id] ?? []}
            isLoading={isLoading}
            deferPreview={deferPreview}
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
        <span className="hidden sm:inline">{allProjects.length + 3} workspace files</span>
      </div>
      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <span className="hidden sm:inline">UTF-8</span>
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

/**
 * Full-page fallback IDE showcase for mobile, reduced-motion, or WebGL-unavailable contexts.
 */
export default function PortfolioIDE(props: PortfolioIDEProps) {
  const { data: activityData, isLoading } = useActivityData();
  const mobileFiles: WorkspaceFileId[] = useMemo(
    () => [
      ...allProjects.map((p) => `project:${p.id}` as WorkspaceFileId),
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
        <m.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.4 }}
          className="section-heading"
        >
          <span className="section-kicker">
            // {portfolioData.projectsSection.title}
          </span>
          <h2>{portfolioData.projectsSection.subtitle}</h2>
          <p>{portfolioData.projectsSection.description}</p>
        </m.div>

        <div className="surface-card flex flex-col overflow-hidden rounded-xl border border-white/12 shadow-[0_30px_90px_-30px_rgba(0,0,0,0.95)]">
          <IdeHeaderPanel
            activeFile={props.activeFile}
            openTabs={props.openTabs}
            terminalOpen={props.terminalOpen}
            onOpenFile={props.onOpenFile}
            onCloseTab={props.onCloseTab}
            onToggleTerminal={props.onToggleTerminal}
            onSearchClick={props.onSearchClick}
          />

          <div className="scrollbar-none flex items-center gap-1.5 overflow-x-auto border-b border-white/8 bg-[#080c13] px-3 py-2 md:hidden">
            {mobileFiles.map((id) => {
              const meta = getWorkspaceFileMeta(id);
              const active = id === props.activeFile;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => props.onOpenFile(id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] transition ${
                    active
                      ? "border-sky-400/45 bg-sky-400/12 text-white"
                      : "border-white/8 bg-white/3 text-slate-400"
                  }`}
                >
                  <WorkspaceFileIcon fileId={id} />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex min-h-[600px] flex-1">
            <div className="hidden w-60 shrink-0 md:block">
              <IdeExplorerPanel
                activeFile={props.activeFile}
                onOpenFile={props.onOpenFile}
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex-1 overflow-hidden">
                <IdeEditorPanel
                  activeFile={props.activeFile}
                  activityData={activityData}
                  isLoading={isLoading}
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

          <div className="h-[30px]">
            <IdeStatusPanel
              activeFile={props.activeFile}
              terminalOpen={props.terminalOpen}
              onToggleTerminal={props.onToggleTerminal}
            />
          </div>
        </div>

        <div className="mt-8">
          <a
            href={`${portfolioData.personal.githubProfileUrl}?tab=repositories`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/8"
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
