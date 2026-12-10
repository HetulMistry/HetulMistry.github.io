/**
 * Crawlable section URLs. Each one is a real path (not a #hash) so Google can
 * index it as its own page and offer it as a sitelink under the main result.
 *
 * Shared by the client (document.title / scroll target) and the Vite build
 * plugin that writes a static HTML file per route with its own meta tags.
 * Keep this file free of imports so vite.config.ts can load it directly.
 */
export const SITE_ORIGIN = "https://hetulmistry.tech";

export interface SeoRoute {
  /** URL path, e.g. "/projects". */
  path: string;
  /** DOM id of the section the route scrolls to. */
  sectionId: string;
  /** Short nav label. */
  label: string;
  /** <title> and og:title. Google often uses this as the sitelink text. */
  title: string;
  /** Meta description. Google often uses this as the sitelink snippet. */
  description: string;
}

export const HOME_TITLE =
  "Hetul Mistry - Full-Stack, Data Science, AI/ML Developer";

export const seoRoutes: SeoRoute[] = [
  {
    path: "/projects",
    sectionId: "projects",
    label: "Projects",
    title: "Projects | Hetul Mistry",
    description:
      "Full-stack, AI/ML and data science projects built by Hetul Mistry, with live demos, source code and architecture notes.",
  },
  {
    path: "/about",
    sectionId: "about",
    label: "About",
    title: "About | Hetul Mistry",
    description:
      "Hetul Mistry is a B.Tech CSE student at Silver Oak University, Gandhinagar, building scalable, data-driven applications.",
  },
  {
    path: "/skills",
    sectionId: "skills",
    label: "Skills",
    title: "Skills and Tech Stack | Hetul Mistry",
    description:
      "React, TypeScript, Python, AI/ML and the rest of the tools and technologies Hetul Mistry works with.",
  },
  {
    path: "/contact",
    sectionId: "contact",
    label: "Contact",
    title: "Contact | Hetul Mistry",
    description:
      "Get in touch with Hetul Mistry for internships, freelance work or collaboration.",
  },
];

export function findSeoRouteByPath(pathname: string): SeoRoute | undefined {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return seoRoutes.find((route) => route.path === normalized);
}

export function findSeoRouteBySection(id: string): SeoRoute | undefined {
  return seoRoutes.find((route) => route.sectionId === id);
}
