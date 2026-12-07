import { memo, useEffect, useRef, useState } from "react";
import { m } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { MotionProvider } from "@/lib/motion";
import { useTotalCommits } from "@/hooks/useTotalCommits";
import { portfolioData } from "@/data/portfolioData";
import { GitHubContributions } from "@/components/ui/github-contributions";
import { SectionEmblem } from "@/components/3d/css/SectionEmblem";
import { Section3DAnchor } from "@/components/ui/section-3d-anchor";
import { SpotlightCard } from "@/components/ui/spotlight-card";

type AboutSection =
  | "expertise"
  | "interests"
  | "learning"
  | "education"
  | "workStyle";

function AnimatedNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (value <= 0) {
      el.textContent = "0";
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let rafId = 0;

    const runAnimation = () => {
      if (reducedMotion || hasAnimated.current) {
        el.textContent = value.toLocaleString();
        return;
      }
      hasAnimated.current = true;

      const duration = 700;
      const start = performance.now();

      const tick = (now: number) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(eased * value).toLocaleString();
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          el.textContent = value.toLocaleString();
        }
      };

      rafId = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          runAnimation();
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value]);

  return <span ref={ref}>{(value <= 0 ? 0 : value).toLocaleString()}</span>;
}

const About = memo(function About({
  embedded = false,
  asSection = true,
}: {
  embedded?: boolean;
  asSection?: boolean;
}) {
  const { totalCommits, isLoading } = useTotalCommits();
  const [expanded, setExpanded] = useState<AboutSection>("expertise");
  const [copiedJson, setCopiedJson] = useState(false);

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
          <span className="section-kicker">// {portfolioData.about.kicker}</span>
          <h2 className={embedded ? "font-display text-2xl font-semibold text-white sm:text-3xl" : undefined}>
            {portfolioData.about.heading}
          </h2>
          <p className={embedded ? "mt-2 max-w-2xl text-sm leading-6 text-slate-400" : undefined}>
            {portfolioData.about.description}
          </p>
        </m.div>

        {!embedded && (
          <>
            <SectionEmblem
              section="about"
              label="// COMMIT TELEMETRY"
              caption="A week of commit cadence orbiting the core."
            />
            <Section3DAnchor
              section="about"
              domId="about-3d-anchor"
              label="// COMMIT TELEMETRY"
              className="h-44 w-64 shrink-0"
            />
          </>
        )}
      </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:items-start">
          <m.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.4 }}
            className="space-y-4"
          >
            <SpotlightCard className="rounded-lg p-6">
              <div className="mb-4 flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-2xl font-semibold text-white">
                    {portfolioData.personal.name}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-sky-400">
                    {portfolioData.personal.title}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {portfolioData.personal.availabilityStatus}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-slate-400">
                {portfolioData.personal.focus}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/8 pt-4">
                <div>
                  <div className="font-mono text-[11px] text-slate-500">
                    Public repos
                  </div>
                  <div className="mt-0.5 font-mono text-base font-semibold text-white">
                    <AnimatedNumber
                      value={portfolioData.personal.experience.repositories}
                    />
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] text-slate-500">
                    Live deployments
                  </div>
                  <div className="mt-0.5 font-mono text-base font-semibold text-white">
                    <AnimatedNumber
                      value={portfolioData.personal.experience.liveApps}
                    />
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] text-slate-500">
                    Tracked commits
                  </div>
                  <div className="mt-0.5 font-mono text-base font-semibold text-white">
                    {isLoading ? (
                      <span className="text-slate-500">...</span>
                    ) : (
                      <AnimatedNumber value={totalCommits} />
                    )}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] text-slate-500">
                    Education
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-medium text-slate-200">
                    {portfolioData.about.education.shortLabel}
                  </div>
                </div>
              </div>
            </SpotlightCard>

            <SpotlightCard
              spotlightColor="rgba(52, 211, 153, 0.1)"
              className="rounded-lg p-5 font-mono text-xs"
            >
              <div className="mb-3 flex items-center justify-between border-b border-white/8 pb-2.5 text-slate-500">
                <span>environment.config.ts</span>
                <span className="text-emerald-400/80">readonly</span>
              </div>
              <div className="space-y-2 text-slate-300">
                <div className="flex justify-between gap-4">
                  <span className="shrink-0 text-slate-500">primaryStack</span>
                  <span className="text-right text-sky-300">
                    {portfolioData.personal.primaryStackLabel}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="shrink-0 text-slate-500">location</span>
                  <span className="text-right">
                    {portfolioData.personal.shortLocation}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="shrink-0 text-slate-500">github</span>
                  <a
                    href={portfolioData.personal.githubProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-right text-emerald-300 hover:underline"
                  >
                    @{portfolioData.personal.githubUsername}
                  </a>
                </div>
              </div>
            </SpotlightCard>
          </m.div>

          <m.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="surface-card overflow-hidden rounded-lg"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/8 bg-white/2 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex gap-1.5" aria-hidden>
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
                </div>
                <span className="truncate font-mono text-xs text-slate-400">
                  developer.profile.json
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyProfile}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-white/10 bg-white/4 px-2 py-1 font-mono text-[11px] text-slate-400 transition hover:border-white/20 hover:text-white"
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
            </div>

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
                    {portfolioData.about.currentInterests.map(
                      (interest, idx) => (
                        <div
                          key={interest}
                          className="flex gap-4 text-slate-300"
                        >
                          <span className="w-4 select-none text-right text-slate-600">
                            {idx + 1}
                          </span>
                          <span>
                            <span className="text-purple-400">"</span>
                            {interest}
                            <span className="text-purple-400">"</span>
                            <span className="text-slate-600">,</span>
                          </span>
                        </div>
                      ),
                    )}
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
                          <span className="text-emerald-400">"</span>
                          {item}
                          <span className="text-emerald-400">"</span>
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
          </m.div>
        </div>

        <m.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.4, delay: 0.12 }}
          className="mt-10 border-t border-white/8 pt-10"
        >
          <SpotlightCard
            spotlightColor="rgba(52, 211, 153, 0.1)"
            className="rounded-lg p-6 md:p-7"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-white">
                GitHub Activity
              </h3>
              <span className="font-mono text-xs text-slate-500">
                @{portfolioData.personal.githubUsername} · last 12 months
              </span>
            </div>
            <GitHubContributions
              username={portfolioData.personal.githubUsername}
              githubProfileUrl={portfolioData.personal.githubProfileUrl}
            />
          </SpotlightCard>
        </m.div>
    </div>
  );

  if (embedded || !asSection) return <MotionProvider>{inner}</MotionProvider>;

  return (
    <MotionProvider>
      <section id="about" className="section-shell">
        {inner}
      </section>
    </MotionProvider>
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
