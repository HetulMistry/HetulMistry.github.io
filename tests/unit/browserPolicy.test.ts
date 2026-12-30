// @vitest-environment node
import { describe, expect, it } from "vitest";
import { loadBrowserPolicy } from "../../api/_lib/browserPolicy";
import { ACCOUNT_PAGE, createBrowserPolicy, NOT_LISTED } from "../../src/lib/ide/browserPolicy";

const policy = loadBrowserPolicy();

describe("IDE browser: only the owner's projects", () => {
  it.each([
    "https://stylenome.site/",
    "https://www.stylenome.site/guides/extract-design-tokens?x=1#top",
    "https://hetulmistry.tech/",
    "https://github.com/HetulMistry",
    "https://github.com/hetulmistry/Stylenome/blob/main/apps/api/src/auth.ts",
    "https://github.com/HetulMistry?tab=repositories",
  ])("opens %s", (url) => expect(policy.check(url)).toBeNull());

  it.each([
    "https://google.com/",
    "https://github.com/",
    "https://github.com/torvalds/linux",
    "https://github.com/HetulMistryFake/repo",
    "https://github.com/login?return_to=/HetulMistry",
    "https://gist.github.com/HetulMistry",
    "https://stylenome.site.evil.example/",
    "https://evilstylenome.site/",
    "https://evil.example/?u=https://stylenome.site/",
    "https://evil.example/#https://stylenome.site/",
  ])("refuses %s", (url) => expect(policy.check(url)).toBe(NOT_LISTED));

  it.each([
    "http://stylenome.site/",
    "https://stylenome.site:8443/",
    "https://user:pass@stylenome.site/",
    "https://stylenome.site@evil.example/",
    "https://github.com/HetulMistry/%2e%2e/torvalds",
    "https://github.com/HetulMistry/%2e%2e%2ftorvalds",
    "https://github.com/HetulMistry/..%5ctorvalds",
    "https://github.com/HetulMistry//evil",
    "https://stylenome.site/%",
    "javascript:alert(1)",
    "file:///etc/passwd",
    "data:text/html,hi",
    "",
  ])("rejects the malformed or disguised %s", (url) => expect(policy.check(url)).not.toBeNull());

  it.each(["login", "Login", "%6cogin", "signup", "sign-up", "password", "forgot", "dashboard", "console", "auth/callback", "account/settings"])(
    "keeps visitors out of /%s",
    (path) => expect(policy.check(`https://stylenome.site/${path}`)).toBe(ACCOUNT_PAGE),
  );

  it("allows nothing when the project list is missing", () => {
    const empty = createBrowserPolicy({});
    expect(empty.places).toHaveLength(0);
    expect(empty.check("https://stylenome.site/")).toBe(NOT_LISTED);
  });

  it("follows portfolio.json and never opens a whole shared host", () => {
    const next = createBrowserPolicy({
      projectsSection: {
        categories: [
          {
            projects: [
              { status: "live", demo: "https://new.example.com/app" },
              { status: "soon", demo: "https://draft.example.com" },
              { status: "live", demo: "https://github.com/someone" },
            ],
          },
        ],
      },
    });
    expect(next.check("https://new.example.com/anything")).toBeNull();
    expect(next.check("https://draft.example.com")).toBe(NOT_LISTED);
    expect(next.check("https://github.com/someone")).toBe(NOT_LISTED);
  });
});
