/** Case study copy. Facts come from the Stylenome README. Keep free of imports. */
export const stylenomeCase = {
  heading: "Stylenome",
  lead: "Extract a website's design DNA. Scan a public page, see the measurements behind its design, and take the results into your next project.",
  problemTitle: "Why it exists",
  problem:
    "A screenshot shows what a page looks like, not the rules that made it. Coding agents then guess the colors, sizes and spacing. Stylenome reads those values from the running page and keeps the evidence next to each one.",
  stepsTitle: "How a scan works",
  steps: [
    {
      title: "Open the page",
      text: "A sandboxed Chromium visits the site at 1440, 768 and 390 pixels wide, and follows public links when you scan the whole site.",
    },
    {
      title: "Measure it",
      text: "It traces colors, typography, spacing and motion back to their CSS, then groups component variants, themes and layout gaps.",
    },
    {
      title: "Write the rules down",
      text: "The result is a design guide, tokens and a brand kit that people and coding agents can use.",
    },
  ],
  outputsTitle: "What you get",
  outputs: [
    ["Design DNA", "DESIGN.md, CLAUDE.md and AGENTS.md with design rules, component recipes and supporting evidence"],
    ["Brand kit", "DTCG JSON, CSS custom properties, image crops and a source manifest"],
    ["Website text", "CONTENT.md, per-page Markdown and HTML, and a coverage report"],
    ["Motion", "An offline replay with reusable CSS and JavaScript"],
    ["Agent access", "A per-design MCP server with token lookup, screenshots and CSS checks"],
  ] as [string, string][],
  licenseTitle: "Free to run yourself",
  license:
    "Stylenome is open source under Apache-2.0 and self-hostable. It needs no AI provider, cloud account or telemetry.",
};
