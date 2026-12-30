import { ArrowUpRight } from "lucide-react";
import { portfolioData } from "@/data/portfolioData";
import { stylenomeCase as copy } from "@/data/stylenomeCase";

const project = portfolioData.projectsSection.categories
  .flatMap((category) => category.projects)
  .find((item) => item.id === "stylenome");

const h2 =
  "font-display text-3xl font-medium tracking-tight text-white sm:text-4xl";

export function StylenomeCase() {
  return (
    <div className="mx-auto max-w-7xl px-6">
      <div className="section-heading">
        <span className="section-kicker">// ~/projects/stylenome</span>
        <h1>{copy.heading}</h1>
        <p>{copy.lead}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {project?.demo && (
            <a
              href={project.demo}
              target="_blank"
              rel="noreferrer"
              className="key key-primary h-12 gap-2 px-6 text-base font-semibold"
            >
              Open stylenome.site
              <ArrowUpRight size={16} aria-hidden />
            </a>
          )}
          {project?.repo && (
            <a
              href={project.repo}
              target="_blank"
              rel="noreferrer"
              className="key h-12 px-6 text-base font-semibold"
            >
              View source
            </a>
          )}
        </div>
      </div>

      {project?.previewImage && (
        <figure className="desk-window overflow-hidden" data-front="true">
          <img
            src={project.previewImage}
            alt="Stylenome's home page: the headline Extract a website's design DNA beside a ribbon of colors"
            className="block h-auto w-full"
          />
        </figure>
      )}

      <div className="mt-24 grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
        <h2 className={h2}>{copy.problemTitle}</h2>
        <p className="max-w-2xl text-xl leading-9 text-slate-300">{copy.problem}</p>
      </div>

      <div className="mt-24 grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
        <h2 className={h2}>{copy.stepsTitle}</h2>
        <ol className="divide-y divide-white/10">
          {copy.steps.map((step, index) => (
            <li key={step.title} className="flex gap-6 py-7 first:pt-0">
              <span className="pt-1 font-mono text-sm text-(--ink-accent)">{index + 1}</span>
              <div>
                <h3 className="font-display text-2xl font-medium text-white">{step.title}</h3>
                <p className="mt-2 max-w-xl leading-7 text-slate-400">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-24">
        <h2 className={h2}>{copy.outputsTitle}</h2>
        <dl className="surface-card mt-8 divide-y divide-white/10 rounded-2xl">
          {copy.outputs.map(([name, text]) => (
            <div key={name} className="grid gap-1 px-5 py-5 sm:grid-cols-[14rem_1fr] sm:gap-8 sm:px-8">
              <dt className="font-medium text-white">{name}</dt>
              <dd className="leading-7 text-slate-400">{text}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mb-24 mt-24 grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
        <h2 className={h2}>{copy.licenseTitle}</h2>
        <div>
          <p className="max-w-2xl text-xl leading-9 text-slate-300">{copy.license}</p>
          <p className="mt-5 font-mono text-sm leading-7 text-slate-400">
            {project?.stack.join(", ")}
          </p>
        </div>
      </div>
    </div>
  );
}
