import {
  ArrowUpRight,
  Copy,
  Cpu,
  FileCode2,
  FileText,
  FileJson,
  FolderGit2,
  Mail,
  Moon,
  Palette,
  Sun,
  Terminal as TerminalIcon,
  User,
} from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import type { WorkspaceFileId } from "@/components/IdeTerminal";
import { portfolioData } from "@/data/portfolioData";
import { setThemePanelOpen, toggleThemeAnimated, useTheme } from "@/lib/theme";
import {
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";

const allProjects = portfolioData.projectsSection.categories.flatMap(
  (category) => category.projects,
);

function getProjectFileIcon(filename: string) {
  if (filename.endsWith(".tsx")) {
    return <FileCode2 className="text-sky-400!" />;
  }
  if (filename.endsWith(".ts")) {
    return <FileCode2 className="text-indigo-400!" />;
  }
  if (filename.endsWith(".js")) {
    return <FileCode2 className="text-amber-400!" />;
  }
  return <FileText className="text-emerald-400!" />;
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
  const run = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command Palette"
      description="Navigate sections, open files in the IDE showcase, run terminal commands, or open links."
    >
      <CommandInput placeholder="Search sections, IDE files, or terminal commands..." />
      <CommandList>
        <CommandEmpty>No matching commands or files.</CommandEmpty>

        <CommandGroup heading="Navigate Sections">
          <CommandItem onSelect={() => run(() => onNavigateSection("about"))}>
            <User />
            <span>About</span>
            <span className="truncate text-xs text-slate-500">
              Developer profile &amp; commit graph
            </span>
            <CommandShortcut>#about</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigateSection("skills"))}>
            <Cpu />
            <span>Skills</span>
            <span className="truncate text-xs text-slate-500">
              Stack &amp; tooling
            </span>
            <CommandShortcut>#skills</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigateSection("projects"))}>
            <FolderGit2 />
            <span>IDE Showcase</span>
            <span className="truncate text-xs text-slate-500">
              Workspace explorer &amp; terminal
            </span>
            <CommandShortcut>#projects</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(() => onNavigateSection("contact"))}>
            <Mail />
            <span>Contact</span>
            <span className="truncate text-xs text-slate-500">
              Socials &amp; email
            </span>
            <CommandShortcut>#contact</CommandShortcut>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Open in IDE Showcase">
          <CommandItem
            onSelect={() =>
              run(() => {
                onOpenFileInIDE("about");
                onNavigateSection("projects");
              })
            }
          >
            <FileJson className="text-amber-400!" />
            <span className="font-mono text-xs text-amber-300">
              about.json
            </span>
            <span className="truncate text-slate-400">
              Open profile in IDE
            </span>
          </CommandItem>
          <CommandItem
            onSelect={() =>
              run(() => {
                onOpenFileInIDE("skills");
                onNavigateSection("projects");
              })
            }
          >
            <Cpu className="text-purple-400!" />
            <span className="font-mono text-xs text-purple-300">
              skills.ts
            </span>
            <span className="truncate text-slate-400">
              Open stack in IDE
            </span>
          </CommandItem>
          {allProjects.map((project) => (
            <CommandItem
              key={project.id}
              onSelect={() =>
                run(() => {
                  onOpenFileInIDE(`project:${project.id}`);
                  onNavigateSection("projects");
                })
              }
            >
              {getProjectFileIcon(project.filename)}
              <span className="font-mono text-xs text-sky-400">
                {project.filename}
              </span>
              <span className="truncate text-slate-300">
                {project.title}
              </span>
              <CommandShortcut>
                {project.status === "live"
                  ? "live"
                  : project.status === "working"
                    ? "active"
                    : "soon"}
              </CommandShortcut>
            </CommandItem>
          ))}
          <CommandItem
            onSelect={() =>
              run(() => {
                onOpenFileInIDE("contact");
                onNavigateSection("projects");
              })
            }
          >
            <Mail className="text-emerald-400!" />
            <span className="font-mono text-xs text-emerald-300">
              contact.tsx
            </span>
            <span className="truncate text-slate-400">
              Open contact in IDE
            </span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Terminal Commands">
          <CommandItem
            onSelect={() =>
              run(() => {
                onToggleTerminal();
                onNavigateSection("projects");
              })
            }
          >
            <TerminalIcon />
            <span>Toggle IDE Terminal</span>
            <CommandShortcut>^`</CommandShortcut>
          </CommandItem>
          <CommandItem
            onSelect={() => run(() => onRunTerminalCommand("whoami"))}
          >
            <TerminalIcon className="text-emerald-400!" />
            <span className="font-mono text-xs">$ whoami</span>
            <span className="truncate text-xs text-slate-500">
              Print developer summary
            </span>
          </CommandItem>
          <CommandItem
            onSelect={() => run(() => onRunTerminalCommand("skills"))}
          >
            <TerminalIcon className="text-purple-400!" />
            <span className="font-mono text-xs">$ skills</span>
            <span className="truncate text-xs text-slate-500">
              List tech stack in terminal
            </span>
          </CommandItem>
          <CommandItem
            onSelect={() => run(() => onRunTerminalCommand("git log"))}
          >
            <TerminalIcon className="text-sky-400!" />
            <span className="font-mono text-xs">$ git log</span>
            <span className="truncate text-xs text-slate-500">
              Show recent repo commits
            </span>
          </CommandItem>
          <CommandItem
            onSelect={() => run(() => onRunTerminalCommand("help"))}
          >
            <TerminalIcon className="text-slate-400!" />
            <span className="font-mono text-xs">$ help</span>
            <span className="truncate text-xs text-slate-500">
              List all shell commands
            </span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Appearance">
          <CommandItem onSelect={() => run(() => toggleThemeAnimated())}>
            {isLight ? (
              <Moon className="text-sky-600!" />
            ) : (
              <Sun className="text-amber-300!" />
            )}
            <span>
              {isLight ? "Switch to Dark Theme" : "Switch to Light Theme"}
            </span>
            <CommandShortcut>{isLight ? "dark" : "light"}</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(() => setThemePanelOpen(true))}>
            <Palette className="text-sky-400!" />
            <span>Customize Theme…</span>
            <CommandShortcut>theme.json</CommandShortcut>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Links">
          <CommandItem
            onSelect={() =>
              run(() =>
                window.open(
                  portfolioData.personal.githubProfileUrl,
                  "_blank",
                ),
              )
            }
          >
            <FaGithub />
            <span>Open GitHub</span>
            <ArrowUpRight className="ml-auto size-3.5 text-slate-500" />
          </CommandItem>
          <CommandItem
            onSelect={() =>
              run(() =>
                window.open(
                  portfolioData.personal.linkedinUrl,
                  "_blank",
                ),
              )
            }
          >
            <FaLinkedin />
            <span>Open LinkedIn</span>
            <ArrowUpRight className="ml-auto size-3.5 text-slate-500" />
          </CommandItem>
          <CommandItem
            onSelect={() =>
              run(() =>
                navigator.clipboard.writeText(portfolioData.personal.email),
              )
            }
          >
            <Copy />
            <span>Copy email</span>
            <span className="truncate font-mono text-xs text-slate-500">
              {portfolioData.personal.email}
            </span>
            <CommandShortcut>copy</CommandShortcut>
          </CommandItem>
        </CommandGroup>
      </CommandList>
      <CommandFooter>
        <div className="flex items-center gap-3">
          <span>↑↓ navigate</span>
          <span>↵ select</span>
          <span>esc close</span>
        </div>
        <span className="text-sky-400/80">
          ~/{portfolioData.personal.githubUsername}
        </span>
      </CommandFooter>
    </CommandDialog>
  );
}
