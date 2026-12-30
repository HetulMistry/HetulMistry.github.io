import { AnimatePresence, m } from "framer-motion";
import {
  ChevronRight,
  Copy,
  ExternalLink,
  FileCode2,
  FileText,
  FolderOpen,
  GitBranch,
  GitCommitHorizontal,
  Globe,
  Layers,
  Monitor,
  RotateCcw,
} from "lucide-react";
import { memo, useCallback, useEffect, useState } from "react";
import { File, Folder, Tree } from "@/components/ui/file-tree";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { portfolioData, type Project } from "@/data/portfolioData";
import { useActivityData, type ActivityCommit } from "@/hooks/useActivityData";
import { ProjectArchitectureExplorer } from "@/components/ProjectArchitectureExplorer";

const { categories } = portfolioData.projectsSection;

const allProjects = categories.flatMap((c) => c.projects);
const projectMap = new Map<string, Project>(
  allProjects.map((p) => [p.id, p]),
);
const DEFAULT_PROJECT_ID = allProjects[0]?.id ?? "";
const ALL_FOLDER_IDS = categories.map((c) => c.id);

export function ProjectFileIcon({ filename }: { filename: string }) {
  if (filename.endsWith(".tsx")) {
    return <FileCode2 size={14} className="shrink-0 text-sky-400" />;
  }
  if (filename.endsWith(".ts")) {
    return <FileCode2 size={14} className="shrink-0 text-indigo-400" />;
  }
  if (filename.endsWith(".js")) {
    return <FileCode2 size={14} className="shrink-0 text-amber-400" />;
  }
  return <FileText size={14} className="shrink-0 text-emerald-400" />;
}

function StatusBadge({ status }: { status: Project["status"] }) {
  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 font-mono text-xs font-medium text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Live
      </span>
    );
  }
  if (status === "working") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/20 bg-sky-400/10 px-2.5 py-1 font-mono text-xs font-medium text-sky-300">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
        Active
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/4 px-2.5 py-1 font-mono text-xs font-medium text-slate-400">
      Soon
    </span>
  );
}

function isSelfEmbedDemo(demoUrl?: string): boolean {
  if (!demoUrl || typeof window === "undefined") return false;
  try {
    if (window.self !== window.top) return true;
    const target = new URL(demoUrl, window.location.origin);
    const current = window.location;
    if (target.origin === current.origin) return true;
    const norm = (host: string) => host.replace(/^www\./, "").toLowerCase();
    return norm(target.hostname) === norm(current.hostname);
  } catch {
    return false;
  }
}

function EmbeddedPreview({
  project,
  deferPreview = false,
  large = false,
}: {
  project: Project;
  deferPreview?: boolean;
  large?: boolean;
}) {
  const [iframeKey, setIframeKey] = useState(0);
  const [manualOpen, setManualOpen] = useState(false);
  const [docked, setDocked] = useState(() => {
    if (!deferPreview) return true;
    if (typeof document !== "undefined") {
      return document.querySelector('[data-hero-overlay="false"]') !== null;
    }
    return false;
  });
  const [settledForPreview, setSettledForPreview] = useState(() => !deferPreview);

  useEffect(() => {
    if (!deferPreview) return;
    const onDocked = (e: Event) => {
      const detail = (e as CustomEvent<{ docked: boolean }>).detail;
      setDocked(Boolean(detail?.docked));
    };
    window.addEventListener("runtime:ide-docked", onDocked);
    return () => window.removeEventListener("runtime:ide-docked", onDocked);
  }, [deferPreview]);

  useEffect(() => {
    if (deferPreview && !docked) {
      const id = window.setTimeout(() => setSettledForPreview(false), 0);
      return () => window.clearTimeout(id);
    }
    const timer = window.setTimeout(() => setSettledForPreview(true), 280);
    return () => window.clearTimeout(timer);
  }, [deferPreview, docked]);

  const hasDemoUrl = project.status === "live" && !!project.demo;
  const selfEmbedded = hasDemoUrl && isSelfEmbedDemo(project.demo);
  const canRenderIframe =
    hasDemoUrl &&
    !project.previewImage &&
    !selfEmbedded &&
    (settledForPreview || manualOpen);
  const displayUrl = hasDemoUrl
    ? project.demo!.replace(/^https?:\/\//, "")
    : `github.com/${project.repo?.replace("https://github.com/", "") ?? ""}`;

  return (
    <div className="overflow-hidden rounded-lg border border-white/10 bg-[#0b101b] shadow-lg shadow-black/30">
      <div className="flex h-10 items-center justify-between gap-3 border-b border-white/8 bg-white/3 px-3">
        <div className="flex shrink-0 items-center gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2 rounded border border-white/8 bg-dark-950/75 px-2.5 py-1">
          <Globe size={12} className="shrink-0 text-slate-500" />
          <span className="truncate font-mono text-[11px] text-slate-300">
            {displayUrl}
          </span>
        </div>

        {hasDemoUrl && (
          <div className="flex shrink-0 items-center gap-1">
            {!project.previewImage && (
              <button
                type="button"
                onClick={() => setIframeKey((k) => k + 1)}
                title="Reload preview"
                aria-label="Reload preview"
                className="rounded border border-white/8 bg-white/4 p-1.5 text-slate-400 transition hover:border-white/15 hover:text-white"
              >
                <RotateCcw size={12} />
              </button>
            )}
            <a
              href={project.demo}
              target="_blank"
              rel="noreferrer"
              title="Open in new tab"
              aria-label="Open demo in new tab"
              className="rounded border border-white/8 bg-white/4 p-1.5 text-slate-400 transition hover:border-white/15 hover:text-white"
            >
              <ExternalLink size={12} />
            </a>
          </div>
        )}
      </div>

      <div
        className={`w-full bg-[#090d16] ${
          large
            ? "aspect-16/10 max-h-[72vh] min-h-[340px]"
            : "aspect-16/9 max-h-[260px]"
        }`}
      >
        {hasDemoUrl && project.previewImage ? (
          <a
            href={project.demo}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${project.title} live site`}
            className="block h-full w-full"
          >
            <img
              src={project.previewImage}
              alt={`${project.title} homepage`}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-top"
            />
          </a>
        ) : canRenderIframe ? (
          <iframe
            key={iframeKey}
            src={project.demo}
            className="h-full w-full border-0 bg-slate-950"
            title={`${project.title} live preview`}
            loading="lazy"
          />
        ) : hasDemoUrl ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-8 text-center">
            <StatusBadge status={project.status} />
            <p className="font-display text-lg font-semibold text-white">
              {project.title}
            </p>
            <p className="max-w-md text-xs leading-6 text-slate-400">
              {selfEmbedded
                ? "You are currently viewing this live application."
                : "Interactive live preview initializes automatically when entering the IDE workspace."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {!selfEmbedded && (
                <button
                  type="button"
                  onClick={() => setManualOpen(true)}
                  className="inline-flex items-center gap-2 rounded-md border border-sky-400/30 bg-sky-400/10 px-3.5 py-1.5 font-mono text-xs font-medium text-sky-300 transition hover:border-sky-300 hover:text-white"
                >
                  Load Preview
                </button>
              )}
              <a
                href={project.demo}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:border-white/20 hover:bg-white/8"
              >
                Open Live Site <ExternalLink size={12} />
              </a>
            </div>
          </div>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-8 text-center">
            <StatusBadge status={project.status} />
            <p className="font-display text-lg font-semibold text-white">
              {project.title}
            </p>
            <p className="max-w-md text-sm leading-6 text-slate-400">
              {project.description}
            </p>
            {project.repo && (
              <a
                href={project.repo}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/8"
              >
                <GitBranch size={13} />
                View on GitHub
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function CommitLog({
  commits,
  isLoading,
}: {
  commits: ActivityCommit[];
  isLoading: boolean;
}) {
  if (isLoading && commits.length === 0) {
    return (
      <p className="font-mono text-xs text-slate-400">
        Loading repository activity...
      </p>
    );
  }
  if (commits.length === 0) {
    return (
      <p className="font-mono text-xs text-slate-400">
        Repository activity unavailable.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {commits.map((c) => (
        <div key={c.hash} className="flex items-center gap-2.5">
          <GitCommitHorizontal size={13} className="shrink-0 text-slate-600" />
          <span className="shrink-0 font-mono text-xs text-sky-400/90">
            {c.hash}
          </span>
          <span className="truncate font-mono text-xs text-slate-300">
            {c.message}
          </span>
        </div>
      ))}
    </div>
  );
}

function CollapsibleArchitecture({ projectId }: { projectId: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mt-5 border-t border-white/8 pt-4">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between font-mono text-xs font-semibold uppercase tracking-widest text-slate-500 transition hover:text-slate-300"
      >
        <span>Architecture</span>
        <ChevronRight
          size={14}
          className="transition-transform duration-200"
          style={{ transform: isOpen ? "rotate(90deg)" : "none" }}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <m.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="mt-4 overflow-hidden"
          >
            <ProjectArchitectureExplorer projectId={projectId} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const ProjectDetails = memo(function ProjectDetails({
  project,
  commits,
  isLoading,
  deferPreview = false,
  ideMode = false,
}: {
  project: Project;
  commits: ActivityCommit[];
  isLoading: boolean;
  deferPreview?: boolean;
  /** IDE workspace: larger preview, commit history lives in the terminal. */
  ideMode?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<"preview" | "architecture">(
    "preview",
  );
  const hasArchitecture = Boolean(
    project.architecture &&
    Object.values(project.architecture).some(
      (entries) => Array.isArray(entries) && entries.length > 0,
    ),
  );
  const repoLabel = project.repo
    ? project.repo.replace("https://github.com/", "")
    : "GitHub";

  return (
    <m.div
      key={project.id}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-full flex-col overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 bg-white/2 px-5 py-2.5">
        <div className="flex items-center gap-2">
          <ProjectFileIcon filename={project.filename} />
          <span className="font-mono text-xs text-slate-200">
            {project.filename}
          </span>
          {project.featured && (
            <span className="rounded border border-sky-400/25 bg-sky-400/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-300">
              featured
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-md border border-white/8 bg-dark-950/60 p-0.5 font-mono text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 transition-colors ${activeTab === "preview"
              ? "bg-white/10 text-white"
              : "text-slate-400 hover:text-slate-200"
              }`}
          >
            <Monitor size={12} />
            <span>Preview</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("architecture")}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 transition-colors ${activeTab === "architecture"
              ? "bg-white/10 text-white"
              : "text-slate-400 hover:text-slate-200"
              }`}
          >
            <Layers size={12} />
            <span>Architecture</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold leading-tight text-white">
              {project.title}
            </h3>
            <p className="mt-1 font-mono text-xs text-slate-400">
              {project.tagline}
            </p>
          </div>
          <StatusBadge status={project.status} />
        </div>

        <p className="mt-3 text-sm leading-6 text-slate-300">
          {project.description}
        </p>

        <div className="my-5">
          {activeTab === "preview" ? (
            <EmbeddedPreview
              project={project}
              deferPreview={deferPreview}
              large={ideMode}
            />
          ) : (
            <div className="rounded-lg border border-white/10 bg-dark-950/50 p-5">
              <p className="mb-4 font-mono text-xs uppercase tracking-wider text-sky-400">
                  // System Architecture Layers
              </p>
              {hasArchitecture ? (
                <ProjectArchitectureExplorer projectId={project.id} />
              ) : (
                <p className="font-mono text-xs text-slate-500">
                  No architecture layers configured for this project yet.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {project.stack.map((tech) => (
            <span key={tech} className="skill-chip">
              {tech}
            </span>
          ))}
        </div>

        {ideMode ? (
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("ide:terminal-command", {
                  detail: { command: `git log ${project.id}` },
                }),
              )
            }
            className="mt-5 inline-flex items-center gap-2 rounded-md border border-white/8 bg-dark-950/60 px-3 py-2 font-mono text-xs text-slate-400 transition hover:border-sky-400/35 hover:text-sky-300"
          >
            <GitCommitHorizontal size={13} />
            <span>
              <span className="text-emerald-400">$</span> git log {project.id}
            </span>
            <span className="text-slate-400">· view commits in terminal</span>
          </button>
        ) : (
          <div className="mt-5 rounded-lg border border-white/8 bg-dark-950/60 p-4">
            <p className="mb-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-slate-500">
              $ git log --oneline -n 3
            </p>
            <CommitLog commits={commits} isLoading={isLoading} />
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          {project.status === "live" && project.demo && (
            <a
              href={project.demo}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 hover:bg-slate-200"
            >
              Live Demo <ExternalLink size={14} />
            </a>
          )}
          {project.repo && (
            <a
              href={project.repo}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/8"
            >
              <GitBranch size={14} /> {repoLabel}
            </a>
          )}
        </div>
      </div>
    </m.div>
  );
});

function DesktopExplorer({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const { data: activityData, isLoading } = useActivityData();
  const selectedProject =
    projectMap.get(selectedId) ?? allProjects[0];

  const handleSelect = useCallback(
    (id: string) => {
      if (projectMap.has(id)) onSelect(id);
    },
    [onSelect],
  );

  return (
    <div
      className="surface-card flex flex-col overflow-hidden rounded-lg"
      style={{ minHeight: 600 }}
    >
      <div className="flex flex-1" style={{ minHeight: 568 }}>
        <div
          className="flex flex-col border-r border-white/8 bg-dark-950/50"
          style={{ width: 256, flexShrink: 0 }}
        >
          <div className="flex h-11 items-center gap-3 border-b border-white/8 bg-white/2 px-4">
            <div className="flex gap-1.5" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
            </div>
            <span className="truncate font-mono text-xs text-slate-500 select-none">
              ~/{portfolioData.personal.githubUsername}/projects
            </span>
          </div>
          <div className="flex-1 overflow-hidden py-3">
            <Tree
              initialSelectedId={selectedId}
              initialExpandedItems={ALL_FOLDER_IDS}
              sort="none"
              className="text-sm"
            >
              {categories.map((cat) => (
                <Folder key={cat.id} value={cat.id} element={cat.label}>
                  {cat.projects.map((p) => (
                    <ContextMenu key={p.id}>
                      <ContextMenuTrigger asChild>
                        <File
                          value={p.id}
                          isSelect={selectedId === p.id}
                          fileIcon={<ProjectFileIcon filename={p.filename} />}
                          handleSelect={handleSelect}
                          className={
                            selectedId === p.id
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
                        <ContextMenuItem onSelect={() => handleSelect(p.id)}>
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
                  ))}
                </Folder>
              ))}
            </Tree>
          </div>
        </div>

        <div className="relative flex flex-1 flex-col overflow-hidden">
          {selectedProject ? (
            <ProjectDetails
              project={selectedProject}
              commits={activityData[selectedProject.id] ?? []}
              isLoading={isLoading}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 font-mono text-xs text-slate-500">
              No projects configured yet. Add one from /console.
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 whitespace-nowrap border-t border-white/8 bg-dark-950/80 px-3 py-1.5 font-mono text-[11px] text-slate-500 sm:px-4">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <span className="inline-flex items-center gap-1.5 text-sky-400">
            <GitBranch size={11} />
            main
          </span>
          <span className="hidden sm:inline">{allProjects.length} workspace files</span>
        </div>
        <div className="flex shrink-0 items-center gap-3 sm:gap-4">
          <span className="hidden sm:inline">UTF-8</span>
          <span>TypeScript React</span>
        </div>
      </div>
    </div>
  );
}

function MobileAccordion({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(selectedId);
  const { data: activityData, isLoading } = useActivityData();
  const toggle = useCallback(
    (id: string) => {
      setOpenId((prev) => (prev === id ? null : id));
      onSelect(id);
    },
    [onSelect],
  );

  return (
    <div className="space-y-2">
      {categories.flatMap((cat) =>
        cat.projects.map((project) => {
          const isOpen = openId === project.id;
          const commits = activityData[project.id] ?? [];

          return (
            <div
              key={project.id}
              className="surface-card overflow-hidden rounded-lg"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggle(project.id)}
                className="flex w-full items-center gap-3 px-4 py-4 text-left"
              >
                <ProjectFileIcon filename={project.filename} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-semibold text-white">
                    {project.title}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
                    {project.tagline}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge status={project.status} />
                  <ChevronRight
                    size={15}
                    className="text-slate-600 transition-transform duration-150"
                    style={{ transform: isOpen ? "rotate(90deg)" : "none" }}
                  />
                </div>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <m.div
                    initial={{ height: 0 }}
                    animate={{ height: "auto" }}
                    exit={{ height: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="border-t border-white/8 px-4 pb-5 pt-4">
                      <p className="text-sm leading-7 text-slate-400">
                        {project.description}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {project.stack.map((tech) => (
                          <span key={tech} className="skill-chip">
                            {tech}
                          </span>
                        ))}
                      </div>
                      <div className="mt-4 rounded-md border border-white/8 bg-dark-950/50 p-3">
                        <p className="mb-2 font-mono text-xs text-slate-500">
                          $ git log --oneline -n 3
                        </p>
                        <CommitLog commits={commits} isLoading={isLoading} />
                      </div>
                      <CollapsibleArchitecture projectId={project.id} />
                      <div className="mt-5 flex flex-wrap gap-2.5">
                        {project.status === "live" && project.demo && (
                          <a
                            href={project.demo}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
                          >
                            Live Demo <ExternalLink size={13} />
                          </a>
                        )}
                        {project.repo && (
                          <a
                            href={project.repo}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/8"
                          >
                            <GitBranch size={13} />
                            GitHub
                          </a>
                        )}
                      </div>
                    </div>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          );
        }),
      )}
    </div>
  );
}

interface ProjectsProps {
  selectedProjectId?: string;
  onSelectProject?: (id: string) => void;
}

export default function Projects({
  selectedProjectId,
  onSelectProject,
}: ProjectsProps) {
  const [internalId, setInternalId] = useState(DEFAULT_PROJECT_ID);
  const activeId = selectedProjectId ?? internalId;
  const handleSelect = onSelectProject ?? setInternalId;

  return (
    <section id="projects" className="section-shell">
      <div className="mx-auto max-w-7xl px-6">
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

        <div className="hidden md:block">
          <DesktopExplorer selectedId={activeId} onSelect={handleSelect} />
        </div>
        <div className="md:hidden">
          <MobileAccordion selectedId={activeId} onSelect={handleSelect} />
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
  );
}
