import { useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { DeskWindow } from "@/components/ui/desk-window";
import { portfolioData } from "@/data/portfolioData";
import { allRoutes, seoRoutes } from "@/data/seoRoutes";

export interface LogLine {
  text: string;
  tone?: "command" | "error" | "warn" | "muted";
}

interface ErrorPageLayoutProps {
  code: string;
  headline: string;
  description: string;
  /** What the visitor's shell would have been running. */
  command: string;
  logName: string;
  log: LogLine[];
  actions: ReactNode;
  /** Decoration behind the copy. Left out where the page has to survive anything. */
  backdrop?: ReactNode;
}

const tones = {
  command: "text-slate-200",
  error: "text-red-400",
  warn: "text-amber-300",
  muted: "text-slate-400",
};

/**
 * Shared frame for the error pages. The app sends crashes to /500, so this uses plain links
 * and skips the site navbar: a crash in here would reload the page forever.
 */
export function ErrorPageLayout({
  code,
  headline,
  description,
  command,
  logName,
  log,
  actions,
  backdrop,
}: ErrorPageLayoutProps) {
  const [time] = useState(() => new Date().toLocaleString("en", { dateStyle: "medium", timeStyle: "medium" }));

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${code}: ${headline} | ${portfolioData.personal.name}`;

    const metaRobots = document.querySelector('meta[name="robots"]');
    const originalRobots = metaRobots?.getAttribute("content") ?? "index, follow";
    metaRobots?.setAttribute("content", "noindex, nofollow");

    return () => {
      document.title = previousTitle;
      metaRobots?.setAttribute("content", originalRobots);
    };
  }, [code, headline]);

  const lines: LogLine[] = [...log, { text: time, tone: "muted" }];

  return (
    <div className="runtime-3d-off relative flex min-h-svh flex-col">
      {backdrop}
      <header className="relative z-20">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
          <a
            href="/"
            className="group flex min-h-11 items-center gap-2 font-display text-lg font-semibold text-white"
          >
            <span className="font-mono text-sm text-sky-400 transition group-hover:text-sky-300">
              ~/
            </span>
            <span>{portfolioData.personal.name}</span>
          </a>
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {seoRoutes.map((route) => (
              <a
                key={route.path}
                href={route.path}
                className="flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
              >
                {route.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 flex-col">
        <div className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-6 py-16 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div className="min-w-0">
            <p className="hero-reveal mb-5 break-all font-mono text-sm text-slate-400" aria-hidden>
              <span className="text-emerald-400">~/portfolio</span>{" "}
              <span className="text-sky-400">$</span> {command}
            </p>
            <h1 className="hero-reveal font-display text-5xl font-medium tracking-tight text-balance text-white sm:text-7xl">
              {headline}
            </h1>
            <p
              className="hero-reveal mt-7 max-w-xl text-pretty text-lg leading-8 text-slate-300"
              style={{ animationDelay: "70ms" }}
            >
              {description}
            </p>
            <div
              className="hero-reveal mt-8 flex flex-wrap items-center gap-3"
              style={{ animationDelay: "130ms" }}
            >
              {actions}
            </div>
          </div>

          <div className="hero-reveal min-w-0" style={{ animationDelay: "130ms" }}>
            <DeskWindow
              title={logName}
              actions={<span className="shrink-0 text-red-400">exit {code}</span>}
              draggable
              front
            >
              <div className="space-y-1.5 px-5 py-5 font-mono text-[13px] leading-6">
                {lines.map((line, index) => (
                  <p
                    key={index}
                    className={`hero-reveal wrap-anywhere whitespace-pre-wrap ${tones[line.tone ?? "muted"]}`}
                    style={{ animationDelay: `${260 + index * 140}ms` }}
                  >
                    {line.tone === "command" && <span className="text-sky-400">$ </span>}
                    {line.text}
                  </p>
                ))}
              </div>
            </DeskWindow>
          </div>
        </div>

        <nav aria-label="More pages" className="mx-auto w-full max-w-7xl px-6">
          <ul className="grid border-t border-white/10 sm:grid-cols-2 sm:gap-x-16">
            {[{ path: "/", label: "Home" }, ...allRoutes].map((route) => (
              <li key={route.path} className="border-b border-white/10">
                <a
                  href={route.path}
                  className="flex min-h-20 items-center justify-between gap-4 py-5 font-display text-2xl font-medium tracking-tight text-white transition-colors hover:text-(--ink-accent) sm:text-3xl"
                >
                  {route.label}
                  <ArrowUpRight size={22} strokeWidth={1.5} aria-hidden className="text-slate-400" />
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-10 pt-8 text-sm text-slate-400 lg:pb-16">
        © {new Date().getFullYear()} {portfolioData.personal.name}. Built with{" "}
        {portfolioData.footer.builtWith}.
      </footer>
    </div>
  );
}
