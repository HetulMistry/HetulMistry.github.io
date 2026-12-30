import { describe, expect, it } from "vitest";
import { renderLlmsFullTxt, renderLlmsTxt, renderPageMarkdown } from "../../src/data/llmsText";
import portfolio from "../../src/data/portfolio.json";
import { SITE_ORIGIN, allRoutes } from "../../src/data/seoRoutes";

describe("llms.txt", () => {
  it("follows the llmstxt.org layout and links every page", () => {
    const text = renderLlmsTxt();
    expect(text).toMatch(/^# Hetul Mistry\n\n> \S/);
    expect(text.match(/^# /gm)).toHaveLength(1);
    for (const route of allRoutes) expect(text).toContain(`(${SITE_ORIGIN}${route.path}.md)`);
    expect(text).toContain(`${SITE_ORIGIN}/llms-full.txt`);
    // Inside a section, every entry is "- [name](url): notes".
    const entries = text.slice(text.indexOf("\n## ")).split("\n").filter((line) => line.startsWith("- "));
    for (const entry of entries) expect(entry).toMatch(/^- \[[^\]]+\]\([^)]+\): \S/);
  });

  it("puts every page, skill and project in llms-full.txt", () => {
    const text = renderLlmsFullTxt();
    for (const route of allRoutes) expect(text).toContain(`## ${route.label}\n`);
    for (const { skills } of portfolio.skillsSection.categories)
      for (const skill of skills) expect(text).toContain(`- ${skill}\n`);
    for (const { projects } of portfolio.projectsSection.categories)
      for (const project of projects) expect(text).toContain(project.description);
  });

  it("has no unfilled values", () => {
    const all = [renderLlmsTxt(), renderLlmsFullTxt(), ...allRoutes.map(renderPageMarkdown)].join();
    expect(all).not.toMatch(/undefined|\[object|\]\(\)/);
  });
});
