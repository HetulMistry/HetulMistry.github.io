import { useRef, useState, type ReactElement } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  Cpu,
  ExternalLink,
  FolderGit2,
  Link2,
  Mail,
  Moon,
  Palette,
  RotateCw,
  Search,
  Sun,
  Terminal as TerminalIcon,
  User,
} from "lucide-react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { portfolioData } from "@/data/portfolioData";
import { PALETTE_KEYS, TERMINAL_KEYS } from "@/lib/shortcuts";
import { setThemePanelOpen, toggleThemeAnimated, useTheme } from "@/lib/theme";

const SECTIONS = [
  { id: "projects", label: "Projects", icon: <FolderGit2 /> },
  { id: "about", label: "About", icon: <User /> },
  { id: "skills", label: "Skills", icon: <Cpu /> },
  { id: "contact", label: "Contact", icon: <Mail /> },
];

/** Text fields keep the browser's menu, so paste and spell check still work. */
const NATIVE_MENU =
  "input, textarea, select, [contenteditable='true'], [data-slot='dialog-content']";

const copy = (text: string) => void navigator.clipboard.writeText(text);

type Navigation = { canGoBack: boolean; canGoForward: boolean };
const history = () =>
  (window as Window & { navigation?: Navigation }).navigation ?? {
    canGoBack: true,
    canGoForward: true,
  };

interface Target {
  /** Address of the link under the pointer. */
  link: string;
  selection: string;
  canGoBack: boolean;
  canGoForward: boolean;
}

interface PageContextMenuProps {
  children: ReactElement;
  terminalOpen: boolean;
  onOpenPalette: () => void;
  onToggleTerminal: () => void;
  onNavigateSection: (id: string) => void;
}

/** The page's right-click menu. It leads with whatever was clicked. */
export function PageContextMenu({
  children,
  terminalOpen,
  onOpenPalette,
  onToggleTerminal,
  onNavigateSection,
}: PageContextMenuProps) {
  const { isLight } = useTheme();
  // A long press belongs to the phone: it selects text and previews links.
  const touch = useMediaQuery("(pointer: coarse)");
  const clicked = useRef<Element | null>(null);
  const [target, setTarget] = useState<Target>({
    link: "",
    selection: "",
    canGoBack: true,
    canGoForward: true,
  });

  const onOpenChange = (open: boolean) => {
    if (!open) return;
    const { canGoBack, canGoForward } = history();
    setTarget({
      link: clicked.current?.closest<HTMLAnchorElement>("a[href]")?.href ?? "",
      selection: window.getSelection()?.toString().trim() ?? "",
      canGoBack,
      canGoForward,
    });
  };

  const { link, selection } = target;

  return (
    <ContextMenu onOpenChange={onOpenChange}>
      <ContextMenuTrigger
        asChild
        disabled={touch}
        style={touch ? { WebkitTouchCallout: "default" } : undefined}
        onContextMenuCapture={(event) => {
          if (touch) return;
          clicked.current = event.target as Element;
          if ((event.target as Element).closest(NATIVE_MENU)) event.stopPropagation();
        }}
      >
        {children}
      </ContextMenuTrigger>

      <ContextMenuContent className="w-64">
        <div className="grid grid-cols-4 gap-1">
          {[
            {
              label: "Back",
              icon: <ArrowLeft />,
              disabled: !target.canGoBack,
              run: () => window.history.back(),
            },
            {
              label: "Forward",
              icon: <ArrowRight />,
              disabled: !target.canGoForward,
              run: () => window.history.forward(),
            },
            {
              label: "Reload",
              icon: <RotateCw />,
              run: () => window.location.reload(),
            },
            {
              label: "Copy page link",
              icon: <Link2 />,
              run: () => copy(window.location.href),
            },
          ].map(({ label, icon, disabled, run }) => (
            <ContextMenuItem
              key={label}
              aria-label={label}
              title={label}
              disabled={disabled}
              className="justify-center px-0"
              onSelect={run}
            >
              {icon}
            </ContextMenuItem>
          ))}
        </div>
        <ContextMenuSeparator />

        {link && (
          <>
            <ContextMenuItem onSelect={() => window.open(link, "_blank", "noopener")}>
              <ExternalLink />
              Open link in new tab
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => copy(link.replace(/^mailto:/, ""))}>
              <Copy />
              {link.startsWith("mailto:") ? "Copy email address" : "Copy link address"}
            </ContextMenuItem>
          </>
        )}
        {selection && (
          <ContextMenuItem onSelect={() => copy(selection)}>
            <Copy />
            <span className="truncate">Copy “{selection}”</span>
          </ContextMenuItem>
        )}
        {(link || selection) && <ContextMenuSeparator />}

        <ContextMenuItem onSelect={onOpenPalette}>
          <Search />
          Search
          <ContextMenuShortcut>{PALETTE_KEYS}</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={onToggleTerminal}>
          <TerminalIcon />
          {terminalOpen ? "Hide terminal" : "Open terminal"}
          <ContextMenuShortcut>{TERMINAL_KEYS}</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={toggleThemeAnimated}>
          {isLight ? <Moon /> : <Sun />}
          {isLight ? "Switch to dark" : "Switch to light"}
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => setThemePanelOpen(true)}>
          <Palette />
          Customize theme
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => copy(portfolioData.personal.email)}>
          <Copy />
          Copy my email
        </ContextMenuItem>
        <ContextMenuSeparator />

        <ContextMenuLabel>Go to</ContextMenuLabel>
        {SECTIONS.map(({ id, label, icon }) => (
          <ContextMenuItem key={id} onSelect={() => onNavigateSection(id)}>
            {icon}
            {label}
          </ContextMenuItem>
        ))}
        <ContextMenuItem
          onSelect={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <ArrowUp />
          Back to top
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
