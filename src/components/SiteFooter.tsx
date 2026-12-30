import { LiveName } from "@/components/ui/live-name";
import { portfolioData } from "@/data/portfolioData";
import { allRoutes } from "@/data/seoRoutes";
import { Link } from "react-router-dom";

export function SiteFooter() {
  return (
    <footer className="mt-24 px-6 pb-10 lg:pb-16">
      <div className="mx-auto max-w-7xl">
        <LiveName name={portfolioData.personal.name} />
      </div>
      <div className="mx-auto mt-6 flex max-w-7xl flex-col justify-between gap-6 border-t border-white/10 pt-6 text-sm text-slate-400 lg:flex-row lg:items-center">
        <p>
          © {new Date().getFullYear()} {portfolioData.personal.name}. Built with{" "}
          {portfolioData.footer.builtWith}.
        </p>
        <nav aria-label="Footer" className="-mx-2 flex flex-wrap sm:-mx-3">
          {allRoutes.map((route) => (
            <Link
              key={route.path}
              to={route.path}
              className="flex min-h-11 items-center px-2 sm:px-3 transition-colors hover:text-white"
            >
              {route.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
