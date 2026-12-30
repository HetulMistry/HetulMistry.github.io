import { memo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Braces, Database, GitBranch, LayoutTemplate } from "lucide-react";
import { SectionEmblem } from "@/components/3d/css/SectionEmblem";
import { Section3DAnchor } from "@/components/ui/section-3d-anchor";
import { findEgg } from "@/lib/eggs";
import { portfolioData, type SkillCategory } from "@/data/portfolioData";

const iconMap: Record<SkillCategory["iconName"], ReactNode> = {
  LayoutTemplate: <LayoutTemplate size={18} strokeWidth={1.5} />,
  Database: <Database size={18} strokeWidth={1.5} />,
  Braces: <Braces size={18} strokeWidth={1.5} />,
  GitBranch: <GitBranch size={18} strokeWidth={1.5} />,
};

const projects = portfolioData.projectsSection.categories.flatMap(
  (category) => category.projects,
);

const Skills = memo(function Skills({
  embedded = false,
  asSection = true,
  heading: Heading = "h2",
}: {
  embedded?: boolean;
  asSection?: boolean;
  /** "h1" when the section is a page of its own. */
  heading?: "h1" | "h2";
}) {
  const [selected, setSelected] = useState<{
    skill: string;
    layer: string;
  } | null>(null);
  const layers = useRef(new Set<string>());
  const pick = (skill: string, layer: string) => {
    setSelected({ skill, layer });
    layers.current.add(layer);
    if (layers.current.size === portfolioData.skillsSection.categories.length)
      findEgg("fullstack");
  };
  const usedIn = selected
    ? projects.filter((project) =>
        [
          ...project.stack,
          ...Object.values(project.architecture ?? {}).flat(),
        ].includes(selected.skill),
      )
    : [];

  const inner = (
    <div className={embedded ? "p-6" : "mx-auto max-w-7xl px-6"}>
      <div
        className={
          embedded
            ? "mb-6"
            : "mb-12 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between"
        }
      >
        <div className={embedded ? "" : "section-heading mb-0!"}>
          <span className="section-kicker">
            // {portfolioData.skillsSection.title}
          </span>
          <Heading
            className={
              embedded
                ? "font-display text-2xl font-semibold text-white sm:text-3xl"
                : undefined
            }
          >
            {portfolioData.skillsSection.subtitle}
          </Heading>
          <p
            className={
              embedded
                ? "mt-2 max-w-2xl text-sm leading-6 text-slate-400"
                : undefined
            }
          >
            {portfolioData.skillsSection.description}
          </p>
        </div>

        {!embedded && (
          <>
            <SectionEmblem section="skills" label="Stack layers" />
            <Section3DAnchor
              section="skills"
              domId="skills-3d-anchor"
              label="Stack layers"
              className="h-44 w-64 shrink-0"
            />
          </>
        )}
      </div>

      <p className="mb-6 font-mono text-sm text-slate-400">
        <span className="text-sky-400">$</span> pick a tool to see where I use it
      </p>
      <div className={embedded ? "space-y-4" : "space-y-6"}>
        {portfolioData.skillsSection.categories.map((category, index) => (
          <article
            key={category.title}
            className={embedded ? "surface-card rounded-xl" : "stack-sheet"}
            style={
              {
                "--i": index,
                "--layer": category.accentColor,
                ...(embedded && { "--layer-ink": category.accentColor }),
              } as CSSProperties
            }
          >
            {/* The header is the edge that stays visible once the next sheet lands. */}
            <header className="flex h-14 items-center justify-between gap-4 border-b border-white/8 px-5 sm:px-8">
              <h3 className="flex min-w-0 items-center gap-3 font-display text-lg font-medium text-white sm:text-xl">
                <span style={{ color: "var(--layer-ink)" }} aria-hidden>
                  {iconMap[category.iconName]}
                </span>
                <span className="truncate">{category.title}</span>
              </h3>
              <span className="shrink-0 font-mono text-xs text-slate-400">
                {category.skills.length} tools
              </span>
            </header>

            <div className={embedded ? "p-5" : "px-5 py-8 sm:px-8 sm:py-12"}>
              <ul
                className={`flex flex-wrap ${embedded ? "gap-x-5 gap-y-2" : "gap-x-7 gap-y-3 sm:gap-x-10 sm:gap-y-5"}`}
              >
                {category.skills.map((skill) => (
                  <li key={skill}>
                    <button
                      type="button"
                      aria-pressed={
                        selected?.skill === skill &&
                        selected.layer === category.title
                      }
                      onClick={() => pick(skill, category.title)}
                      className={`skill-word min-h-11 ${embedded ? "text-xl!" : ""}`}
                    >
                      {skill}
                    </button>
                  </li>
                ))}
              </ul>

              <div className="mt-8 min-h-12 max-w-2xl text-base leading-7 text-slate-400">
                <p aria-live="polite" className="font-mono text-sm">
                  {selected?.layer === category.title && (
                    <>
                      <span className="text-sky-400">$</span> grep -r "
                      {selected.skill}" ~/projects{" "}
                      <span className="text-slate-200">
                        {usedIn.length > 0
                          ? `→ used in ${usedIn.map((project) => project.title).join(", ")}`
                          : `→ no match, part of ${selected.layer}`}
                      </span>
                    </>
                  )}
                </p>
                {selected?.layer !== category.title && (
                  <p>{category.description}</p>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );

  if (embedded || !asSection) return inner;

  return (
    <section id="skills" className="section-shell relative">
      {inner}
    </section>
  );
});

export default Skills;
