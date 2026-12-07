import { useEffect, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { portfolioData } from "@/data/portfolioData";

interface ErrorPageLayoutProps {
  pageTitle: string;
  badge: string;
  code: string;
  headline: string;
  description: string;
  terminal: ReactNode;
  actions: ReactNode;
}

const navLinks = [
  { label: "About", href: "/#about" },
  { label: "Skills", href: "/#skills" },
  { label: "Projects", href: "/#projects" },
  { label: "Contact", href: "/#contact" },
];

export function ErrorPageLayout({
  pageTitle,
  badge,
  code,
  headline,
  description,
  terminal,
  actions,
}: ErrorPageLayoutProps) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = pageTitle;

    const metaRobots = document.querySelector('meta[name="robots"]');
    const originalRobots = metaRobots?.getAttribute("content") ?? "index, follow";
    metaRobots?.setAttribute("content", "noindex, nofollow");

    return () => {
      document.title = previousTitle;
      metaRobots?.setAttribute("content", originalRobots);
    };
  }, [pageTitle]);

  return (
    <div className="relative flex min-h-svh flex-col bg-dark-950 text-slate-200">
      <nav
        aria-label="Site navigation"
        className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-dark-950/90 backdrop-blur-xl"
      >
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
          <a
            href="/"
            className="group flex items-center gap-2 font-display text-lg font-semibold text-white"
          >
            <span className="font-mono text-sm text-sky-400 transition group-hover:text-sky-300">
              ~/
            </span>
            <span>{portfolioData.personal.name}</span>
          </a>
          <div className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="rounded-md px-3 py-2 text-sm font-medium text-slate-400 transition hover:bg-white/5 hover:text-white"
              >
                {link.label}
              </a>
            ))}
            <a
              href={portfolioData.personal.githubProfileUrl}
              target="_blank"
              rel="noreferrer"
              className="ml-2 rounded-md border border-white/10 bg-white/4 px-3.5 py-2 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/8"
            >
              GitHub
            </a>
            <a
              href={portfolioData.personal.linkedinUrl}
              target="_blank"
              rel="noreferrer"
              className="ml-1.5 rounded-md border border-white/10 bg-white/4 px-3.5 py-2 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/8"
            >
              LinkedIn
            </a>
          </div>
        </div>
      </nav>

      <main className="relative z-10 flex flex-1 items-center pt-20">
        <div className="dev-grid-bg pointer-events-none absolute inset-0 z-0 opacity-50" />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-6 py-16">
          <div className="mb-6 inline-flex items-center gap-2 rounded-md border border-red-400/20 bg-red-400/10 px-3 py-1.5 font-mono text-xs text-red-300">
            <span className="h-2 w-2 rounded-full bg-red-400" />
            {badge}
          </div>

          <div className="font-display text-7xl font-bold leading-none tracking-tight text-[#ff5f57] sm:text-9xl">
            {code}
          </div>

          <h1 className="mt-4 font-display text-2xl font-semibold text-[#ffbd2e] sm:text-3xl">
            {headline}
          </h1>

          <p className="mt-3 max-w-xl text-base leading-7 text-slate-400">
            {description}
          </p>

          <div className="my-8 max-w-2xl">{terminal}</div>

          <div className="flex flex-wrap gap-3">{actions}</div>
        </div>
      </main>

      <div className="mx-auto w-full max-w-7xl px-6">
        <div className="h-px bg-white/10" />
      </div>

      <footer className="px-6 py-9">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 text-sm text-slate-500 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {portfolioData.personal.name}. Built
            with {portfolioData.footer.builtWith}.
          </p>
          <a
            href={portfolioData.personal.website}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 font-mono text-xs transition hover:text-slate-300"
          >
            {portfolioData.personal.website.replace("https://", "")}
            <ArrowUpRight size={14} />
          </a>
        </div>
      </footer>
    </div>
  );
}
