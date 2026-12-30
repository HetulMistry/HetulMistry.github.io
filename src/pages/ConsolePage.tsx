import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Code2,
  Cpu,
  Eye,
  EyeOff,
  FolderGit2,
  GitBranch,
  HardDrive,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  User,
} from "lucide-react";
import {
  validatePortfolioContent,
  type PortfolioContent,
} from "@/data/portfolioSchema";
import {
  AboutEditor,
  ContactEditor,
  HeroEditor,
  PersonalEditor,
  ProjectsEditor,
  RawJsonEditor,
  SkillsEditor,
} from "@/components/console/ConsoleSectionEditors";
import { ConsoleInput } from "@/components/console/ConsoleFieldPrimitives";
import { ThemeControls } from "@/components/ThemeSwitcher";
import { DeskWindow } from "@/components/ui/desk-window";
import { DotField } from "@/components/ui/dot-field";

type ConsoleTab =
  | "personal"
  | "hero"
  | "about"
  | "skills"
  | "projects"
  | "contact"
  | "json";

interface AuthStatus {
  authenticated: boolean;
  mode: "local" | "github";
  passwordConfigured: boolean;
  githubConfigured: boolean;
  repo: string;
  branch: string;
}

interface LastCommitInfo {
  sha: string;
  message: string;
  date?: string;
  author?: string;
  url?: string;
}

interface SaveBannerState {
  kind: "success" | "error";
  message: string;
  commitUrl?: string;
  commitSha?: string;
  details?: string[];
}

const TABS: Array<{ id: ConsoleTab; label: string; icon: typeof User }> = [
  { id: "personal", label: "Personal", icon: User },
  { id: "hero", label: "Hero", icon: Sparkles },
  { id: "about", label: "About", icon: Code2 },
  { id: "skills", label: "Skills", icon: Cpu },
  { id: "projects", label: "Projects", icon: FolderGit2 },
  { id: "contact", label: "Contact", icon: Mail },
  { id: "json", label: "Raw JSON", icon: Code2 },
];

function HomeLink({ label = "Hetul Mistry" }: { label?: string }) {
  return (
    <a
      href="/"
      className="group flex min-h-11 items-center gap-2 font-display text-lg font-semibold text-white"
    >
      <span className="font-mono text-sm text-sky-400 transition group-hover:text-sky-300">~/</span>
      {label}
    </a>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded bg-(--well) px-1.5 py-0.5 font-mono text-[13px] text-slate-200">
      {children}
    </code>
  );
}

function Notice({
  tone,
  title,
  className = "",
  children,
}: {
  tone: "ok" | "warn" | "error";
  title: string;
  className?: string;
  children?: ReactNode;
}) {
  const Icon = tone === "ok" ? CheckCircle2 : AlertTriangle;
  const ink = { ok: "text-emerald-400", warn: "text-amber-300", error: "text-red-400" }[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-xl border border-(--key-line) bg-(--sheet) px-5 py-4 text-sm leading-6 ${className}`}
    >
      <Icon size={18} aria-hidden className={`mt-0.5 shrink-0 ${ink}`} />
      <div className="min-w-0 space-y-1.5 wrap-anywhere text-slate-400">
        <p className="font-medium text-slate-200">{title}</p>
        {children}
      </div>
    </div>
  );
}

export default function ConsolePage() {
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const [activeTab, setActiveTab] = useState<ConsoleTab>("personal");
  const [savedData, setSavedData] = useState<PortfolioContent | null>(null);
  const [draft, setDraft] = useState<PortfolioContent | null>(null);
  const [sha, setSha] = useState<string>("");
  const [lastCommit, setLastCommit] = useState<LastCommitInfo | undefined>();
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [commitMessage, setCommitMessage] = useState("");
  const [banner, setBanner] = useState<SaveBannerState | null>(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Console | Hetul Mistry";

    let metaRobots = document.querySelector('meta[name="robots"]');
    let created = false;
    const originalContent = metaRobots?.getAttribute("content") ?? null;

    if (!metaRobots) {
      metaRobots = document.createElement("meta");
      metaRobots.setAttribute("name", "robots");
      document.head.appendChild(metaRobots);
      created = true;
    }
    metaRobots.setAttribute("content", "noindex, nofollow");

    return () => {
      document.title = previousTitle;
      if (created) {
        metaRobots?.remove();
      } else if (originalContent !== null) {
        metaRobots?.setAttribute("content", originalContent);
      }
    };
  }, []);

  const fetchPortfolio = useCallback(async () => {
    setLoadingData(true);
    setBanner(null);
    try {
      const res = await fetch("/api/console/portfolio", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      if (res.status === 401) {
        setAuth((prev) => (prev ? { ...prev, authenticated: false } : prev));
        setAuthError("Session expired. Enter your console password to unlock.");
        return;
      }

      const payload = (await res.json()) as {
        data?: PortfolioContent;
        sha?: string;
        mode?: "local" | "github";
        repo?: string;
        branch?: string;
        lastCommit?: LastCommitInfo;
        error?: string;
      };

      if (!res.ok || !payload.data) {
        throw new Error(payload.error || "Failed to load portfolio data.");
      }

      setSavedData(payload.data);
      setDraft(payload.data);
      setSha(payload.sha ?? "");
      setLastCommit(payload.lastCommit);
    } catch (err) {
      setBanner({
        kind: "error",
        message:
          err instanceof Error ? err.message : "Failed to load portfolio data.",
      });
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initSession() {
      try {
        const res = await fetch("/api/console/auth", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });
        const status = (await res.json()) as AuthStatus;
        if (!active) return;
        setAuth(status);
        if (status.authenticated) {
          await fetchPortfolio();
        }
      } catch {
        if (active) {
          setAuthError("Could not reach console API.");
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    }

    void initSession();
    return () => {
      active = false;
    };
  }, [fetchPortfolio]);

  const isDirty = useMemo(() => {
    if (!savedData || !draft) return false;
    return JSON.stringify(savedData) !== JSON.stringify(draft);
  }, [savedData, draft]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const handleSave = useCallback(async () => {
    if (!draft || saving) return;

    const validation = validatePortfolioContent(draft);
    if (!validation.ok) {
      setBanner({
        kind: "error",
        message: "Please fix the validation errors before saving.",
        details: validation.errors.slice(0, 6),
      });
      return;
    }

    setSaving(true);
    setBanner(null);

    try {
      const res = await fetch("/api/console/portfolio", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: validation.data,
          sha,
          commitMessage: commitMessage.trim() || undefined,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        mode?: "local" | "github";
        data?: PortfolioContent;
        sha?: string;
        commitSha?: string;
        commitUrl?: string;
        branch?: string;
        error?: string;
        errors?: string[];
      };

      if (res.status === 401) {
        setAuth((prev) => (prev ? { ...prev, authenticated: false } : prev));
        setAuthError("Session expired. Enter your console password to unlock.");
        return;
      }

      if (!res.ok || !payload.data) {
        setBanner({
          kind: "error",
          message: payload.error || "Failed to save portfolio changes.",
          details: payload.errors?.slice(0, 6),
        });
        return;
      }

      setSavedData(payload.data);
      setDraft(payload.data);
      setSha(payload.sha ?? "");
      setCommitMessage("");

      if (payload.mode === "github") {
        setBanner({
          kind: "success",
          message: `Committed to ${payload.branch ?? "GitHub"} — Vercel will automatically rebuild and deploy in ~30–60s.`,
          commitSha: payload.commitSha,
          commitUrl: payload.commitUrl,
        });
        if (payload.commitSha) {
          setLastCommit({
            sha: payload.commitSha,
            message:
              commitMessage.trim() ||
              "chore(content): update portfolio via console",
            url: payload.commitUrl,
            date: new Date().toISOString(),
          });
        }
      } else {
        setBanner({
          kind: "success",
          message:
            "Saved to src/data/portfolio.json — your local dev portfolio updated immediately.",
        });
      }
    } catch (err) {
      setBanner({
        kind: "error",
        message:
          err instanceof Error ? err.message : "Network error while saving.",
      });
    } finally {
      setSaving(false);
    }
  }, [commitMessage, draft, saving, sha]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        if (!auth?.authenticated || !draft) return;
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [auth?.authenticated, draft, handleSave]);

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    if (!password || unlocking) return;
    setUnlocking(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/console/auth", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = (await res.json()) as Partial<AuthStatus> & {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setAuthError(payload.error || "Invalid password.");
        return;
      }
      setPassword("");
      setAuth((prev) => ({
        authenticated: true,
        mode: payload.mode ?? prev?.mode ?? "local",
        passwordConfigured: true,
        githubConfigured:
          payload.githubConfigured ?? prev?.githubConfigured ?? false,
        repo: payload.repo ?? prev?.repo ?? "HetulMistry/HetulMistry.github.io",
        branch: payload.branch ?? prev?.branch ?? "main",
      }));
      await fetchPortfolio();
    } catch {
      setAuthError("Failed to authenticate. Check server connection.");
    } finally {
      setUnlocking(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/console/auth", {
      method: "DELETE",
      credentials: "same-origin",
    }).catch(() => {});
    setAuth((prev) => (prev ? { ...prev, authenticated: false } : prev));
    setSavedData(null);
    setDraft(null);
    setBanner(null);
  };

  if (authLoading) {
    return (
      <div className="flex min-h-svh items-center justify-center gap-3 px-6 font-mono text-sm text-slate-400">
        <RefreshCw size={16} aria-hidden className="animate-spin text-sky-400" />
        Opening the console...
      </div>
    );
  }

  if (!auth?.authenticated) {
    return (
      <div className="relative flex min-h-svh flex-col">
        <DotField />
        <header className="relative z-10 mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-6">
          <HomeLink />
          <ThemeControls size="md" />
        </header>

        <main className="relative z-10 flex flex-1 items-center justify-center px-6 pb-28">
          <DeskWindow
            title="~/console"
            actions={<span className="shrink-0">{auth?.mode === "github" ? "github sync" : "local"}</span>}
            className="hero-reveal w-full max-w-md"
            front
          >
            <div className="p-6 sm:p-8">
              <h1 className="font-display text-3xl font-medium tracking-tight text-white">
                Portfolio admin
              </h1>

              {auth && !auth.passwordConfigured ? (
                <div className="mt-6 space-y-6">
                  <Notice tone="warn" title="CONSOLE_PASSWORD is not configured">
                    Add <Code>CONSOLE_PASSWORD=&quot;your-secret&quot;</Code> to <Code>.env.local</Code>{" "}
                    (and in Vercel Project Environment Variables for production), then restart or
                    reload.
                  </Notice>
                  <a href="/" className="key h-11 px-4 text-sm font-medium">
                    <ArrowLeft size={16} aria-hidden /> Back to portfolio
                  </a>
                </div>
              ) : (
                <form onSubmit={handleUnlock} className="mt-6 space-y-5">
                  <div>
                    <label
                      htmlFor="console-password"
                      className="mb-2 block text-sm font-medium text-slate-300"
                    >
                      Admin password
                    </label>
                    <div className="relative">
                      <ConsoleInput
                        id="console-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoFocus
                        autoComplete="current-password"
                        aria-invalid={Boolean(authError)}
                        aria-describedby={authError ? "console-auth-error" : undefined}
                        className="h-12 pr-12"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-md text-slate-400 transition-colors hover:text-white"
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  {authError && (
                    <p
                      id="console-auth-error"
                      role="alert"
                      className="flex items-start gap-2 text-sm leading-6 text-red-400"
                    >
                      <AlertTriangle size={16} aria-hidden className="mt-1 shrink-0" />
                      {authError}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={!password || unlocking}
                      className="key key-primary h-12 flex-1 px-5 text-base font-semibold disabled:pointer-events-none disabled:opacity-40"
                    >
                      <Lock size={16} aria-hidden />
                      {unlocking ? "Checking..." : "Unlock console"}
                    </button>
                    <a href="/" className="key h-12 px-5 text-base font-semibold">
                      Go home
                    </a>
                  </div>
                </form>
              )}
            </div>
          </DeskWindow>
        </main>
      </div>
    );
  }

  const projectCount =
    draft?.projectsSection.categories.reduce(
      (sum, c) => sum + c.projects.length,
      0,
    ) ?? 0;
  const skillCount =
    draft?.skillsSection.categories.reduce(
      (sum, c) => sum + c.skills.length,
      0,
    ) ?? 0;

  const saveLabel = saving
    ? auth.mode === "github"
      ? "Committing..."
      : "Saving..."
    : auth.mode === "github"
      ? "Save & Deploy"
      : "Save changes";

  return (
    <div className="relative min-h-svh">
      {/* On a phone the title row scrolls away and only the actions stay. */}
      <header className="sticky -top-14 z-40 border-b lg:top-0 border-white/10 bg-dark-950/95">
        <div className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-3">
          <div className="flex min-w-0 items-center gap-5">
            <HomeLink label="console" />
            <span className="hidden items-center gap-2 font-mono text-xs text-slate-400 xl:inline-flex">
              {auth.mode === "github" ? (
                <>
                  <GitBranch size={14} aria-hidden /> {auth.repo} ({auth.branch})
                </>
              ) : (
                <>
                  <HardDrive size={14} aria-hidden /> src/data/portfolio.json
                </>
              )}
            </span>
            {draft && (
              <span
                role="status"
                className={`inline-flex items-center gap-2 font-mono text-xs ${
                  isDirty ? "text-amber-300" : "text-emerald-400"
                }`}
              >
                <span aria-hidden className="h-2 w-2 rounded-full bg-current" />
                {isDirty ? "unsaved" : "synced"}
              </span>
            )}
          </div>

          <ThemeControls size="md" className="lg:order-last" />

          <div className="flex w-full items-center gap-2 lg:ml-auto lg:w-auto">
            {auth.mode === "github" && isDirty && (
              <ConsoleInput
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Commit message (optional)"
                aria-label="Optional commit message"
                className="hidden w-60 lg:block"
              />
            )}
            {isDirty && savedData && (
              <button
                type="button"
                onClick={() => {
                  setDraft(savedData);
                  setBanner(null);
                }}
                disabled={saving}
                aria-label="Discard"
                title="Discard changes"
                className="key h-10 w-10 shrink-0 text-sm font-medium disabled:pointer-events-none disabled:opacity-40 sm:w-auto sm:px-3"
              >
                <RotateCcw size={15} aria-hidden /> <span className="hidden sm:inline">Discard</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={!draft || saving || !isDirty}
              title="Ctrl/⌘ + S"
              className="key key-primary h-10 flex-1 whitespace-nowrap px-4 text-sm lg:flex-none font-semibold disabled:pointer-events-none disabled:opacity-40"
            >
              <Save size={15} aria-hidden /> {saveLabel}
            </button>
            <button
              type="button"
              onClick={() => void fetchPortfolio()}
              disabled={loadingData || saving}
              aria-label="Reload"
              title="Reload latest data"
              className="key h-10 w-10 shrink-0 disabled:pointer-events-none disabled:opacity-40"
            >
              <RefreshCw size={16} aria-hidden className={loadingData ? "animate-spin" : undefined} />
            </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              aria-label="View site"
              title="View site"
              className="key h-10 w-10 shrink-0 max-sm:hidden!"
            >
              <ArrowUpRight size={16} aria-hidden />
            </a>
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Lock"
              title="Lock console"
              className="key h-10 w-10 shrink-0"
            >
              <LogOut size={16} aria-hidden />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 pb-24 pt-10">
        {auth.mode === "github" && !auth.githubConfigured && (
          <Notice tone="warn" title="GH_PAT not detected on server" className="mb-8">
            Public repository data can still load, but saving changes to GitHub requires{" "}
            <Code>GH_PAT</Code> with <strong>Contents: Read and write</strong> permission in Vercel
            Environment Variables.
          </Notice>
        )}

        {banner && (
          <Notice
            tone={banner.kind === "success" ? "ok" : "error"}
            title={banner.message}
            className="mb-8"
          >
            {banner.commitUrl && (
              <a
                href={banner.commitUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono underline underline-offset-4 hover:text-white"
              >
                Commit {banner.commitSha} <ArrowUpRight size={14} aria-hidden />
              </a>
            )}
            {banner.details && banner.details.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 font-mono text-[13px]">
                {banner.details.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}
          </Notice>
        )}

        {loadingData && !draft ? (
          <p className="flex h-64 items-center justify-center gap-3 font-mono text-sm text-slate-400">
            <RefreshCw size={16} aria-hidden className="animate-spin text-sky-400" />
            Loading portfolio data...
          </p>
        ) : draft ? (
          <div className="grid gap-8 lg:grid-cols-[200px_1fr] lg:items-start lg:gap-12">
            <aside className="min-w-0 lg:sticky lg:top-30">
              <nav
                aria-label="Console sections"
                className="-mx-6 flex gap-1 overflow-x-auto px-6 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:px-0"
              >
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      aria-current={active ? "page" : undefined}
                      className={`flex h-11 shrink-0 items-center gap-3 rounded-md border px-3 text-left text-sm font-medium transition-colors ${
                        active
                          ? "border-white/10 bg-white/6 text-white"
                          : "border-transparent text-slate-400 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <Icon size={16} aria-hidden className={active ? "text-(--ink-accent)" : undefined} />
                      {tab.label}
                    </button>
                  );
                })}
              </nav>

              <dl className="mt-8 hidden divide-y divide-white/8 border-t border-white/8 font-mono text-[13px] lg:block">
                {[
                  ["projects", projectCount],
                  ["skills", skillCount],
                  ["save", "Ctrl/⌘ S"],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3 py-2.5">
                    <dt className="text-sky-400">{label}</dt>
                    <dd className="tabular-nums text-slate-200">{value}</dd>
                  </div>
                ))}
                {lastCommit && (
                  <div className="py-2.5">
                    <dt className="text-sky-400">last commit</dt>
                    <dd className="mt-1 truncate text-slate-400" title={lastCommit.message}>
                      {lastCommit.sha} {lastCommit.message}
                    </dd>
                  </div>
                )}
              </dl>
            </aside>

            {/* Active Section Form */}
            <div className="min-w-0">
              {activeTab === "personal" && (
                <PersonalEditor draft={draft} onChange={setDraft} />
              )}
              {activeTab === "hero" && (
                <HeroEditor draft={draft} onChange={setDraft} />
              )}
              {activeTab === "about" && (
                <AboutEditor draft={draft} onChange={setDraft} />
              )}
              {activeTab === "skills" && (
                <SkillsEditor draft={draft} onChange={setDraft} />
              )}
              {activeTab === "projects" && (
                <ProjectsEditor draft={draft} onChange={setDraft} />
              )}
              {activeTab === "contact" && (
                <ContactEditor draft={draft} onChange={setDraft} />
              )}
              {activeTab === "json" && (
                <RawJsonEditor draft={draft} onChange={setDraft} />
              )}
            </div>
          </div>
        ) : (
          <p className="py-24 text-center text-slate-400">
            Could not load portfolio data. Press Reload at the top to try again.
          </p>
        )}
      </main>
    </div>
  );
}
