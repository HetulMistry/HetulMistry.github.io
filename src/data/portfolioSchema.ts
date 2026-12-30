export type ArchitectureLayer =
  | "frontend"
  | "backend"
  | "database"
  | "authentication"
  | "storage"
  | "infrastructure";

export const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  "frontend",
  "backend",
  "database",
  "authentication",
  "storage",
  "infrastructure",
];

export type SkillIconName =
  | "LayoutTemplate"
  | "Database"
  | "Braces"
  | "GitBranch";

export const SKILL_ICON_NAMES: SkillIconName[] = [
  "LayoutTemplate",
  "Database",
  "Braces",
  "GitBranch",
];

export type ProjectStatus = "live" | "working" | "soon";

export interface Project {
  id: string;
  title: string;
  filename: string;
  tagline: string;
  description: string;
  stack: string[];
  architecture?: Partial<Record<ArchitectureLayer, string[]>>;
  repo?: string;
  demo?: string;
  /** Screenshot shown instead of an iframe, for demos that block embedding. */
  previewImage?: string;
  status: ProjectStatus;
  featured?: boolean;
}

export interface ProjectCategory {
  id: string;
  label: string;
  projects: Project[];
}

export interface SkillCategory {
  title: string;
  iconName: SkillIconName;
  description: string;
  skills: string[];
  accentColor: string;
}

export interface FocusArea {
  kicker: string;
  title: string;
  desc: string;
}

export interface PortfolioContent {
  personal: {
    name: string;
    title: string;
    focus: string;
    location: string;
    shortLocation: string;
    primaryStackLabel: string;
    availabilityStatus: string;
    githubUsername: string;
    githubProfileUrl: string;
    linkedinUrl: string;
    linkedinHandle: string;
    email: string;
    website: string;
    experience: {
      repositories: number;
    };
  };
  about: {
    kicker: string;
    heading: string;
    description: string;
    expertise: string[];
    currentInterests: string[];
    learning: string[];
    work: {
      role: string;
      company: string;
      start: string;
      location: string;
    };
    education: {
      degree: string;
      shortLabel: string;
      institution: string;
      start: string;
      grade: string;
      focus: string;
    };
    workStyle: {
      approach: string;
      philosophy: string;
      values: string[];
    };
  };
  hero: {
    statusBadge: string;
    tagline: string;
    cta: {
      primary: { text: string; link: string };
      secondary: { text: string; link: string };
    };
    focusAreas: FocusArea[];
  };
  skillsSection: {
    title: string;
    subtitle: string;
    description: string;
    categories: SkillCategory[];
  };
  projectsSection: {
    title: string;
    subtitle: string;
    description: string;
    viewAllReposText: string;
    categories: ProjectCategory[];
  };
  contact: {
    title: string;
    heading: string;
    description: string;
  };
  footer: {
    builtWith: string;
  };
}

export interface PortfolioData extends Omit<PortfolioContent, "personal"> {
  personal: PortfolioContent["personal"] & {
    experience: {
      projects: number;
      liveApps: number;
      repositories: number;
    };
  };
}

/**
 * Computes derived project counts while preserving all authored fields.
 */
export function hydratePortfolioData(content: PortfolioContent): PortfolioData {
  const allProjects = content.projectsSection.categories.flatMap(
    (c) => c.projects,
  );
  return {
    ...content,
    personal: {
      ...content.personal,
      experience: {
        projects: allProjects.length,
        liveApps: allProjects.filter((p) => p.status === "live").length,
        repositories: content.personal.experience.repositories,
      },
    },
  };
}

/**
 * Extracts `owner/repo` from a GitHub repository URL for commit telemetry.
 */
export function extractGitHubRepoSlug(repoUrl?: string): string | null {
  if (!repoUrl) return null;
  const match = repoUrl
    .trim()
    .match(/^https?:\/\/(?:www\.)?github\.com\/([^/\s]+\/[^/\s?#]+?)(?:\.git)?\/?$/i);
  return match?.[1] ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  errors: string[],
  options: { allowEmpty?: boolean } = {},
): string {
  const val = obj[key];
  if (typeof val !== "string") {
    errors.push(`${path}.${key} must be a string.`);
    return "";
  }
  const trimmed = val.trim();
  if (!options.allowEmpty && trimmed.length === 0) {
    errors.push(`${path}.${key} cannot be empty.`);
  }
  return trimmed;
}

function readOptionalString(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  errors: string[],
): string | undefined {
  const val = obj[key];
  if (val === undefined || val === null) return undefined;
  if (typeof val !== "string") {
    errors.push(`${path}.${key} must be a string.`);
    return undefined;
  }
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readStringArray(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  errors: string[],
): string[] {
  const val = obj[key];
  if (!Array.isArray(val)) {
    errors.push(`${path}.${key} must be an array of strings.`);
    return [];
  }
  const items: string[] = [];
  val.forEach((item, index) => {
    if (typeof item !== "string") {
      errors.push(`${path}.${key}[${index}] must be a string.`);
      return;
    }
    const trimmed = item.trim();
    if (trimmed.length > 0) {
      items.push(trimmed);
    }
  });
  return items;
}

/**
 * Validates and normalizes editable portfolio JSON before writing to disk or GitHub.
 */
export function validatePortfolioContent(
  input: unknown,
): { ok: true; data: PortfolioContent } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return { ok: false, errors: ["Root payload must be a JSON object."] };
  }

  const personalRaw = input.personal;
  const aboutRaw = input.about;
  const heroRaw = input.hero;
  const skillsRaw = input.skillsSection;
  const projectsRaw = input.projectsSection;
  const contactRaw = input.contact;
  const footerRaw = input.footer;

  if (!isRecord(personalRaw)) errors.push("personal must be an object.");
  if (!isRecord(aboutRaw)) errors.push("about must be an object.");
  if (!isRecord(heroRaw)) errors.push("hero must be an object.");
  if (!isRecord(skillsRaw)) errors.push("skillsSection must be an object.");
  if (!isRecord(projectsRaw)) errors.push("projectsSection must be an object.");
  if (!isRecord(contactRaw)) errors.push("contact must be an object.");
  if (!isRecord(footerRaw)) errors.push("footer must be an object.");

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const p = personalRaw as Record<string, unknown>;
  const expRaw = isRecord(p.experience) ? p.experience : {};
  const repositories = Number(expRaw.repositories);
  if (!Number.isFinite(repositories) || repositories < 0) {
    errors.push("personal.experience.repositories must be a non-negative number.");
  }

  const personal: PortfolioContent["personal"] = {
    name: readString(p, "name", "personal", errors),
    title: readString(p, "title", "personal", errors),
    focus: readString(p, "focus", "personal", errors),
    location: readString(p, "location", "personal", errors),
    shortLocation: readString(p, "shortLocation", "personal", errors),
    primaryStackLabel: readString(p, "primaryStackLabel", "personal", errors),
    availabilityStatus: readString(p, "availabilityStatus", "personal", errors),
    githubUsername: readString(p, "githubUsername", "personal", errors),
    githubProfileUrl: readString(p, "githubProfileUrl", "personal", errors),
    linkedinUrl: readString(p, "linkedinUrl", "personal", errors),
    linkedinHandle: readString(p, "linkedinHandle", "personal", errors),
    email: readString(p, "email", "personal", errors),
    website: readString(p, "website", "personal", errors),
    experience: {
      repositories: Math.max(0, Math.round(repositories || 0)),
    },
  };

  const a = aboutRaw as Record<string, unknown>;
  const eduRaw = isRecord(a.education)
    ? a.education
    : (errors.push("about.education must be an object."), {});
  const jobRaw = isRecord(a.work)
    ? a.work
    : (errors.push("about.work must be an object."), {});
  const workRaw = isRecord(a.workStyle)
    ? a.workStyle
    : (errors.push("about.workStyle must be an object."), {});

  const about: PortfolioContent["about"] = {
    kicker: readString(a, "kicker", "about", errors),
    heading: readString(a, "heading", "about", errors),
    description: readString(a, "description", "about", errors),
    expertise: readStringArray(a, "expertise", "about", errors),
    currentInterests: readStringArray(a, "currentInterests", "about", errors),
    learning: readStringArray(a, "learning", "about", errors),
    work: {
      role: readString(jobRaw, "role", "about.work", errors),
      company: readString(jobRaw, "company", "about.work", errors),
      start: readString(jobRaw, "start", "about.work", errors),
      location: readString(jobRaw, "location", "about.work", errors),
    },
    education: {
      degree: readString(eduRaw, "degree", "about.education", errors),
      shortLabel: readString(eduRaw, "shortLabel", "about.education", errors),
      institution: readString(eduRaw, "institution", "about.education", errors),
      start: readString(eduRaw, "start", "about.education", errors),
      grade: readString(eduRaw, "grade", "about.education", errors),
      focus: readString(eduRaw, "focus", "about.education", errors),
    },
    workStyle: {
      approach: readString(workRaw, "approach", "about.workStyle", errors),
      philosophy: readString(workRaw, "philosophy", "about.workStyle", errors),
      values: readStringArray(workRaw, "values", "about.workStyle", errors),
    },
  };

  const h = heroRaw as Record<string, unknown>;
  const ctaRaw = isRecord(h.cta)
    ? h.cta
    : (errors.push("hero.cta must be an object."), {});
  const primaryRaw = isRecord(ctaRaw.primary)
    ? ctaRaw.primary
    : (errors.push("hero.cta.primary must be an object."), {});
  const secondaryRaw = isRecord(ctaRaw.secondary)
    ? ctaRaw.secondary
    : (errors.push("hero.cta.secondary must be an object."), {});
  const focusAreasRaw = Array.isArray(h.focusAreas)
    ? h.focusAreas
    : (errors.push("hero.focusAreas must be an array."), []);

  const focusAreas: FocusArea[] = focusAreasRaw.map((item, idx) => {
    if (!isRecord(item)) {
      errors.push(`hero.focusAreas[${idx}] must be an object.`);
      return { kicker: "", title: "", desc: "" };
    }
    return {
      kicker: readString(item, "kicker", `hero.focusAreas[${idx}]`, errors),
      title: readString(item, "title", `hero.focusAreas[${idx}]`, errors),
      desc: readString(item, "desc", `hero.focusAreas[${idx}]`, errors),
    };
  });

  const hero: PortfolioContent["hero"] = {
    statusBadge: readString(h, "statusBadge", "hero", errors),
    tagline: readString(h, "tagline", "hero", errors),
    cta: {
      primary: {
        text: readString(primaryRaw, "text", "hero.cta.primary", errors),
        link: readString(primaryRaw, "link", "hero.cta.primary", errors),
      },
      secondary: {
        text: readString(secondaryRaw, "text", "hero.cta.secondary", errors),
        link: readString(secondaryRaw, "link", "hero.cta.secondary", errors),
      },
    },
    focusAreas,
  };

  const s = skillsRaw as Record<string, unknown>;
  const skillCatsRaw = Array.isArray(s.categories)
    ? s.categories
    : (errors.push("skillsSection.categories must be an array."), []);

  const skillCategories: SkillCategory[] = skillCatsRaw.map((cat, idx) => {
    if (!isRecord(cat)) {
      errors.push(`skillsSection.categories[${idx}] must be an object.`);
      return {
        title: "",
        iconName: "LayoutTemplate",
        description: "",
        skills: [],
        accentColor: "#38bdf8",
      };
    }
    const iconRaw = cat.iconName;
    const iconName: SkillIconName = SKILL_ICON_NAMES.includes(
      iconRaw as SkillIconName,
    )
      ? (iconRaw as SkillIconName)
      : (errors.push(
          `skillsSection.categories[${idx}].iconName must be one of ${SKILL_ICON_NAMES.join(", ")}.`,
        ),
        "LayoutTemplate");

    return {
      title: readString(cat, "title", `skillsSection.categories[${idx}]`, errors),
      iconName,
      description: readString(
        cat,
        "description",
        `skillsSection.categories[${idx}]`,
        errors,
      ),
      skills: readStringArray(
        cat,
        "skills",
        `skillsSection.categories[${idx}]`,
        errors,
      ),
      accentColor: readString(
        cat,
        "accentColor",
        `skillsSection.categories[${idx}]`,
        errors,
      ),
    };
  });

  const skillsSection: PortfolioContent["skillsSection"] = {
    title: readString(s, "title", "skillsSection", errors),
    subtitle: readString(s, "subtitle", "skillsSection", errors),
    description: readString(s, "description", "skillsSection", errors),
    categories: skillCategories,
  };

  const pr = projectsRaw as Record<string, unknown>;
  const projectCatsRaw = Array.isArray(pr.categories)
    ? pr.categories
    : (errors.push("projectsSection.categories must be an array."), []);

  const seenProjectIds = new Set<string>();
  const seenCategoryIds = new Set<string>();

  const projectCategories: ProjectCategory[] = projectCatsRaw.map(
    (cat, catIdx) => {
      if (!isRecord(cat)) {
        errors.push(`projectsSection.categories[${catIdx}] must be an object.`);
        return { id: "", label: "", projects: [] };
      }
      const catId = readString(
        cat,
        "id",
        `projectsSection.categories[${catIdx}]`,
        errors,
      );
      if (catId) {
        if (seenCategoryIds.has(catId)) {
          errors.push(`Duplicate project category id "${catId}".`);
        }
        seenCategoryIds.add(catId);
      }
      const label = readString(
        cat,
        "label",
        `projectsSection.categories[${catIdx}]`,
        errors,
      );
      const listRaw = Array.isArray(cat.projects)
        ? cat.projects
        : (errors.push(
            `projectsSection.categories[${catIdx}].projects must be an array.`,
          ),
          []);

      const projects: Project[] = listRaw.map((proj, projIdx) => {
        const path = `projectsSection.categories[${catIdx}].projects[${projIdx}]`;
        if (!isRecord(proj)) {
          errors.push(`${path} must be an object.`);
          return {
            id: "",
            title: "",
            filename: "",
            tagline: "",
            description: "",
            stack: [],
            status: "working",
          };
        }
        const id = readString(proj, "id", path, errors);
        if (id) {
          if (seenProjectIds.has(id)) {
            errors.push(`Duplicate project id "${id}".`);
          }
          seenProjectIds.add(id);
        }

        const statusRaw = proj.status;
        const status: ProjectStatus =
          statusRaw === "live" || statusRaw === "working" || statusRaw === "soon"
            ? statusRaw
            : (errors.push(`${path}.status must be "live", "working", or "soon".`),
              "working");

        let architecture: Partial<Record<ArchitectureLayer, string[]>> | undefined;
        if (proj.architecture !== undefined) {
          if (!isRecord(proj.architecture)) {
            errors.push(`${path}.architecture must be an object.`);
          } else {
            const cleaned: Partial<Record<ArchitectureLayer, string[]>> = {};
            for (const layer of ARCHITECTURE_LAYERS) {
              if (proj.architecture[layer] !== undefined) {
                const layerItems = readStringArray(
                  proj.architecture,
                  layer,
                  `${path}.architecture`,
                  errors,
                );
                if (layerItems.length > 0) {
                  cleaned[layer] = layerItems;
                }
              }
            }
            if (Object.keys(cleaned).length > 0) {
              architecture = cleaned;
            }
          }
        }

        const repo = readOptionalString(proj, "repo", path, errors);
        const demo = readOptionalString(proj, "demo", path, errors);
        const previewImage = readOptionalString(
          proj,
          "previewImage",
          path,
          errors,
        );
        const featured =
          typeof proj.featured === "boolean" ? proj.featured : undefined;

        const normalized: Project = {
          id,
          title: readString(proj, "title", path, errors),
          filename: readString(proj, "filename", path, errors),
          tagline: readString(proj, "tagline", path, errors),
          description: readString(proj, "description", path, errors),
          stack: readStringArray(proj, "stack", path, errors),
          ...(architecture ? { architecture } : {}),
          ...(repo ? { repo } : {}),
          ...(demo ? { demo } : {}),
          ...(previewImage ? { previewImage } : {}),
          status,
          ...(featured ? { featured } : {}),
        };
        return normalized;
      });

      return { id: catId, label, projects };
    },
  );

  const projectsSection: PortfolioContent["projectsSection"] = {
    title: readString(pr, "title", "projectsSection", errors),
    subtitle: readString(pr, "subtitle", "projectsSection", errors),
    description: readString(pr, "description", "projectsSection", errors),
    viewAllReposText: readString(pr, "viewAllReposText", "projectsSection", errors),
    categories: projectCategories,
  };

  const c = contactRaw as Record<string, unknown>;
  const contact: PortfolioContent["contact"] = {
    title: readString(c, "title", "contact", errors),
    heading: readString(c, "heading", "contact", errors),
    description: readString(c, "description", "contact", errors),
  };

  const f = footerRaw as Record<string, unknown>;
  const footer: PortfolioContent["footer"] = {
    builtWith: readString(f, "builtWith", "footer", errors),
  };

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      personal,
      about,
      hero,
      skillsSection,
      projectsSection,
      contact,
      footer,
    },
  };
}
