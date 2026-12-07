import { describe, expect, it } from "vitest";
import rawPortfolio from "../../src/data/portfolio.json";
import {
  extractGitHubRepoSlug,
  hydratePortfolioData,
  validatePortfolioContent,
} from "../../src/data/portfolioSchema";

function clonePortfolio() {
  return JSON.parse(JSON.stringify(rawPortfolio)) as Record<string, unknown>;
}

describe("portfolioSchema white-box tests", () => {
  it("validates actual src/data/portfolio.json cleanly", () => {
    const res = validatePortfolioContent(rawPortfolio);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.personal.name).toBeTruthy();
      expect(res.data.projectsSection.categories.length).toBeGreaterThan(0);
    }
  });

  it("hydrates derived project counts accurately", () => {
    const validated = validatePortfolioContent(rawPortfolio);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const hydrated = hydratePortfolioData(validated.data);
    const allProjects = validated.data.projectsSection.categories.flatMap(
      (c) => c.projects,
    );
    const liveCount = allProjects.filter((p) => p.status === "live").length;

    expect(hydrated.personal.experience.projects).toBe(allProjects.length);
    expect(hydrated.personal.experience.liveApps).toBe(liveCount);
    expect(hydrated.personal.experience.repositories).toBe(
      validated.data.personal.experience.repositories,
    );
  });

  it("extracts owner/repo slugs from GitHub URLs and rejects invalid inputs", () => {
    expect(
      extractGitHubRepoSlug("https://github.com/HetulMistry/URL-Shortener"),
    ).toBe("HetulMistry/URL-Shortener");
    expect(
      extractGitHubRepoSlug("https://www.github.com/HetulMistry/notion-clone.git/"),
    ).toBe("HetulMistry/notion-clone");
    expect(extractGitHubRepoSlug("https://gitlab.com/user/repo")).toBeNull();
    expect(extractGitHubRepoSlug("")).toBeNull();
    expect(extractGitHubRepoSlug(undefined)).toBeNull();
  });

  it("rejects non-object payloads and missing top-level sections", () => {
    expect(validatePortfolioContent(null).ok).toBe(false);
    expect(validatePortfolioContent([]).ok).toBe(false);
    const empty = validatePortfolioContent({});
    expect(empty.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.errors.length).toBeGreaterThanOrEqual(7);
    }
  });

  it("rejects invalid repository count, iconName, status, and duplicate IDs", () => {
    const payload = clonePortfolio() as typeof rawPortfolio;
    payload.personal.experience.repositories = -3;
    payload.skillsSection.categories[0].iconName = "BadIcon";
    payload.projectsSection.categories[0].projects[0].status = "archived";

    // Duplicate category ID
    payload.projectsSection.categories.push({
      ...payload.projectsSection.categories[0],
    });

    const res = validatePortfolioContent(payload);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.includes("repositories"))).toBe(true);
      expect(res.errors.some((e) => e.includes("iconName"))).toBe(true);
      expect(res.errors.some((e) => e.includes("status"))).toBe(true);
      expect(res.errors.some((e) => e.includes("Duplicate project category id"))).toBe(
        true,
      );
      expect(res.errors.some((e) => e.includes("Duplicate project id"))).toBe(true);
    }
  });

  it("trims whitespace and drops blank optional strings", () => {
    const payload = clonePortfolio() as typeof rawPortfolio;
    payload.personal.name = "  Hetul Mistry  ";
    payload.projectsSection.categories[0].projects[0].demo = "   ";

    const res = validatePortfolioContent(payload);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.personal.name).toBe("Hetul Mistry");
      expect(res.data.projectsSection.categories[0].projects[0].demo).toBeUndefined();
    }
  });
});
