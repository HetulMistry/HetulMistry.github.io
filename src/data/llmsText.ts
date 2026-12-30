import portfolio from "./portfolio.json";
import { HOME_DESCRIPTION, SITE_ORIGIN, STYLENOME_ROUTE, allRoutes, seoRoutes } from "./seoRoutes";
import { stylenomeCase } from "./stylenomeCase";

/**
 * Build-time Markdown for AI assistants, following https://llmstxt.org:
 * /llms.txt is a short index, /llms-full.txt is the whole site in one file, and
 * each page has a Markdown copy at its own URL plus ".md".
 */
const { personal, about, hero, skillsSection, projectsSection, contact } = portfolio;
const projects = projectsSection.categories.flatMap((category) => category.projects);
const stylenome = projects.find((project) => project.id === "stylenome");

const link = (text: string, href: string) => `[${text}](${href})`;
const list = (items: string[]) => items.map((item) => `- ${item}`).join("\n");
const blocks = (...items: string[]) => items.filter(Boolean).join("\n\n");

const projectLinks = (project?: { title: string; demo?: string; repo?: string }) => [
  ...(project?.demo ? [`Live site: ${link(project.title, project.demo)}`] : []),
  ...(project?.repo ? [`Source code: ${link("GitHub", project.repo)}`] : []),
];

const facts = list([
  `Work: ${about.work.role} at ${about.work.company}, since ${about.work.start}. ${about.work.location}`,
  `Education: ${about.education.degree}, ${about.education.institution}, since ${about.education.start}`,
  `Location: ${personal.location}`,
  `Availability: ${contact.heading}`,
]);

const contactLinks = list([
  `Email: ${link(personal.email, `mailto:${personal.email}`)}`,
  `GitHub: ${link(personal.githubUsername, personal.githubProfileUrl)}`,
  `LinkedIn: ${link(personal.linkedinHandle, personal.linkedinUrl)}`,
]);

/** Page bodies without their title. Headings inside start at level 2. */
const bodies: Record<string, () => string> = {
  "/projects": () =>
    blocks(
      ...projects.map((project) =>
        blocks(
          `## ${project.title}`,
          project.description,
          list([
            `Built with: ${project.stack.join(", ")}`,
            ...projectLinks(project),
            ...(project.id === "stylenome"
              ? [`Case study: ${link("How Stylenome works", `${SITE_ORIGIN}${STYLENOME_ROUTE.path}`)}`]
              : []),
          ]),
        ),
      ),
    ),
  "/about": () =>
    blocks(
      about.description,
      facts,
      ...hero.focusAreas.map((area) => blocks(`## ${area.title}`, area.desc)),
      "## Interests",
      list(about.currentInterests),
      "## Learning",
      list(about.learning),
    ),
  "/skills": () =>
    blocks(
      ...skillsSection.categories.map((category) =>
        blocks(`## ${category.title}`, category.description, list(category.skills)),
      ),
    ),
  "/contact": () => blocks(`${contact.heading}. ${contact.description}`, contactLinks),
  [STYLENOME_ROUTE.path]: () =>
    blocks(
      stylenomeCase.lead,
      list([`Made by: ${personal.name}`, ...projectLinks(stylenome)]),
      `## ${stylenomeCase.problemTitle}`,
      stylenomeCase.problem,
      `## ${stylenomeCase.stepsTitle}`,
      stylenomeCase.steps.map((step, i) => `${i + 1}. **${step.title}**: ${step.text}`).join("\n"),
      `## ${stylenomeCase.outputsTitle}`,
      list(stylenomeCase.outputs.map(([name, text]) => `**${name}**: ${text}`)),
      `## ${stylenomeCase.licenseTitle}`,
      stylenomeCase.license,
    ),
};

const renderBody = (path: string) => {
  const body = bodies[path];
  if (!body) throw new Error(`[llms] no Markdown for ${path}`);
  return body();
};

const intro = blocks(`# ${personal.name}`, `> ${HOME_DESCRIPTION}`);

/** Markdown copy of one page, served at `${path}.md`. */
export const renderPageMarkdown = (route: (typeof allRoutes)[number]) =>
  `${blocks(`# ${route.title}`, `> ${route.description}`, `Web page: ${SITE_ORIGIN}${route.path}`, renderBody(route.path))}\n`;

export function renderLlmsTxt(): string {
  const page = (route: (typeof allRoutes)[number]) =>
    `${link(route.label, `${SITE_ORIGIN}${route.path}.md`)}: ${route.description}`;
  return `${blocks(
    intro,
    hero.tagline,
    facts,
    "## Pages",
    list(seoRoutes.map(page)),
    "## Projects",
    list([
      page(STYLENOME_ROUTE),
      ...projects.flatMap((project) => [
        ...(project.demo ? [`${link(`${project.title} live site`, project.demo)}: ${project.tagline}`] : []),
        ...(project.repo ? [`${link(`${project.title} source code`, project.repo)}: GitHub repository`] : []),
      ]),
    ]),
    "## Profiles",
    list([
      `${link("GitHub", personal.githubProfileUrl)}: code by @${personal.githubUsername}`,
      `${link("LinkedIn", personal.linkedinUrl)}: work history`,
      `${link("Email", `mailto:${personal.email}`)}: ${personal.email}`,
    ]),
    // The spec reserves "Optional" for links that can be skipped in a short context.
    "## Optional",
    list([`${link("Full site text", `${SITE_ORIGIN}/llms-full.txt`)}: every page in one Markdown file`]),
  )}\n`;
}

export const renderLlmsFullTxt = () =>
  `${blocks(
    intro,
    hero.tagline,
    ...allRoutes.map((route) =>
      blocks(
        `## ${route.label}`,
        `Web page: ${SITE_ORIGIN}${route.path}`,
        renderBody(route.path).replace(/^## /gm, "### "),
      ),
    ),
  )}\n`;
