import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Terminal as TerminalIcon, Trash2 } from "lucide-react";
import { portfolioData } from "@/data/portfolioData";
import { runTerminalEgg } from "@/lib/eggs";
import type { ActivityCommit } from "@/hooks/useActivityData";
import { inspectPage } from "@/lib/ide/browserApi";
import { navigate, openPlayground, resolveInput } from "@/lib/ide/browserStore";
import { findDependency, getRepoSlug, loadTree } from "@/lib/ide/repoSource";

export type WorkspaceFileId =
  | "about"
  | "skills"
  | "contact"
  | "browser"
  /** A real file from a project's repo: `source:<projectId>/<path>` */
  | `source:${string}`
  /** A commit diff: `commit:<projectId>@<sha>` */
  | `commit:${string}`
  | `project:${string}`;

export interface TerminalCommandRequest {
  id: number;
  command: string;
}

interface IdeTerminalProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  activeFile: WorkspaceFileId;
  onOpenFile: (fileId: WorkspaceFileId) => void;
  activityData: Record<string, ActivityCommit[]>;
  externalCommand?: TerminalCommandRequest | null;
  onScrollTop: () => void;
}

interface TerminalEntry {
  id: number;
  command?: string;
  lines: {
    text: string;
    tone?: "default" | "accent" | "success" | "warn" | "muted";
    /** Makes the line a button that opens this buffer. */
    opens?: WorkspaceFileId;
  }[];
}

const allProjects = portfolioData.projectsSection.categories.flatMap(
  (c) => c.projects,
);

const QUICK_COMMANDS = [
  "help",
  "browse",
  "whoami",
  "ls",
  "skills",
  "projects",
  "git log",
  "contact",
  "clear",
];

const ALL_AUTOCOMPLETE = [
  "help",
  "browse",
  "open index.html",
  "lens",
  "whoami",
  "about",
  "ls",
  "skills",
  "projects",
  "git log",
  "contact",
  "email",
  "clear",
  "top",
  "find ",
  "where ",
  "git show ",
  "curl -I ",
  "open about.json",
  "open skills.ts",
  "open contact.tsx",
  ...allProjects.map((p) => `open ${p.filename}`),
];

function resolveFileTarget(query: string): WorkspaceFileId | null {
  const q = query.trim().toLowerCase().replace(/^projects\//, "");
  if (!q) return null;
  if (q === "browser") return "browser";
  if (q === "about" || q === "about.json") return "about";
  if (q === "skills" || q === "skills.ts") return "skills";
  if (q === "contact" || q === "contact.tsx") return "contact";

  const matchedProject = allProjects.find(
    (p) =>
      p.id.toLowerCase() === q ||
      p.filename.toLowerCase() === q ||
      p.title.toLowerCase().includes(q),
  );
  if (matchedProject) return `project:${matchedProject.id}`;
  return null;
}

export const IdeTerminal = memo(function IdeTerminal({
  isOpen,
  onToggleOpen,
  activeFile,
  onOpenFile,
  activityData,
  externalCommand,
  onScrollTop,
}: IdeTerminalProps) {
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const nextIdRef = useRef(2);
  const lastExternalIdRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [entries, setEntries] = useState<TerminalEntry[]>([
    {
      id: 1,
      lines: [
        {
          text: `~/${portfolioData.personal.githubUsername.toLowerCase()}/workspace — interactive shell ready. Type 'help' or click a command below.`,
          tone: "muted",
        },
      ],
    },
  ]);

  const activeFileLabel = useMemo(() => {
    if (activeFile === "about") return "about.json";
    if (activeFile === "skills") return "skills.ts";
    if (activeFile === "contact") return "contact.tsx";
    if (activeFile.startsWith("source:")) return activeFile.split("/").pop()!;
    if (activeFile.startsWith("commit:")) return activeFile.split("@")[1].slice(0, 7);
    const id = activeFile.replace("project:", "");
    return allProjects.find((p) => p.id === id)?.filename ?? id;
  }, [activeFile]);

  const appendEntry = useCallback(
    (command: string, lines: TerminalEntry["lines"]) => {
      const id = nextIdRef.current++;
      setEntries((prev) => [...prev.slice(-40), { id, command, lines }]);
      return id;
    },
    [],
  );

  /** Prints a waiting line, then swaps in the result of a network command. */
  const appendAsync = useCallback(
    (command: string, waiting: string, work: () => Promise<TerminalEntry["lines"]>) => {
      const id = appendEntry(command, [{ text: waiting, tone: "muted" }]);
      const settle = (lines: TerminalEntry["lines"]) =>
        setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, lines } : e)));
      work().then(settle, (error: unknown) =>
        settle([
          { text: error instanceof Error ? error.message : "Command failed.", tone: "warn" },
        ]),
      );
    },
    [appendEntry],
  );

  const executeCommand = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;

      setHistory((prev) => [trimmed, ...prev.slice(0, 29)]);
      setHistoryIdx(-1);

      const [cmdRaw, ...rest] = trimmed.split(/\s+/);
      const cmd = cmdRaw.toLowerCase();
      const arg = rest.join(" ").trim();

      if (cmd === "clear" || cmd === "cls") {
        setEntries([]);
        return;
      }

      if (cmd === "help" || cmd === "?") {
        appendEntry(trimmed, [
          { text: "Available commands:", tone: "accent" },
          { text: "  whoami               Developer summary & education" },
          { text: "  ls                   List workspace files & projects" },
          { text: "  open <file|project>  Open a file tab in the IDE" },
          { text: "  browse [project]     Open one of my projects, e.g. browse stylenome" },
          { text: "  open index.html      Edit the playground page" },
          { text: "  lens                 Inspect the playground's design tokens" },
          { text: "  find <name>          Find files in a project's real source" },
          { text: "  where <package>      Show where a dependency is used" },
          { text: "  git show <hash>      Open a commit's diff" },
          { text: "  curl -I <url>        Print a project site's response headers" },
          { text: "  skills [query]       Inspect tech stack categories" },
          { text: "  projects             List shipped projects & demos" },
          { text: "  git log [project]    Show recent repository commits" },
          { text: "  contact              Print links & copy email" },
          { text: "  top / exit           Return to top Hero section" },
          { text: "  clear                Clear terminal output" },
        ]);
        return;
      }

      if (cmd === "browse" || cmd === "browser" || cmd === "lens" ||
          (cmd === "open" && arg.toLowerCase() === "index.html")) {
        if (cmd === "lens" || cmd === "open") openPlayground(cmd === "lens" ? "lens" : "source");
        else if (arg) navigate(arg);
        onOpenFile("browser");
        appendEntry(trimmed, [{ text: "Opened in the IDE browser.", tone: "success" }]);
        return;
      }

      if (cmd === "whoami" || cmd === "about") {
        if (cmd === "about") onOpenFile("about");
        appendEntry(trimmed, [
          {
            text: `${portfolioData.personal.name} — ${portfolioData.personal.title}`,
            tone: "accent",
          },
          { text: `Location: ${portfolioData.personal.location}` },
          {
            text: `Work: ${portfolioData.about.work.role} at ${portfolioData.about.work.company}, since ${portfolioData.about.work.start}`,
          },
          {
            text: `Education: ${portfolioData.about.education.degree} (${portfolioData.about.education.institution})`,
          },
          {
            text: `Focus: ${portfolioData.personal.focus}`,
            tone: "muted",
          },
        ]);
        return;
      }

      if (cmd === "ls" || cmd === "dir") {
        appendEntry(trimmed, [
          { text: "about.json      skills.ts       contact.tsx      index.html", tone: "accent" },
          { text: "projects/", tone: "muted" },
          ...allProjects.map((p) => ({
            text: `  ${p.filename.padEnd(24)} [${p.status}]  ${p.title}`,
            tone: (p.status === "live" ? "success" : "default") as
              | "success"
              | "default",
          })),
        ]);
        return;
      }

      const repoProject =
        allProjects.find((p) => new RegExp(`^(project|source|commit):${p.id}\\b`).test(activeFile)) ??
        allProjects.find((p) => getRepoSlug(p.id));

      /** Lists real repo files matching a name; opens it when there is just one. */
      const findFiles = (query: string, openSingle: boolean) => {
        if (!repoProject) {
          appendEntry(trimmed, [{ text: "No project source is available.", tone: "warn" }]);
          return;
        }
        appendAsync(trimmed, `Searching ${repoProject.filename} source...`, async () => {
          const { files } = await loadTree(repoProject.id);
          const needle = query.toLowerCase().replace(/^\.?\//, "");
          const exact = files.filter((f) => f.path.toLowerCase() === needle);
          const matches = exact.length ? exact : files.filter((f) => f.path.toLowerCase().includes(needle));
          const id = (path: string): WorkspaceFileId => `source:${repoProject.id}/${path}`;
          if (matches.length === 0) {
            return [{ text: `File not found: '${query}'. Run 'ls' to see workspace files.`, tone: "warn" }];
          }
          if (openSingle && matches.length === 1) {
            onOpenFile(id(matches[0].path));
            return [{ text: `Opened ${matches[0].path}`, tone: "success" }];
          }
          return [
            { text: `${matches.length} matching files`, tone: "accent" },
            ...matches.slice(0, 20).map((f) => ({ text: f.path, opens: id(f.path) })),
            ...(matches.length > 20
              ? [{ text: `and ${matches.length - 20} more`, tone: "muted" as const }]
              : []),
          ];
        });
      };

      if (cmd === "find" && arg) {
        findFiles(arg, false);
        return;
      }

      if (cmd === "where" && arg && repoProject) {
        appendAsync(trimmed, "Reading package manifests...", async () => {
          const hits = await findDependency(repoProject.id, arg);
          if (hits.length === 0) {
            return [{ text: `${repoProject.title} does not depend on '${arg}'.`, tone: "warn" }];
          }
          return hits.slice(0, 20).map((hit) => ({
            text: `${hit.path}  ${hit.name} ${hit.version}`,
            opens: `source:${repoProject.id}/${hit.path}` as const,
          }));
        });
        return;
      }

      if (cmd === "curl" && arg) {
        const url = resolveInput(arg.replace(/^(-I|--head)\s+/, ""));
        if (url.startsWith("hetul:")) {
          appendEntry(trimmed, [{ text: "Usage: curl -I <address>", tone: "warn" }]);
          return;
        }
        appendAsync(trimmed, `Requesting ${url}`, async () => {
          const page = await inspectPage(url);
          return [
            { text: `HTTP ${page.status}  ${page.url}`, tone: page.status < 400 ? "success" : "warn" },
            ...Object.entries(page.headers).map(([key, value]) => ({ text: `${key}: ${value}` })),
            {
              text: page.frameable ? "Opens live in the IDE browser." : `Blocks embedding (${page.blockedBy}).`,
              tone: "accent" as const,
            },
          ];
        });
        return;
      }

      if (cmd === "open" || cmd === "cat" || cmd === "cd") {
        if (!arg) {
          appendEntry(trimmed, [
            {
              text: "Usage: open <about.json | skills.ts | contact.tsx | project-name>",
              tone: "warn",
            },
          ]);
          return;
        }
        const target = resolveFileTarget(arg);
        if (!target) {
          findFiles(arg, true);
          return;
        }
        onOpenFile(target);
        appendEntry(trimmed, [
          { text: `Opened ${arg} in active editor tab.`, tone: "success" },
        ]);
        return;
      }

      if (cmd === "skills") {
        if (!arg) onOpenFile("skills");
        const filter = arg.toLowerCase();
        const matched = portfolioData.skillsSection.categories.filter(
          (cat) =>
            !filter ||
            cat.title.toLowerCase().includes(filter) ||
            cat.skills.some((s) => s.toLowerCase().includes(filter)),
        );
        if (matched.length === 0) {
          appendEntry(trimmed, [
            { text: `No skills matched '${arg}'.`, tone: "warn" },
          ]);
          return;
        }
        appendEntry(
          trimmed,
          matched.map((cat) => ({
            text: `${cat.title}: ${cat.skills.join(" · ")}`,
            tone: "default" as const,
          })),
        );
        return;
      }

      if (cmd === "projects") {
        appendEntry(
          trimmed,
          allProjects.map((p) => ({
            text: `${p.filename.padEnd(24)} ${p.title} (${p.status}) ${p.demo ? `→ ${p.demo}` : ""}`,
            tone: p.status === "live" ? "success" : "accent",
          })),
        );
        return;
      }

      if (cmd === "git" && rest[0]?.toLowerCase() === "show") {
        const sha = rest[1] ?? "";
        const owner =
          allProjects.find((p) => activityData[p.id]?.some((c) => c.hash === sha)) ?? repoProject;
        if (!owner || !/^[0-9a-f]{7,40}$/i.test(sha)) {
          appendEntry(trimmed, [
            { text: "Usage: git show <hash>. Run 'git log' to list commits.", tone: "warn" },
          ]);
          return;
        }
        onOpenFile(`commit:${owner.id}@${sha}`);
        appendEntry(trimmed, [{ text: `Opened commit ${sha}`, tone: "success" }]);
        return;
      }

      if (cmd === "git" && rest[0]?.toLowerCase() === "log") {
        const projQuery = rest.slice(1).join(" ");
        const targetProj = projQuery
          ? allProjects.find(
              (p) =>
                p.id.toLowerCase().includes(projQuery.toLowerCase()) ||
                p.filename.toLowerCase().includes(projQuery.toLowerCase()),
            )
          : activeFile.startsWith("project:")
            ? allProjects.find(
                (p) => p.id === activeFile.replace("project:", ""),
              )
            : allProjects[0];

        const project = targetProj ?? allProjects[0];
        if (!project) {
          appendEntry(trimmed, [
            { text: "No projects configured in workspace.", tone: "warn" },
          ]);
          return;
        }
        const commits = activityData[project.id] ?? [];
        if (commits.length === 0) {
          appendEntry(trimmed, [
            {
              text: `No commits cached for ${project.filename}.`,
              tone: "warn",
            },
          ]);
          return;
        }
        appendEntry(trimmed, [
          {
            text: `git log -n ${commits.length} (${project.filename})`,
            tone: "accent",
          },
          ...commits.map((c) => ({
            text: `${c.hash}  ${c.message}`,
            opens: `commit:${project.id}@${c.hash}` as const,
          })),
        ]);
        return;
      }

      if (cmd === "contact" || cmd === "email") {
        onOpenFile("contact");
        navigator.clipboard?.writeText(portfolioData.personal.email).catch(() => {});
        appendEntry(trimmed, [
          {
            text: `Email:    ${portfolioData.personal.email} (copied)`,
            tone: "success",
          },
          { text: `GitHub:   ${portfolioData.personal.githubProfileUrl}` },
          { text: `LinkedIn: ${portfolioData.personal.linkedinUrl}` },
        ]);
        return;
      }

      if (cmd === "top" || cmd === "exit") {
        onScrollTop();
        appendEntry(trimmed, [
          { text: "Returning to Hero...", tone: "muted" },
        ]);
        return;
      }

      const egg = runTerminalEgg(trimmed);
      if (egg) {
        appendEntry(trimmed, egg);
        return;
      }

      const directFile = resolveFileTarget(trimmed);
      if (directFile) {
        onOpenFile(directFile);
        appendEntry(trimmed, [
          { text: `Switched editor to ${trimmed}.`, tone: "success" },
        ]);
        return;
      }

      appendEntry(trimmed, [
        {
          text: `Command not found: '${trimmed}'. Type 'help' for available commands.`,
          tone: "warn",
        },
      ]);
    },
    [activeFile, activityData, appendAsync, appendEntry, onOpenFile, onScrollTop],
  );

  useEffect(() => {
    if (
      externalCommand &&
      externalCommand.id !== lastExternalIdRef.current
    ) {
      lastExternalIdRef.current = externalCommand.id;
      const timer = window.setTimeout(() => {
        executeCommand(externalCommand.command);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [externalCommand, executeCommand]);

  // Lets other IDE panels (e.g. the project view) run a command here.
  const executeRef = useRef(executeCommand);
  const isOpenRef = useRef(isOpen);
  useEffect(() => {
    executeRef.current = executeCommand;
    isOpenRef.current = isOpen;
  });
  useEffect(() => {
    const onRun = (e: Event) => {
      const command = (e as CustomEvent<{ command?: string }>).detail?.command;
      if (!command) return;
      if (!isOpenRef.current) onToggleOpen();
      window.setTimeout(() => executeRef.current(command), 0);
    };
    window.addEventListener("ide:terminal-command", onRun);
    return () => window.removeEventListener("ide:terminal-command", onRun);
  }, [onToggleOpen]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop =
        scrollContainerRef.current.scrollHeight;
    }
  }, [entries, isOpen]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const val = input;
      setInput("");
      executeCommand(val);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx = Math.min(history.length - 1, historyIdx + 1);
      setHistoryIdx(nextIdx);
      setInput(history[nextIdx]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIdx <= 0) {
        setHistoryIdx(-1);
        setInput("");
      } else {
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setInput(history[nextIdx]);
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const lower = input.toLowerCase();
      if (!lower) return;
      const match = ALL_AUTOCOMPLETE.find((c) => c.startsWith(lower));
      if (match) setInput(match);
    }
  };

  return (
    <div className="border-t border-white/10 bg-[#070a10]">
      <div className="flex items-center justify-between gap-2 border-b border-white/6 bg-white/2 px-4 py-1.5">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          className="inline-flex shrink-0 items-center gap-2 font-mono text-[11px] font-semibold text-slate-300 transition hover:text-white"
        >
          <TerminalIcon size={13} className="text-sky-400" />
          <span>Terminal</span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="lowercase text-slate-400">{activeFileLabel}</span>
          {isOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
        </button>

        {isOpen && (
          <div className="scrollbar-none flex items-center gap-1.5 overflow-x-auto whitespace-nowrap [&>button]:shrink-0">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => executeCommand(cmd)}
                className="rounded border border-white/8 bg-white/4 px-2 py-0.5 font-mono text-[10px] text-slate-400 transition hover:border-sky-400/35 hover:text-sky-300"
              >
                {cmd}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setEntries([])}
              title="Clear terminal"
              aria-label="Clear terminal"
              className="ml-1 rounded p-1 text-slate-500 transition hover:bg-white/6 hover:text-slate-200"
            >
              <Trash2 size={12} />
            </button>
          </div>
        )}
      </div>

      {isOpen && (
        <div
          className="flex flex-col"
          onClick={() => inputRef.current?.focus()}
        >
          <div
            ref={scrollContainerRef}
            aria-live="polite"
            className="h-[118px] overflow-y-auto px-4 py-2 font-mono text-xs leading-5"
          >
            {entries.map((entry) => (
              <div key={entry.id} className="mb-2 last:mb-0">
                {entry.command && (
                  <div className="flex items-center gap-2 text-slate-300">
                    <span className="text-emerald-400">hetul@portfolio</span>
                    <span className="text-slate-600">~/workspace</span>
                    <span className="text-sky-400">$</span>
                    <span>{entry.command}</span>
                  </div>
                )}
                {entry.lines.map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.tone === "accent"
                        ? "text-sky-300"
                        : line.tone === "success"
                          ? "text-emerald-300"
                          : line.tone === "warn"
                            ? "text-amber-300"
                            : line.tone === "muted"
                              ? "text-slate-500"
                              : "text-slate-300"
                    }
                    style={{ whiteSpace: "pre-wrap" }}
                  >
                    {line.opens ? (
                      <button
                        type="button"
                        onClick={() => onOpenFile(line.opens!)}
                        className="text-left hover:text-sky-300 hover:underline focus-visible:text-sky-300 focus-visible:underline"
                      >
                        {line.text}
                      </button>
                    ) : (
                      line.text
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 border-t border-white/6 bg-[#06080d] px-4 py-2 font-mono text-xs">
            <span className="shrink-0 text-emerald-400">hetul@portfolio</span>
            <span className="hidden shrink-0 text-slate-600 sm:inline">
              ~/workspace
            </span>
            <span className="shrink-0 text-sky-400">$</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a command (try: help, whoami, ls, open stylenome, git log)..."
              aria-label="IDE terminal command input"
              spellCheck={false}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-slate-100 placeholder:text-slate-600 focus:outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
});
