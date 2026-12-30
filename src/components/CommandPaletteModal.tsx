import { useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Copy,
  Cpu,
  FileCode2,
  FileJson,
  FileText,
  FolderGit2,
  Globe,
  Mail,
  Moon,
  Palette,
  ScanEye,
  Sun,
  Terminal as TerminalIcon,
  User,
} from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import type { WorkspaceFileId } from "@/components/IdeTerminal";
import { portfolioData } from "@/data/portfolioData";
import { STYLENOME_ROUTE } from "@/data/seoRoutes";
import { rankGroups, type Rankable } from "@/lib/commandRank";
import { openPlayground } from "@/lib/ide/browserStore";
import { TERMINAL_KEYS } from "@/lib/shortcuts";
import { setThemePanelOpen, toggleThemeAnimated, useTheme } from "@/lib/theme";
import {
  CommandDialog,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";

const { personal } = portfolioData;

const allProjects = portfolioData.projectsSection.categories.flatMap(
  (category) => category.projects,
);

const TERMINAL_COMMANDS = [
  { command: "whoami", hint: "Print a short profile" },
  { command: "skills", hint: "List the tech stack" },
  { command: "git log", hint: "Show recent commits" },
  { command: "help", hint: "List every command" },
];

function getProjectFileIcon(filename: string) {
  if (filename.endsWith(".tsx")) return <FileCode2 className="text-sky-400" />;
  if (filename.endsWith(".ts")) return <FileCode2 className="text-indigo-400" />;
  if (filename.endsWith(".js")) return <FileCode2 className="text-amber-400" />;
  return <FileText className="text-emerald-400" />;
}

interface PaletteRow extends Rankable {
  icon: ReactNode;
  /** File names and shell commands are set in the code face. */
  code?: boolean;
  /** Leaves the site in a new tab. */
  external?: boolean;
  shortcut?: string;
  status?: string;
  onSelect: () => void;
}

interface PaletteGroup {
  heading: string;
  rows: PaletteRow[];
}

/** Lives inside the dialog, so the search starts empty every time it opens. */
function PaletteBody({ groups }: { groups: PaletteGroup[] }) {
  const [search, setSearch] = useState("");
  const visible = rankGroups<PaletteRow, PaletteGroup>(groups, search);

  return (
    <>
      <CommandInput
        value={search}
        onValueChange={setSearch}
        placeholder="Search or jump to"
      />
      <CommandList>
        {visible.length === 0 && (
          <p
            role="status"
            className="px-6 py-10 text-center text-sm text-pretty text-(--menu-dim)"
          >
            Nothing matches “{search.trim()}”. Try a section, a file name or a
            terminal command.
          </p>
        )}
        {visible.map(({ heading, rows }) => (
          <CommandGroup key={heading} heading={heading}>
            {rows.map(({ icon, label, hint, code, external, shortcut, status, onSelect }) => (
              <CommandItem key={label} value={label} onSelect={onSelect}>
                {icon}
                <span
                  className={`shrink-0 ${code ? "font-mono text-[13px]" : "font-medium"}`}
                >
                  {label}
                </span>
                {hint && (
                  <span className="min-w-0 truncate text-[13px] text-(--menu-dim)">
                    {hint}
                  </span>
                )}
                {status && (
                  <span className="ml-auto shrink-0 text-xs text-(--menu-dim)">
                    {status}
                  </span>
                )}
                {shortcut && <CommandShortcut>{shortcut}</CommandShortcut>}
                {external && <ArrowUpRight className="ml-auto size-3.5" />}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </>
  );
}

interface CommandPaletteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigateSection: (id: string) => void;
  onOpenFileInIDE: (fileId: WorkspaceFileId) => void;
  onToggleTerminal: () => void;
  onRunTerminalCommand: (command: string) => void;
}

export default function CommandPaletteModal({
  open,
  onOpenChange,
  onNavigateSection,
  onOpenFileInIDE,
  onToggleTerminal,
  onRunTerminalCommand,
}: CommandPaletteModalProps) {
  const { isLight } = useTheme();
  const navigate = useNavigate();

  /** Closes the palette, then does the thing. */
  const run = (action: () => void) => () => {
    onOpenChange(false);
    action();
  };
  const goTo = (id: string) => run(() => onNavigateSection(id));
  const openFile = (fileId: WorkspaceFileId) =>
    run(() => {
      onOpenFileInIDE(fileId);
      onNavigateSection("projects");
    });
  const openInPlayground = (view: "source" | "lens") => {
    const openBrowser = openFile("browser");
    return () => {
      openPlayground(view);
      openBrowser();
    };
  };
  const openLink = (url: string) =>
    run(() => window.open(url, "_blank", "noopener"));

  const groups: PaletteGroup[] = [
    {
      heading: "Go to",
      rows: [
        {
          icon: <FolderGit2 />,
          label: "Projects",
          hint: "The IDE, with files and a terminal",
          onSelect: goTo("projects"),
        },
        {
          icon: <User />,
          label: "About",
          hint: "Profile and commit history",
          onSelect: goTo("about"),
        },
        {
          icon: <Cpu />,
          label: "Skills",
          hint: "Stack and tooling",
          onSelect: goTo("skills"),
        },
        {
          icon: <Mail />,
          label: "Contact",
          hint: "Email and socials",
          onSelect: goTo("contact"),
        },
        {
          icon: <BookOpen />,
          label: "How Stylenome works",
          hint: "Case study",
          onSelect: run(() => navigate(STYLENOME_ROUTE.path)),
        },
      ],
    },
    {
      heading: "Files",
      rows: [
        ...allProjects.map((project) => ({
          code: true,
          icon: getProjectFileIcon(project.filename),
          label: project.filename,
          hint: project.title,
          status:
            project.status === "live"
              ? "Live"
              : project.status === "working"
                ? "In progress"
                : "Soon",
          onSelect: openFile(`project:${project.id}`),
        })),
        {
          code: true,
          icon: <FileJson className="text-amber-400" />,
          label: "about.json",
          hint: "Profile",
          onSelect: openFile("about"),
        },
        {
          code: true,
          icon: <Cpu className="text-purple-400" />,
          label: "skills.ts",
          hint: "Stack",
          onSelect: openFile("skills"),
        },
        {
          code: true,
          icon: <Mail className="text-emerald-400" />,
          label: "contact.tsx",
          hint: "Email and links",
          onSelect: openFile("contact"),
        },
      ],
    },
    {
      heading: "IDE browser",
      rows: [
        {
          icon: <Globe />,
          label: "Open the browser",
          hint: "Visit a site without leaving the IDE",
          onSelect: openFile("browser"),
        },
        {
          icon: <FileCode2 />,
          label: "Edit index.html",
          hint: "Write a page and see it live",
          onSelect: openInPlayground("source"),
        },
        {
          icon: <ScanEye />,
          label: "Inspect with Token Lens",
          hint: "Read the design tokens of a page",
          onSelect: openInPlayground("lens"),
        },
      ],
    },
    {
      heading: "Terminal",
      rows: [
        {
          icon: <TerminalIcon />,
          label: "Toggle the terminal",
          shortcut: TERMINAL_KEYS,
          onSelect: run(() => {
            onToggleTerminal();
            onNavigateSection("projects");
          }),
        },
        ...TERMINAL_COMMANDS.map(({ command, hint }) => ({
          code: true,
          icon: <TerminalIcon />,
          label: `$ ${command}`,
          hint,
          onSelect: run(() => onRunTerminalCommand(command)),
        })),
      ],
    },
    {
      heading: "Theme",
      rows: [
        {
          icon: isLight ? <Moon /> : <Sun />,
          label: isLight ? "Switch to dark" : "Switch to light",
          hint: "Change the theme",
          onSelect: run(toggleThemeAnimated),
        },
        {
          icon: <Palette />,
          label: "Customize theme",
          hint: "Presets, colors and transitions",
          onSelect: run(() => setThemePanelOpen(true)),
        },
      ],
    },
    {
      heading: "Elsewhere",
      rows: [
        {
          icon: <Copy />,
          label: "Copy email",
          hint: personal.email,
          onSelect: run(() => void navigator.clipboard.writeText(personal.email)),
        },
        {
          external: true,
          icon: <FaGithub />,
          label: "GitHub",
          onSelect: openLink(personal.githubProfileUrl),
        },
        {
          external: true,
          icon: <FaLinkedin />,
          label: "LinkedIn",
          onSelect: openLink(personal.linkedinUrl),
        },
      ],
    },
  ];

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command Palette"
      description="Go to a section, open a file in the IDE, run a terminal command, or open a link."
    >
      <PaletteBody groups={groups} />
      <CommandFooter>
        <span className="flex items-center gap-1.5">
          <kbd className="keycap">↑</kbd>
          <kbd className="keycap">↓</kbd>
          Move
        </span>
        <span className="flex items-center gap-1.5">
          <kbd className="keycap">↵</kbd>
          Open
        </span>
      </CommandFooter>
    </CommandDialog>
  );
}
