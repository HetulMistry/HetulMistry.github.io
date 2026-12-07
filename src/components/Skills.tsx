import { memo, type ReactNode } from "react";
import { m } from "framer-motion";
import { Braces, Database, GitBranch, LayoutTemplate } from "lucide-react";
import { MotionProvider } from "@/lib/motion";
import { SectionEmblem } from "@/components/3d/css/SectionEmblem";
import { Section3DAnchor } from "@/components/ui/section-3d-anchor";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { portfolioData, type SkillCategory } from "@/data/portfolioData";

const iconMap: Record<SkillCategory["iconName"], ReactNode> = {
  LayoutTemplate: <LayoutTemplate size={18} />,
  Database: <Database size={18} />,
  Braces: <Braces size={18} />,
  GitBranch: <GitBranch size={18} />,
};

const spotlightMap: Record<string, string> = {
  "#38bdf8": "rgba(56, 189, 248, 0.14)",
  "#34d399": "rgba(52, 211, 153, 0.14)",
  "#a78bfa": "rgba(167, 139, 250, 0.14)",
  "#f59e0b": "rgba(245, 158, 11, 0.14)",
};

function resolveSpotlightColor(hex: string): string {
  const lower = hex.toLowerCase();
  if (spotlightMap[lower]) return spotlightMap[lower];
  const match = lower.match(/^#([0-9a-f]{6})$/);
  if (!match) return "rgba(56, 189, 248, 0.14)";
  const r = parseInt(match[1].slice(0, 2), 16);
  const g = parseInt(match[1].slice(2, 4), 16);
  const b = parseInt(match[1].slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, 0.14)`;
}

const Skills = memo(function Skills({
  embedded = false,
  asSection = true,
}: {
  embedded?: boolean;
  asSection?: boolean;
}) {
  const inner = (
    <div className={embedded ? "p-6" : "mx-auto max-w-7xl px-6"}>
      <div
        className={
          embedded
            ? "mb-6"
            : "mb-12 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between"
        }
      >
        <m.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className={embedded ? "" : "section-heading mb-0!"}
        >
          <span className="section-kicker">
            // {portfolioData.skillsSection.title}
          </span>
          <h2 className={embedded ? "font-display text-2xl font-semibold text-white sm:text-3xl" : undefined}>
            {portfolioData.skillsSection.subtitle}
          </h2>
          <p className={embedded ? "mt-2 max-w-2xl text-sm leading-6 text-slate-400" : undefined}>
            {portfolioData.skillsSection.description}
          </p>
        </m.div>

        {!embedded && (
          <>
            <SectionEmblem
              section="skills"
              label="// 4-LAYER STACK"
              caption="Frontend, backend, data and tooling layers."
            />
            <Section3DAnchor
              section="skills"
              domId="skills-3d-anchor"
              label="// 4-LAYER STACK"
              className="h-44 w-64 shrink-0"
            />
          </>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {portfolioData.skillsSection.categories.map((category, index) => {
          const icon = iconMap[category.iconName];
          return (
            <m.div
              key={category.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.04 }}
            >
              <SpotlightCard
                spotlightColor={resolveSpotlightColor(category.accentColor)}
                className="h-full rounded-lg p-5 hover:-translate-y-0.5 sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 sm:items-start">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/12 bg-white/5 shadow-inner"
                      style={{ color: category.accentColor }}
                    >
                      {icon}
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-semibold text-white">
                        {category.title}
                      </h3>
                      <p className="mt-1.5 hidden text-sm leading-6 text-slate-400 sm:block">
                        {category.description}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-slate-600">
                    0{index + 1}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-400 sm:hidden">
                  {category.description}
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {category.skills.map((skill) => (
                    <span key={skill} className="skill-chip">
                      {skill}
                    </span>
                  ))}
                </div>
              </SpotlightCard>
            </m.div>
          );
        })}
      </div>
    </div>
  );

  if (embedded || !asSection) return <MotionProvider>{inner}</MotionProvider>;

  return (
    <MotionProvider>
      <section id="skills" className="section-shell relative">
        {inner}
      </section>
    </MotionProvider>
  );
});

export default Skills;
