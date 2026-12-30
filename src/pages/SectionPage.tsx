import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import About from "@/components/About";
import Contact from "@/components/Contact";
import Navbar from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import Skills from "@/components/Skills";
import { allRoutes, STYLENOME_ROUTE, type SeoRoute } from "@/data/seoRoutes";
import { StylenomeCase } from "@/pages/StylenomeCase";

const CommandPaletteModal = lazy(() => import("@/components/CommandPaletteModal"));

/** One section as a page of its own, for visitors who arrive at its address. */
export default function SectionPage({ route }: { route: SeoRoute }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const openIde = () => navigate("/projects");

  useEffect(() => {
    document.title = route.title;
    window.scrollTo(0, 0);
  }, [route]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const others = allRoutes.filter((other) => other !== route);

  return (
    <div className="runtime-3d-off relative min-h-screen">
      <Navbar
        mobileOpen={menuOpen}
        onMobileOpenChange={setMenuOpen}
        onSearchClick={() => setPaletteOpen(true)}
        onToggleTerminal={openIde}
      />
      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            open
            onOpenChange={setPaletteOpen}
            onNavigateSection={(id) => navigate(`/${id}`)}
            onOpenFileInIDE={openIde}
            onToggleTerminal={openIde}
            onRunTerminalCommand={openIde}
          />
        </Suspense>
      )}

      <main className="overflow-x-clip pt-10">
        <section id={route.sectionId} className="section-shell">
          {route === STYLENOME_ROUTE && <StylenomeCase />}
          {route.sectionId === "about" && <About asSection={false} heading="h1" />}
          {route.sectionId === "skills" && <Skills asSection={false} heading="h1" />}
          {route.sectionId === "contact" && <Contact asSection={false} heading="h1" />}
        </section>

        <nav aria-label="More pages" className="mx-auto max-w-7xl px-6 pb-8">
          <ul className="grid border-t border-white/10 sm:grid-cols-2 sm:gap-x-16">
            {others.map((other) => (
              <li key={other.path} className="border-b border-white/10">
                <Link
                  to={other.path}
                  className="group flex min-h-20 items-center justify-between gap-4 py-5 font-display text-2xl font-medium tracking-tight text-white transition-colors hover:text-(--ink-accent) sm:text-3xl"
                >
                  {other.label}
                  <ArrowUpRight size={22} strokeWidth={1.5} aria-hidden className="text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {route.sectionId !== "contact" && <SiteFooter />}
      </main>
    </div>
  );
}
