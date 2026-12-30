/**
 * What the IDE browser may open: the owner's own projects and nothing else.
 * The same rules run in the interface, for a clear message, and on the server,
 * where they are enforced. Anything not listed here is refused.
 */

interface PolicySource {
  personal?: { githubUsername?: string; website?: string };
  projectsSection?: {
    categories?: { projects?: { demo?: string; repo?: string; status?: string }[] }[];
  };
}

export interface AllowedPlace {
  host: string;
  /** Empty for a whole site, or a path such as `/HetulMistry`. */
  path: string;
}

export interface BrowserPolicy {
  places: readonly AllowedPlace[];
  /** Null when the address may be opened, otherwise the reason it may not. */
  check: (address: string) => string | null;
}

export const NOT_LISTED = "This browser only opens Hetul's own projects.";
export const ACCOUNT_PAGE = "Login and account pages are off limits here. Open the site in a real tab.";
const BAD_ADDRESS = "That is not a valid address.";

/** Nobody should type a password into a shared browser. */
const ACCOUNT_PATH =
  /(^|[/_-])(log-?in|log-?out|sign-?in|sign-?up|sign-?out|register|join|sessions?|auth|oauth2?|sso|password|forgot|reset|account|admin|console|dashboard|settings|checkout|billing|payments?)([/_.-]|$)/i;

const bare = (host: string) => host.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");

function place(address: string | undefined, path = ""): AllowedPlace | null {
  try {
    const url = new URL(address ?? "");
    return url.protocol === "https:" ? { host: bare(url.hostname), path } : null;
  } catch {
    return null;
  }
}

export function createBrowserPolicy(source: PolicySource): BrowserPolicy {
  const places: AllowedPlace[] = [];
  const add = (entry: AllowedPlace | null) => {
    if (entry && !places.some((p) => p.host === entry.host && p.path === entry.path)) {
      places.push(entry);
    }
  };

  add(place(source.personal?.website));
  // On shared hosts only the owner's corner is allowed, never the whole site.
  const user = source.personal?.githubUsername;
  if (user && /^[\w-]+$/.test(user)) add({ host: "github.com", path: `/${user}` });
  for (const category of source.projectsSection?.categories ?? []) {
    for (const project of category.projects ?? []) {
      if (project.status === "live") {
        const demo = place(project.demo);
        if (demo && demo.host !== "github.com") add(demo);
      }
      const repo = /^https:\/\/github\.com(\/[\w-]+\/[\w.-]+?)(?:\.git)?\/?$/i.exec(project.repo ?? "");
      if (repo) add({ host: "github.com", path: repo[1] });
    }
  }

  return {
    places,
    check(address) {
      let url: URL;
      let path: string;
      try {
        url = new URL(address);
        // Decoded, so `/%6cogin` is judged as `/login`.
        path = decodeURIComponent(url.pathname);
      } catch {
        return BAD_ADDRESS;
      }
      if (url.protocol !== "https:" || url.username || url.password || url.port) {
        return BAD_ADDRESS;
      }
      if (path.includes("\\") || path.includes("//") || /(^|\/)\.\.?(\/|$)/.test(path)) {
        return BAD_ADDRESS;
      }
      const host = bare(url.hostname);
      const lower = path.toLowerCase();
      const allowed = places.find((p) => {
        const root = p.path.toLowerCase();
        return p.host === host && (!root || lower === root || lower.startsWith(`${root}/`));
      });
      if (!allowed) return NOT_LISTED;
      // Below the allowed root: a repository may well contain an "auth" folder,
      // so on GitHub the paths of files are not account pages.
      if (!allowed.path && ACCOUNT_PATH.test(path)) return ACCOUNT_PAGE;
      return null;
    },
  };
}
