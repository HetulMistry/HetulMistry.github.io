import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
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
    document.title = "Console — Hetul Mistry";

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
      <div className="relative flex min-h-svh items-center justify-center bg-dark-950 px-6 text-slate-300">
        <div className="dev-grid-bg pointer-events-none fixed inset-0 opacity-35" />
        <div className="relative z-10 flex items-center gap-3 font-mono text-xs text-slate-400">
          <RefreshCw size={14} className="animate-spin text-sky-400" />
          <span>Initializing console session...</span>
        </div>
      </div>
    );
  }

  if (!auth?.authenticated) {
    return (
      <div className="relative flex min-h-svh items-center justify-center bg-dark-950 px-6 py-12 text-slate-200">
        <div className="dev-grid-bg pointer-events-none fixed inset-0 opacity-45" />

        <div className="surface-card relative z-10 w-full max-w-md rounded-xl p-6 sm:p-7">
          <div className="mb-6 flex items-center justify-between border-b border-white/8 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-400/10 text-sky-400">
                <Lock size={17} />
              </div>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-sky-400">
                  ~/console
                </p>
                <h1 className="font-display text-lg font-semibold text-white">
                  Portfolio Admin
                </h1>
              </div>
            </div>
            <span className="rounded border border-white/10 bg-white/4 px-2 py-0.5 font-mono text-[10px] text-slate-400">
              {auth?.mode === "github" ? "github sync" : "local"}
            </span>
          </div>

          {auth && !auth.passwordConfigured ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-400/25 bg-amber-400/10 p-4 text-xs leading-relaxed text-amber-200">
                <p className="font-mono font-semibold text-amber-300">
                  CONSOLE_PASSWORD is not configured
                </p>
                <p className="mt-1.5 text-amber-200/85">
                  Add{" "}
                  <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono">
                    CONSOLE_PASSWORD=&quot;your-secret&quot;
                  </code>{" "}
                  to{" "}
                  <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono">
                    .env.local
                  </code>{" "}
                  (and in Vercel Project Environment Variables for production),
                  then restart or reload.
                </p>
              </div>
              <a
                href="/"
                className="inline-flex items-center gap-2 font-mono text-xs text-slate-400 transition hover:text-white"
              >
                <ArrowLeft size={13} />
                Back to Portfolio
              </a>
            </div>
          ) : (
            <form onSubmit={handleUnlock} className="space-y-4">
              <div>
                <label
                  htmlFor="console-password"
                  className="mb-1.5 block font-mono text-xs text-slate-300"
                >
                  Admin Password
                </label>
                <div className="relative">
                  <ConsoleInput
                    id="console-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter console password..."
                    autoFocus
                    autoComplete="current-password"
                    className="pr-10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="flex items-start gap-2 rounded-md border border-red-400/25 bg-red-400/10 px-3 py-2 font-mono text-xs text-red-300">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={!password || unlocking}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-white px-4 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 disabled:pointer-events-none disabled:opacity-50"
              >
                <Lock size={14} />
                {unlocking ? "Verifying..." : "Unlock Console"}
              </button>

              <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                <a
                  href="/"
                  className="inline-flex items-center gap-1.5 font-mono transition hover:text-slate-200"
                >
                  <ArrowLeft size={12} />
                  Back to Portfolio
                </a>
                <span className="font-mono text-[11px]">private route</span>
              </div>
            </form>
          )}
        </div>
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

  return (
    <div className="relative min-h-svh bg-dark-950 text-slate-200">
      <div className="dev-grid-bg pointer-events-none fixed inset-0 opacity-25" />

      {/* Top Console Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07090f]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="/"
              title="View live portfolio"
              className="flex items-center gap-2 font-display text-base font-semibold text-white transition hover:text-sky-300"
            >
              <span className="font-mono text-xs text-sky-400">~/</span>
              <span>console</span>
            </a>

            <span className="hidden items-center gap-1.5 rounded border border-white/10 bg-white/4 px-2.5 py-1 font-mono text-[11px] text-slate-300 sm:inline-flex">
              {auth.mode === "github" ? (
                <>
                  <GitBranch size={12} className="text-sky-400" />
                  <span>
                    {auth.repo} ({auth.branch})
                  </span>
                </>
              ) : (
                <>
                  <HardDrive size={12} className="text-emerald-400" />
                  <span>local · src/data/portfolio.json</span>
                </>
              )}
            </span>

            {draft && (
              <span
                className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-mono text-[11px] ${
                  isDirty
                    ? "border border-amber-400/25 bg-amber-400/10 text-amber-300"
                    : "border border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isDirty ? "bg-amber-400" : "bg-emerald-400"
                  }`}
                />
                {isDirty ? "unsaved" : "synced"}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {auth.mode === "github" && isDirty && (
              <ConsoleInput
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Commit message (optional)..."
                aria-label="Optional commit message"
                className="hidden h-8 w-56 font-mono text-xs lg:block"
              />
            )}

            <button
              type="button"
              onClick={() => void fetchPortfolio()}
              disabled={loadingData || saving}
              title="Reload latest data"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-white/4 px-2.5 font-mono text-xs text-slate-300 transition hover:border-white/20 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                size={13}
                className={loadingData ? "animate-spin" : undefined}
              />
              <span className="hidden sm:inline">Reload</span>
            </button>

            {isDirty && savedData && (
              <button
                type="button"
                onClick={() => {
                  setDraft(savedData);
                  setBanner(null);
                }}
                disabled={saving}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-white/4 px-2.5 font-mono text-xs text-slate-300 transition hover:border-white/20 hover:text-white"
              >
                <RotateCcw size={13} />
                <span className="hidden sm:inline">Discard</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={!draft || saving || !isDirty}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-white px-3.5 text-xs font-semibold text-slate-950 transition hover:bg-slate-200 disabled:pointer-events-none disabled:opacity-40"
            >
              <Save size={13} />
              <span>
                {saving
                  ? auth.mode === "github"
                    ? "Committing..."
                    : "Saving..."
                  : auth.mode === "github"
                    ? "Save & Deploy"
                    : "Save Changes"}
              </span>
            </button>

            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-white/4 px-2.5 font-mono text-xs text-slate-300 transition hover:border-white/20 hover:text-white"
            >
              <span>View Site</span>
            </a>

            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Lock console"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-white/4 px-2.5 font-mono text-xs text-slate-400 transition hover:border-red-400/30 hover:text-red-300"
            >
              <LogOut size={13} />
              <span className="hidden md:inline">Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {auth.mode === "github" && !auth.githubConfigured && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-xs text-amber-200">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-400" />
            <div>
              <p className="font-mono font-semibold text-amber-300">
                GH_PAT not detected on server
              </p>
              <p className="mt-0.5 text-amber-200/85">
                Public repository data can still load, but saving changes to
                GitHub requires{" "}
                <code className="rounded bg-black/30 px-1 py-0.5 font-mono">
                  GH_PAT
                </code>{" "}
                with <strong>Contents: Read and write</strong> permission in
                Vercel Environment Variables.
              </p>
            </div>
          </div>
        )}

        {banner && (
          <div
            className={`mb-5 rounded-lg border px-4 py-3 text-xs ${
              banner.kind === "success"
                ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                : "border-red-400/25 bg-red-400/10 text-red-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {banner.kind === "success" ? (
                  <CheckCircle2
                    size={15}
                    className="shrink-0 text-emerald-400"
                  />
                ) : (
                  <AlertTriangle
                    size={15}
                    className="shrink-0 text-red-400"
                  />
                )}
                <span className="font-mono">{banner.message}</span>
              </div>
              {banner.commitUrl && (
                <a
                  href={banner.commitUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-emerald-300 underline underline-offset-4 hover:text-white"
                >
                  Commit {banner.commitSha} ↗
                </a>
              )}
            </div>
            {banner.details && banner.details.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-6 font-mono text-[11px] text-red-200/90">
                {banner.details.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {loadingData && !draft ? (
          <div className="surface-card flex h-64 items-center justify-center rounded-xl font-mono text-xs text-slate-400">
            <RefreshCw size={15} className="mr-2 animate-spin text-sky-400" />
            Loading portfolio data...
          </div>
        ) : draft ? (
          <div className="grid gap-6 lg:grid-cols-[220px_1fr] lg:items-start">
            {/* Section Navigation */}
            <aside className="lg:sticky lg:top-20">
              <nav
                aria-label="Console sections"
                className="surface-card flex gap-1 overflow-x-auto rounded-xl p-2 lg:flex-col"
              >
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                        active
                          ? "border border-sky-400/25 bg-sky-400/12 text-white"
                          : "border border-transparent text-slate-400 hover:bg-white/4 hover:text-slate-200"
                      }`}
                    >
                      <Icon
                        size={14}
                        className={active ? "text-sky-400" : "text-slate-500"}
                      />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="surface-card mt-4 hidden rounded-xl p-3.5 font-mono text-[11px] text-slate-400 lg:block">
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Projects</span>
                  <span className="text-slate-200">{projectCount}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Skills</span>
                  <span className="text-slate-200">{skillCount}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Shortcut</span>
                  <span className="text-sky-400">Ctrl/⌘ + S</span>
                </div>
                {lastCommit && (
                  <div className="mt-2 border-t border-white/8 pt-2">
                    <span className="block text-[10px] text-slate-500">
                      Latest commit
                    </span>
                    <span className="mt-0.5 block truncate text-slate-300">
                      {lastCommit.sha} · {lastCommit.message}
                    </span>
                  </div>
                )}
              </div>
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
          <div className="surface-card rounded-xl p-8 text-center font-mono text-xs text-slate-400">
            Could not load portfolio data. Click Reload above to retry.
          </div>
        )}
      </main>
    </div>
  );
}
