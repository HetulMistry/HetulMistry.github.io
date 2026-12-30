import portfolio from "./portfolio.json";
import {
  HOME_DESCRIPTION,
  HOME_TITLE,
  SITE_ORIGIN,
  STYLENOME_ROUTE,
  allRoutes,
  seoRoutes,
  type SeoRoute,
} from "./seoRoutes";
import { stylenomeCase } from "./stylenomeCase";

/**
 * Build-time HTML for crawlers and for the moment before React starts. It holds
 * the same words the app renders, and React replaces it on mount.
 */
const { personal, about, hero, skillsSection, projectsSection, contact } = portfolio;
const projects = projectsSection.categories.flatMap((category) => category.projects);

const esc = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const link = (href: string, text: string) =>
  `<a class="text-sky-300 underline underline-offset-4" href="${esc(href)}">${esc(text)}</a>`;
const list = (items: string[]) =>
  `<ul class="mt-4 space-y-2 text-slate-300">${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;
const h3 = (text: string) =>
  `<h3 class="mt-10 font-display text-2xl font-medium text-white">${esc(text)}</h3>`;
const p = (text: string) => `<p class="mt-3 max-w-2xl leading-7 text-slate-400">${esc(text)}</p>`;

const section = (id: string, level: 1 | 2, kicker: string, title: string, lead: string, body: string) =>
  `<section id="${id}" class="section-shell"><div class="mx-auto max-w-7xl px-6"><div class="section-heading"><span class="section-kicker">// ${esc(kicker)}</span><h${level}>${esc(title)}</h${level}><p>${esc(lead)}</p></div>${body}</div></section>`;

const projectsHtml = (level: 1 | 2) =>
  section(
    "projects",
    level,
    projectsSection.title,
    projectsSection.subtitle,
    projectsSection.description,
    projects
      .map(
        (project) =>
          h3(project.title) +
          p(project.description) +
          list([
            esc(`Built with ${project.stack.join(", ")}`),
            ...(project.id === "stylenome" ? [link(STYLENOME_ROUTE.path, "How Stylenome works")] : []),
            ...(project.demo ? [link(project.demo, `Open ${project.title}`)] : []),
            ...(project.repo ? [link(project.repo, `${project.title} source code on GitHub`)] : []),
          ]),
      )
      .join(""),
  );

const aboutHtml = (level: 1 | 2) =>
  section(
    "about",
    level,
    about.kicker,
    about.heading,
    about.description,
    list([
      esc(`${about.work.role} at ${about.work.company}, since ${about.work.start}. ${about.work.location}`),
      esc(`${about.education.degree}, ${about.education.institution}, since ${about.education.start}. ${about.education.grade}`),
      esc(`Based in ${personal.location}`),
    ]) +
      hero.focusAreas.map((area) => h3(area.title) + p(area.desc)).join("") +
      h3("Interests") +
      list(about.currentInterests.map(esc)) +
      h3("Learning") +
      list(about.learning.map(esc)),
  );

const skillsHtml = (level: 1 | 2) =>
  section(
    "skills",
    level,
    skillsSection.title,
    skillsSection.subtitle,
    skillsSection.description,
    skillsSection.categories
      .map((category) => h3(category.title) + p(category.description) + list(category.skills.map(esc)))
      .join(""),
  );

const contactHtml = (level: 1 | 2) =>
  section(
    "contact",
    level,
    contact.title,
    contact.heading,
    contact.description,
    list([
      link(`mailto:${personal.email}`, personal.email),
      link(personal.githubProfileUrl, `GitHub @${personal.githubUsername}`),
      link(personal.linkedinUrl, `LinkedIn ${personal.linkedinHandle}`),
    ]),
  );

const stylenomeHtml = () =>
  section(
    "stylenome",
    1,
    "Projects",
    stylenomeCase.heading,
    stylenomeCase.lead,
    h3(stylenomeCase.problemTitle) +
      p(stylenomeCase.problem) +
      h3(stylenomeCase.stepsTitle) +
      list(stylenomeCase.steps.map((step) => esc(`${step.title}. ${step.text}`))) +
      h3(stylenomeCase.outputsTitle) +
      list(stylenomeCase.outputs.map(([name, text]) => esc(`${name}: ${text}`))) +
      h3(stylenomeCase.licenseTitle) +
      p(stylenomeCase.license) +
      list([
        link("https://stylenome.site/", "Open stylenome.site"),
        link("https://github.com/HetulMistry/Stylenome", "Source code on GitHub"),
      ]),
  );

const homeHtml = () =>
  `<section class="mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-6"><h1 class="font-display text-6xl font-semibold text-white">${esc(personal.name)}</h1><p class="mt-7 max-w-xl text-xl leading-8 text-slate-300">${esc(hero.tagline)}</p><p class="mt-6 text-slate-400">${esc(hero.statusBadge)}</p></section>${projectsHtml(2)}${aboutHtml(2)}${skillsHtml(2)}${contactHtml(2)}`;

const bodies: Record<string, () => string> = {
  "/projects": () => projectsHtml(1),
  "/about": () => aboutHtml(1),
  "/skills": () => skillsHtml(1),
  "/contact": () => contactHtml(1),
  [STYLENOME_ROUTE.path]: stylenomeHtml,
};

export function renderStaticBody(route?: SeoRoute): string {
  const nav = `<header class="mx-auto max-w-7xl px-6 pt-7"><nav aria-label="Main" class="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300"><a href="/" class="font-semibold text-white">${esc(personal.name)}</a>${allRoutes.map((item) => `<a href="${item.path}">${esc(item.label)}</a>`).join("")}</nav></header>`;
  return `${nav}<main>${route ? bodies[route.path]!() : homeHtml()}</main>`;
}

/** One linked graph per page: the site, the person, this page and its breadcrumbs. */
export function renderStructuredData(route?: SeoRoute): string {
  const id = (hash: string) => ({ "@id": `${SITE_ORIGIN}/#${hash}` });
  const url = `${SITE_ORIGIN}${route?.path ?? "/"}`;
  const isStylenome = route?.path === STYLENOME_ROUTE.path;
  const type =
    !route || route.path === "/about"
      ? "ProfilePage"
      : route.path === "/projects"
        ? "CollectionPage"
        : route.path === "/contact"
          ? "ContactPage"
          : "WebPage";
  const trail = route
    ? [
        ...(isStylenome ? [seoRoutes[0]!] : []),
        route,
      ]
    : [];

  const graph: object[] = [
    {
      "@type": "WebSite",
      ...id("website"),
      name: personal.name,
      alternateName: "hetulmistry.tech",
      url: `${SITE_ORIGIN}/`,
      inLanguage: "en",
      publisher: id("person"),
    },
    {
      "@type": "Person",
      ...id("person"),
      name: personal.name,
      url: `${SITE_ORIGIN}/`,
      image: `${SITE_ORIGIN}/og-image.png`,
      email: `mailto:${personal.email}`,
      jobTitle: about.work.role,
      worksFor: { "@type": "Organization", name: about.work.company },
      affiliation: { "@type": "CollegeOrUniversity", name: about.education.institution },
      address: {
        "@type": "PostalAddress",
        addressLocality: "Gandhinagar",
        addressRegion: "Gujarat",
        addressCountry: "IN",
      },
      knowsAbout: [...new Set(skillsSection.categories.flatMap((category) => category.skills))],
      sameAs: [personal.githubProfileUrl, personal.linkedinUrl],
    },
    {
      "@type": type,
      "@id": `${url}#webpage`,
      url,
      name: route?.title ?? HOME_TITLE,
      description: route?.description ?? HOME_DESCRIPTION,
      isPartOf: id("website"),
      inLanguage: "en",
      ...(type === "ProfilePage" ? { mainEntity: id("person") } : { about: isStylenome ? { "@id": `${url}#app` } : id("person") }),
    },
  ];
  if (trail.length)
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [{ path: "/", label: personal.name }, ...trail].map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.label,
        item: `${SITE_ORIGIN}${item.path}`,
      })),
    });
  if (isStylenome)
    graph.push({
      "@type": "SoftwareSourceCode",
      "@id": `${url}#app`,
      name: "Stylenome",
      description: stylenomeCase.lead,
      url: "https://stylenome.site/",
      codeRepository: "https://github.com/HetulMistry/Stylenome",
      programmingLanguage: "TypeScript",
      license: "https://www.apache.org/licenses/LICENSE-2.0",
      author: id("person"),
    });
  // "<" is escaped so no value can close the script element.
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}
