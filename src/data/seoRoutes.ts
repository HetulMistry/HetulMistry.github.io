/**
 * Crawlable URLs. Each one is a real path (not a #hash) so Google can index it
 * as its own page and offer it as a sitelink under the main result.
 *
 * Shared by the client and the Vite build plugin that writes a static HTML file
 * per route. Keep this file free of imports so vite.config.ts can load it.
 */
export const SITE_ORIGIN = "https://hetulmistry.tech";

export interface SeoRoute {
  /** URL path, e.g. "/projects". */
  path: string;
  /** DOM id of the section the route scrolls to on the full page. */
  sectionId: string;
  /** Short nav label. */
  label: string;
  /** <title> and og:title. Google often uses this as the sitelink text. */
  title: string;
  /** Meta description. Google often uses this as the sitelink snippet. */
  description: string;
}

export const HOME_TITLE = "Hetul Mistry | Full-Stack Developer in Gujarat, India";
export const HOME_DESCRIPTION =
  "Hetul Mistry is a full-stack developer intern at Lumoonix and a computer science student in Gandhinagar, India. See Stylenome, skills and contact details.";

/** The pages in the main navigation. */
export const seoRoutes: SeoRoute[] = [
  {
    path: "/projects",
    sectionId: "projects",
    label: "Projects",
    title: "Projects | Hetul Mistry",
    description:
      "Projects by Hetul Mistry, including Stylenome, an open-source tool that extracts a website's design DNA. Live site, source code and architecture.",
  },
  {
    path: "/about",
    sectionId: "about",
    label: "About",
    title: "About Hetul Mistry | Full-Stack Developer Intern at Lumoonix",
    description:
      "Hetul Mistry works as a Full Stack Developer Intern at Lumoonix and studies computer science at Silver Oak University in Gujarat, India.",
  },
  {
    path: "/skills",
    sectionId: "skills",
    label: "Skills",
    title: "Skills and Tech Stack | Hetul Mistry",
    description:
      "The tools Hetul Mistry works with: React, Next.js, TypeScript, Node.js, PostgreSQL, MongoDB, Redis, Python, TensorFlow and Docker.",
  },
  {
    path: "/contact",
    sectionId: "contact",
    label: "Contact",
    title: "Contact Hetul Mistry",
    description:
      "Email Hetul Mistry at contact@hetulmistry.tech, or find the code on GitHub and the work history on LinkedIn.",
  },
];

export const STYLENOME_ROUTE: SeoRoute = {
  path: "/projects/stylenome",
  sectionId: "stylenome",
  label: "Stylenome",
  title: "Stylenome: Extract a Website's Design DNA | Hetul Mistry",
  description:
    "How Stylenome scans a public website in sandboxed Chromium and turns its colors, type, spacing and motion into design tokens and a DESIGN.md.",
};

export const allRoutes: SeoRoute[] = [...seoRoutes, STYLENOME_ROUTE];

const normalize = (pathname: string) => pathname.replace(/\/+$/, "") || "/";

export const findRoute = (pathname: string) =>
  allRoutes.find((route) => route.path === normalize(pathname));

export const findSeoRouteByPath = (pathname: string) =>
  seoRoutes.find((route) => route.path === normalize(pathname));
