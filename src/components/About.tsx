import { memo, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { useTotalCommits } from "@/hooks/useTotalCommits";
import { portfolioData } from "@/data/portfolioData";
import { DeskWindow } from "@/components/ui/desk-window";
import { GitHubContributions } from "@/components/ui/github-contributions";
import { SectionEmblem } from "@/components/3d/css/SectionEmblem";
import { Section3DAnchor } from "@/components/ui/section-3d-anchor";

type AboutSection =
  "expertise" | "interests" | "learning" | "education" | "workStyle";

const About = memo(function About({
  embedded = false,
  asSection = true,
  heading: Heading = "h2",
}: {
  embedded?: boolean;
  asSection?: boolean;
  /** "h1" when the section is a page of its own. */
  heading?: "h1" | "h2";
}) {
  const { totalCommits, isLoading, isFallback, error } = useTotalCommits();
  const [expanded, setExpanded] = useState<AboutSection>("expertise");
  const [copiedJson, setCopiedJson] = useState(false);
  const [front, setFront] = useState<"facts" | "profile">("facts");

  const toggleSection = (section: AboutSection) => {
    setExpanded((prev) => (prev === section ? "expertise" : section));
  };

  const handleCopyProfile = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(portfolioData.about, null, 2),
      );
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // ignore clipboard permissions error
    }
  };

  const { personal, about } = portfolioData;
  const facts: [string, ReactNode][] = [
    ["role", about.work.role],
    ["company", `${about.work.company}, since ${about.work.start}`],
    ["university", about.education.institution],
    ["degree", about.education.shortLabel],
    ["location", personal.shortLocation],
    ["stack", personal.primaryStackLabel],
    ["status", personal.availabilityStatus],
    ["public repos", personal.experience.repositories],
    ["live apps", personal.experience.liveApps],
    [
      isFallback && !error ? "contributions, 12 months" : "project commits",
      isLoading ? "..." : error ? "unavailable" : totalCommits.toLocaleString(),
    ],
    [
      "github",
      <a
        href={personal.githubProfileUrl}
        target="_blank"
        rel="noreferrer"
        className="text-sky-300 underline decoration-slate-500/60 underline-offset-4"
      >
        @{personal.githubUsername}
      </a>,
    ],
  ];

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
            // {portfolioData.about.kicker}
          </span>
          <Heading
            className={
              embedded
                ? "font-display text-2xl font-semibold text-white sm:text-3xl"
                : undefined
            }
          >
            {portfolioData.about.heading}
          </Heading>
          <p
            className={
              embedded
                ? "mt-2 max-w-2xl text-sm leading-6 text-slate-400"
                : undefined
            }
          >
            {portfolioData.about.description}
          </p>
        </div>

        {!embedded && (
          <>
            <SectionEmblem section="about" label="Orbit" />
            <Section3DAnchor
              section="about"
              domId="about-3d-anchor"
              label="Orbit"
              className="h-44 w-64 shrink-0"
            />
          </>
        )}
      </div>

      <div
        className={
          embedded
            ? "grid gap-6 lg:grid-cols-2 lg:items-start"
            : "grid gap-16 lg:grid-cols-[1fr_1.2fr] lg:gap-20"
        }
      >
        {!embedded && (
          <ul className="divide-y divide-white/10 self-start lg:sticky lg:top-32">
            {portfolioData.hero.focusAreas.map((item) => (
              <li key={item.title} className="py-7 first:pt-0 last:pb-0">
                <h3 className="font-display text-2xl font-medium tracking-tight text-white sm:text-3xl">
                  {item.title}
                </h3>
                <p className="mt-2 max-w-md text-base leading-7 text-slate-400">
                  {item.desc}
                </p>
              </li>
            ))}
          </ul>
        )}

        <div className={embedded ? "contents" : "grid min-w-0 gap-6 lg:block"}>
          <DeskWindow
            title="developer.profile.json"
            draggable={!embedded}
            front={!embedded && front === "profile"}
            onFront={() => setFront("profile")}
            className={embedded ? "" : "order-2 lg:w-[82%]"}
            actions={
              <button
                type="button"
                onClick={handleCopyProfile}
                className="key h-11 shrink-0 gap-1.5 lg:h-8 whitespace-nowrap px-2.5 font-mono text-[11px]"
              >
                {copiedJson ? (
                  <>
                    <Check size={12} className="text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={12} />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            }
          >
          <div className="divide-y divide-white/6">
            <ExpandableSection
              title="expertise"
              kind="array"
              expanded={expanded === "expertise"}
              onToggle={() => toggleSection("expertise")}
              content={
                <div className="space-y-1.5 font-mono text-xs">
                  {portfolioData.about.expertise.map((tech, idx) => (
                    <div key={tech} className="flex gap-4 text-slate-300">
                      <span className="w-4 select-none text-right text-slate-600">
                        {idx + 1}
                      </span>
                      <span>
                        <span className="text-sky-400">"</span>
                        {tech}
                        <span className="text-sky-400">"</span>
                        <span className="text-slate-600">,</span>
                      </span>
                    </div>
                  ))}
                </div>
              }
            />
            <ExpandableSection
              title="currentInterests"
              kind="array"
              expanded={expanded === "interests"}
              onToggle={() => toggleSection("interests")}
              content={
                <div className="space-y-1.5 font-mono text-xs">
                  {portfolioData.about.currentInterests.map((interest, idx) => (
                    <div key={interest} className="flex gap-4 text-slate-300">
                      <span className="w-4 select-none text-right text-slate-600">
                        {idx + 1}
                      </span>
                      <span>
                        <span className="text-sky-400">"</span>
                        {interest}
                        <span className="text-sky-400">"</span>
                        <span className="text-slate-600">,</span>
                      </span>
                    </div>
                  ))}
                </div>
              }
            />
            <ExpandableSection
              title="learning"
              kind="array"
              expanded={expanded === "learning"}
              onToggle={() => toggleSection("learning")}
              content={
                <div className="space-y-1.5 font-mono text-xs">
                  {portfolioData.about.learning.map((item, idx) => (
                    <div key={item} className="flex gap-4 text-slate-300">
                      <span className="w-4 select-none text-right text-slate-600">
                        {idx + 1}
                      </span>
                      <span>
                        <span className="text-sky-400">"</span>
                        {item}
                        <span className="text-sky-400">"</span>
                        <span className="text-slate-600">,</span>
                      </span>
                    </div>
                  ))}
                </div>
              }
            />
            <ExpandableSection
              title="education"
              kind="object"
              expanded={expanded === "education"}
              onToggle={() => toggleSection("education")}
              content={
                <div className="space-y-1.5 font-mono text-xs">
                  <div>
                    <span className="text-slate-500">degree: </span>
                    <span className="text-slate-300">
                      "{portfolioData.about.education.degree}"
                    </span>
                    <span className="text-slate-600">,</span>
                  </div>
                  <div>
                    <span className="text-slate-500">institution: </span>
                    <span className="text-slate-300">
                      "{portfolioData.about.education.institution}"
                    </span>
                    <span className="text-slate-600">,</span>
                  </div>
                  <div>
                    <span className="text-slate-500">period: </span>
                    <span className="text-slate-300">
                      "{portfolioData.about.education.start} to present"
                    </span>
                    <span className="text-slate-600">,</span>
                  </div>
                  <div>
                    <span className="text-slate-500">grade: </span>
                    <span className="text-slate-300">
                      "{portfolioData.about.education.grade}"
                    </span>
                    <span className="text-slate-600">,</span>
                  </div>
                  <div>
                    <span className="text-slate-500">focus: </span>
                    <span className="text-slate-300">
                      "{portfolioData.about.education.focus}"
                    </span>
                  </div>
                </div>
              }
            />
            <ExpandableSection
              title="workStyle"
              kind="object"
              expanded={expanded === "workStyle"}
              onToggle={() => toggleSection("workStyle")}
              content={
                <div className="space-y-1.5 font-mono text-xs">
                  <div>
                    <span className="text-slate-500">approach: </span>
                    <span className="text-slate-300">
                      "{portfolioData.about.workStyle.approach}"
                    </span>
                    <span className="text-slate-600">,</span>
                  </div>
                  <div>
                    <span className="text-slate-500">philosophy: </span>
                    <span className="text-slate-300">
                      "{portfolioData.about.workStyle.philosophy}"
                    </span>
                    <span className="text-slate-600">,</span>
                  </div>
                  <div>
                    <span className="text-slate-500">values: </span>
                    <span className="text-slate-300">
                      [
                      {portfolioData.about.workStyle.values
                        .map((v) => `"${v}"`)
                        .join(", ")}
                      ]
                    </span>
                  </div>
                </div>
              }
            />
          </div>
          </DeskWindow>

          <DeskWindow
            title={
              <>
                <span className="text-sky-400">$</span> neofetch
              </>
            }
            draggable={!embedded}
            front={!embedded && front === "facts"}
            onFront={() => setFront("facts")}
            className={embedded ? "" : "order-1 lg:-mt-5 lg:ml-auto lg:w-[78%]"}
          >
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-5">
              <pre
                aria-hidden="true"
                className="well shrink-0 px-3 py-2.5 font-mono text-[11px] leading-none text-sky-400"
              >
                {"█ █ █▄ ▄█\n█▀█ █ ▀ █\n▀ ▀ ▀   ▀"}
              </pre>
              <div className="min-w-0">
                <h3 className="font-display text-2xl font-semibold text-white">
                  {portfolioData.personal.name}
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-400">
                  {portfolioData.personal.focus}
                </p>
              </div>
            </div>

            <dl className="mt-5 divide-y divide-white/8 font-mono text-[13px]">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-sky-400">{label}</dt>
                  <dd className="text-right tabular-nums text-slate-200">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          </DeskWindow>
        </div>
      </div>

      {embedded ? (
        <div className="surface-card mt-8 rounded-lg p-5">
          <h3 className="mb-5 font-display text-lg font-semibold text-white">
            GitHub activity
          </h3>
          <GitHubContributions
            username={personal.githubUsername}
            githubProfileUrl={personal.githubProfileUrl}
          />
        </div>
      ) : (
        <div className="mt-28">
          <h3 className="font-display text-3xl font-medium tracking-tight text-white sm:text-4xl">
            GitHub activity
          </h3>
          <GitHubContributions
            variant="skyline"
            username={personal.githubUsername}
            githubProfileUrl={personal.githubProfileUrl}
          />
        </div>
      )}
    </div>
  );

  if (embedded || !asSection) return inner;

  return (
    <section id="about" className="section-shell">
      {inner}
    </section>
  );
});

export default About;

interface ExpandableSectionProps {
  title: string;
  kind: "array" | "object";
  expanded: boolean;
  onToggle: () => void;
  content: React.ReactNode;
}

function ExpandableSection({
  title,
  kind,
  expanded,
  onToggle,
  content,
}: ExpandableSectionProps) {
  const contentId = `about-${title}-content`;
  const openToken = kind === "array" ? "[" : "{";
  const closeToken = kind === "array" ? "]" : "}";

  return (
    <div className={expanded ? "bg-sky-400/3" : ""}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={contentId}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/3"
      >
        <span className="font-mono text-sm text-slate-200">
          <span className="mr-2 text-sky-400">{expanded ? "▾" : "▸"}</span>
          {title}
          <span className="text-slate-600">: </span>
          <span className="text-slate-500">
            {expanded ? openToken : `${openToken} ... ${closeToken}`}
          </span>
        </span>
      </button>

      <div
        id={contentId}
        aria-hidden={!expanded}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className="border-t border-white/6 bg-dark-950/35 px-5 py-3">
            <div className="border-l border-sky-400/20 pl-4">{content}</div>
            <div className="mt-2 font-mono text-xs text-slate-500">
              {closeToken}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
