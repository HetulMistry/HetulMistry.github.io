import { ArrowDownRight, Copy, Menu, Moon, Search, Sun, Terminal, X } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { memo, useEffect, useState } from "react";
import type { MouseEvent } from "react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { revealPortfolioSection } from "@/lib/section-reveal";
import { toggleTheme, useTheme } from "@/lib/theme";
import { portfolioData } from "@/data/portfolioData";

const navLinks = [
  { label: "Projects", href: "#projects" },
  { label: "About", href: "#about" },
  { label: "Skills", href: "#skills" },
  { label: "Contact", href: "#contact" },
];

interface NavbarProps {
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  onSearchClick: () => void;
  onToggleTerminal: () => void;
}

const Navbar = memo(function Navbar({
  mobileOpen,
  onMobileOpenChange,
  onSearchClick,
  onToggleTerminal,
}: NavbarProps) {
  const { isLight } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");

  const handleNavClick = (
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
    closeMobile = false,
  ) => {
    const targetId = href.replace("#", "");
    revealPortfolioSection(targetId);

    if (!closeMobile) {
      onMobileOpenChange(false);
      return;
    }

    const element = document.getElementById(targetId);
    if (!element) {
      onMobileOpenChange(false);
      return;
    }

    event.preventDefault();
    onMobileOpenChange(false);

    window.setTimeout(() => {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", href);
    }, 80);
  };

  useEffect(() => {
    let ticking = false;

    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          setScrolled(window.scrollY > 32);
          if (window.scrollY < 240) {
            setActiveSection("");
          }
          ticking = false;
        });

        ticking = true;
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const sectionIds = ["about", "skills", "projects", "contact"];
    const observed = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(`#${visible[0].target.id}`);
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: [0.1, 0.4] },
    );

    const observeAvailable = () => {
      for (const id of sectionIds) {
        if (observed.has(id)) continue;
        const el = document.getElementById(id);
        if (el) {
          observer.observe(el);
          observed.add(id);
        }
      }
      return observed.size === sectionIds.length;
    };

    let mutationObserver: MutationObserver | null = null;
    if (!observeAvailable() && typeof MutationObserver !== "undefined") {
      const targetRoot = document.querySelector("main") ?? document.body;
      mutationObserver = new MutationObserver(() => {
        if (observeAvailable()) {
          mutationObserver?.disconnect();
          mutationObserver = null;
        }
      });
      mutationObserver.observe(targetRoot, { childList: true, subtree: true });
    }

    return () => {
      mutationObserver?.disconnect();
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onMobileOpenChange(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onMobileOpenChange]);

  return (
    <nav
      className={`pointer-events-auto fixed left-0 right-(--removed-body-scroll-bar-size,0px) top-0 z-50 transition-colors duration-200 ${scrolled
        ? "border-b border-white/10 bg-dark-950/95 shadow-lg shadow-black/25"
        : "bg-transparent"
        }`}
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <a
          href="#"
          className="group flex items-center gap-2 font-display text-lg font-semibold text-white"
        >
          <span className="font-mono text-sm text-sky-400 transition group-hover:text-sky-300">
            ~/
          </span>
          <span>{portfolioData.personal.name}</span>
        </a>

        <div className="hidden items-center gap-1 lg:flex">
          {navLinks.map((link) => {
            const isActive = activeSection === link.href;
            return (
              <ContextMenu key={link.label}>
                <ContextMenuTrigger asChild>
                  <a
                    href={link.href}
                    onClick={(event) => handleNavClick(event, link.href)}
                    className={`relative rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${isActive
                      ? "text-white"
                      : "text-slate-400 hover:bg-white/5 hover:text-white"
                      }`}
                  >
                    {isActive && (
                      <span className="absolute inset-0 -z-10 rounded-md border border-white/10 bg-white/6 transition-opacity duration-150" />
                    )}
                    {link.label}
                  </a>
                </ContextMenuTrigger>
                <ContextMenuContent className="w-56">
                  <ContextMenuLabel>{link.href}</ContextMenuLabel>
                  <ContextMenuItem
                    onSelect={() => {
                      const targetId = link.href.replace("#", "");
                      revealPortfolioSection(targetId);
                      document
                        .getElementById(targetId)
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                  >
                    <ArrowDownRight />
                    Scroll to {link.label}
                  </ContextMenuItem>
                  <ContextMenuItem
                    onSelect={() => {
                      navigator.clipboard.writeText(
                        `${window.location.origin}/${link.href}`,
                      );
                    }}
                  >
                    <Copy />
                    Copy section link
                  </ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem onSelect={onToggleTerminal}>
                    <Terminal />
                    Toggle Projects Terminal
                    <ContextMenuShortcut>^`</ContextMenuShortcut>
                  </ContextMenuItem>
                  <ContextMenuItem onSelect={onSearchClick}>
                    <Search />
                    Command Palette
                    <ContextMenuShortcut>⌘K</ContextMenuShortcut>
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>
            );
          })}
          <div className="ml-3 flex items-center gap-1.5">
            <a
              href={portfolioData.personal.githubProfileUrl}
              target="_blank"
              rel="noreferrer"
              title="GitHub"
              className="flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-3 py-2 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/8"
            >
              <FaGithub size={16} />
              <span className="hidden xl:inline">GitHub</span>
            </a>
            <a
              href={portfolioData.personal.linkedinUrl}
              target="_blank"
              rel="noreferrer"
              title="LinkedIn"
              className="flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-3 py-2 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/8"
            >
              <FaLinkedin size={16} />
              <span className="hidden xl:inline">LinkedIn</span>
            </a>
          </div>
          <button
            type="button"
            onClick={onSearchClick}
            className="ml-1.5 flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-3 py-2 text-sm font-semibold text-slate-300 transition hover:border-sky-400/30 hover:bg-white/8 hover:text-white"
            title="Open Command Palette (⌘K)"
          >
            <Search size={14} className="opacity-75" />
            <span className="hidden text-xs font-medium text-slate-400 xl:inline">
              Search
            </span>
            <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-0.5 rounded border border-white/10 bg-white/5 px-1.5 font-mono text-[10px] font-medium text-slate-400">
              <span>⌘</span>K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
            aria-pressed={isLight}
            title={isLight ? "Switch to dark theme" : "Switch to light theme"}
            className="ml-1.5 flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-white/4 text-slate-300 transition hover:border-sky-400/35 hover:bg-white/8 hover:text-white"
          >
            {isLight ? (
              <Moon size={15} className="text-sky-600" />
            ) : (
              <Sun size={15} className="text-amber-300" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
            aria-pressed={isLight}
            className="rounded-md border border-white/10 bg-white/4 p-2 text-white"
          >
            {isLight ? (
              <Moon size={19} className="text-sky-600" />
            ) : (
              <Sun size={19} className="text-amber-300" />
            )}
          </button>
          <button
            onClick={() => onMobileOpenChange(!mobileOpen)}
            className="rounded-md border border-white/10 bg-white/4 p-2 text-white"
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Close mobile menu"
            className="fixed inset-0 z-40 bg-black/25 lg:hidden"
            onClick={() => onMobileOpenChange(false)}
          />
          <div
            className="hero-reveal relative z-50 border-b border-white/10 bg-dark-950/98 lg:hidden"
            id="mobile-menu"
          >
            <div className="flex flex-col gap-1 px-6 pb-6">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={(event) => handleNavClick(event, link.href, true)}
                  className="rounded-md px-3 py-3 text-left text-slate-300 transition hover:bg-white/5 hover:text-white"
                >
                  {link.label}
                </a>
              ))}
              <a
                href={portfolioData.personal.githubProfileUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 flex items-center justify-center gap-2 rounded-md border border-white/10 bg-white/4 px-3 py-3 font-semibold text-white"
              >
                <FaGithub size={18} />
                GitHub
              </a>
              <a
                href={portfolioData.personal.linkedinUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 flex items-center justify-center gap-2 rounded-md border border-white/10 bg-white/4 px-3 py-3 font-semibold text-white"
              >
                <FaLinkedin size={18} />
                LinkedIn
              </a>
              <button
                onClick={() => {
                  onMobileOpenChange(false);
                  onSearchClick();
                }}
                className="mt-2 flex items-center justify-center gap-2 rounded-md border border-sky-400/20 bg-sky-400/10 px-3 py-3 text-center font-semibold text-sky-300"
              >
                <Search size={14} />
                Open Command Palette
              </button>
            </div>
          </div>
        </>
      )}
    </nav>
  );
});

export default Navbar;
