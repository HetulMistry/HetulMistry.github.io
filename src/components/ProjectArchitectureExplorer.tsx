import {
  Code2,
  Database,
  HardDrive,
  Server,
  Shield,
  Workflow,
} from "lucide-react";
import { portfolioData, type ArchitectureLayer } from "@/data/portfolioData";

const layerOrder: ArchitectureLayer[] = [
  "frontend",
  "backend",
  "database",
  "authentication",
  "storage",
  "infrastructure",
];

const layerMeta: Record<
  ArchitectureLayer,
  { label: string; icon: typeof Code2 }
> = {
  frontend: { label: "Frontend", icon: Code2 },
  backend: { label: "Backend", icon: Server },
  database: { label: "Database", icon: Database },
  authentication: { label: "Authentication", icon: Shield },
  storage: { label: "Storage", icon: HardDrive },
  infrastructure: { label: "Infrastructure", icon: Workflow },
};

const projectMap = new Map(
  portfolioData.projectsSection.categories.flatMap((category) =>
    category.projects.map((project) => [project.id, project]),
  ),
);

export function ProjectArchitectureExplorer({
  projectId,
}: {
  projectId: string;
}) {
  const project = projectMap.get(projectId);

  if (!project?.architecture) return null;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {layerOrder.map((layer) => {
        const entries = project.architecture?.[layer];
        if (!entries || entries.length === 0) return null;

        const Icon = layerMeta[layer].icon;

        return (
          <div key={layer} className="surface-card rounded-lg p-4">
            <div className="mb-2.5 flex items-center gap-2 text-slate-200">
              <Icon size={15} className="text-sky-300" />
              <h4 className="font-mono text-xs font-semibold uppercase tracking-wider">
                {layerMeta[layer].label}
              </h4>
            </div>
            <div className="space-y-1.5">
              {entries.map((entry) => (
                <div
                  key={entry}
                  className="flex items-center gap-2 rounded-md border border-white/5 bg-white/2 px-2.5 py-1.5"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                  <span className="font-mono text-xs text-slate-300">
                    {entry}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
