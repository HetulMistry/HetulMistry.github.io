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
    <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
      {layerOrder.map((layer) => {
        const entries = project.architecture?.[layer];
        if (!entries || entries.length === 0) return null;

        const Icon = layerMeta[layer].icon;

        return (
          <div key={layer} className="border-t border-white/8 pt-3">
            <div className="mb-2.5 flex items-center gap-2 text-slate-200">
              <Icon size={15} className="text-slate-400" />
              <h4 className="font-mono text-xs font-semibold">
                {layerMeta[layer].label}
              </h4>
            </div>
            <ul className="space-y-1.5">
              {entries.map((entry) => (
                <li key={entry} className="font-mono text-xs text-slate-300">
                  {entry}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
