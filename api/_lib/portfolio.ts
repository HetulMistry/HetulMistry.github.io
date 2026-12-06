import fs from "node:fs";
import path from "node:path";
import { parse as parseDotenv } from "dotenv";

interface MinimalProject {
  id?: string;
  repo?: string;
}

interface MinimalCategory {
  projects?: MinimalProject[];
}

interface MinimalPortfolioJson {
  personal?: {
    githubUsername?: string;
  };
  projectsSection?: {
    categories?: MinimalCategory[];
  };
}

export interface GitHubTelemetryTargets {
  username: string;
  projects: Record<string, string>;
  repos: string[];
}

const FALLBACK_TARGETS: GitHubTelemetryTargets = {
  username: "HetulMistry",
  projects: {
    "portfolio-website": "HetulMistry/HetulMistry.github.io",
    "subscription-tracker": "HetulMistry/subscription-tracker",
    "notion-clone": "HetulMistry/notion-clone",
    "url-shortener": "HetulMistry/URL-Shortener",
    test: "HetulMistry/HetulMistry",
  },
  repos: [
    "HetulMistry/HetulMistry.github.io",
    "HetulMistry/subscription-tracker",
    "HetulMistry/notion-clone",
    "HetulMistry/URL-Shortener",
    "HetulMistry/HetulMistry",
  ],
};

function extractGitHubSlug(repoUrl?: string): string | null {
  if (!repoUrl) return null;
  const match = repoUrl
    .trim()
    .match(/^https?:\/\/(?:www\.)?github\.com\/([^/\s]+\/[^/\s?#]+?)(?:\.git)?\/?$/i);
  return match?.[1] ?? null;
}

let localEnvLoaded = false;

/**
 * Populates missing env vars from `.env.local`/`.env` during local development
 * (including `vercel dev`, which pulls cloud env vars into API workers).
 */
export function ensureLocalEnvLoaded(): void {
  const isCloudRuntime = Boolean(
    process.env.VERCEL_REGION && process.env.VERCEL_REGION !== "dev1",
  );
  if (localEnvLoaded || isCloudRuntime) return;
  localEnvLoaded = true;

  for (const filename of [".env.local", ".env"]) {
    try {
      const filePath = path.join(process.cwd(), filename);
      if (!fs.existsSync(filePath)) continue;
      const parsed = parseDotenv(fs.readFileSync(filePath, "utf8"));
      for (const [key, value] of Object.entries(parsed)) {
        if (!process.env[key] && value) {
          process.env[key] = value;
        }
      }
    } catch {
      // Ignore unreadable local env files.
    }
  }
}

/**
 * Reads GitHub username and project repositories from `src/data/portfolio.json`,
 * falling back to defaults if the file is unavailable at runtime.
 */
export function getGitHubTelemetryTargets(): GitHubTelemetryTargets {
  try {
    const filePath = path.join(process.cwd(), "src", "data", "portfolio.json");
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as MinimalPortfolioJson;

    const username =
      parsed.personal?.githubUsername?.trim() || FALLBACK_TARGETS.username;

    const projects: Record<string, string> = {};
    const repoSet = new Set<string>();

    for (const category of parsed.projectsSection?.categories ?? []) {
      for (const project of category.projects ?? []) {
        const slug = extractGitHubSlug(project.repo);
        if (project.id && slug) {
          projects[project.id] = slug;
          repoSet.add(slug);
        }
      }
    }

    if (repoSet.size === 0) {
      return { ...FALLBACK_TARGETS, username };
    }

    return {
      username,
      projects,
      repos: Array.from(repoSet),
    };
  } catch {
    return FALLBACK_TARGETS;
  }
}
