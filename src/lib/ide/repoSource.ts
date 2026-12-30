import { portfolioData } from "@/data/portfolioData";

export interface RepoFile { path: string; size: number }
export interface RepoTree { files: RepoFile[]; truncated: boolean }
export interface CommitFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
}
export interface CommitDetail {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
  files: CommitFile[];
}
export interface DependencyHit { path: string; name: string; version: string }

const projects = portfolioData.projectsSection.categories.flatMap(c => c.projects);
const validSha = /^[0-9a-f]{7,40}$/i;
const limit = 400 * 1024;
const tooLarge = "This file exceeds the 400 KB preview limit.";
const binary = "Binary files cannot be displayed as source.";

export function getRepoSlug(projectId: string): string | null {
  const repo = projects.find(p => p.id === projectId)?.repo;
  const slug = repo?.match(/^https:\/\/github\.com\/([\w-]+\/[\w.-]+)\/?$/i)?.[1].replace(/\.git$/i, "");
  return slug && !/\/\.{0,2}$/.test(slug) ? slug : null;
}

function requireRepo(id: string) {
  const slug = getRepoSlug(id);
  if (!slug) throw new Error("No GitHub repository is configured for this project.");
  return slug;
}

function safePath(path: string) {
  return typeof path === "string" && !/[\\\p{Cc}]/u.test(path)
    && !/^[a-z]:/i.test(path)
    && path.split("/").every(part => part && part !== "." && part !== "..");
}

export function parseSourceId(id: string): { projectId: string; path: string } | null {
  const match = /^source:([^/]+)\/(.+)$/.exec(id);
  return match && getRepoSlug(match[1]) && safePath(match[2])
    ? { projectId: match[1], path: match[2] } : null;
}

export function parseCommitId(id: string): { projectId: string; sha: string } | null {
  const match = /^commit:([^@]+)@(.+)$/.exec(id);
  return match && getRepoSlug(match[1]) && validSha.test(match[2])
    ? { projectId: match[1], sha: match[2] } : null;
}

function cache<T>() {
  const entries = new Map<string, Promise<T>>();
  return (key: string, read: () => Promise<T>) => {
    const existing = entries.get(key);
    if (existing) return existing;
    const pending = read().catch(error => {
      entries.delete(key);
      throw error;
    });
    entries.set(key, pending);
    return pending;
  };
}

const trees = cache<RepoTree>();
const files = cache<string>();
const commits = cache<CommitDetail>();
const sizes = new Map<string, number>();

async function request(url: string) {
  const response = await fetch(url);
  if (response.status === 403 || response.status === 429) {
    throw new Error("GitHub rate limit reached. Please try again later.");
  }
  if (!response.ok) throw new Error("GitHub could not load this resource (" + response.status + ").");
  return response;
}

function validFile(file: RepoFile) {
  return file && safePath(file.path) && Number.isSafeInteger(file.size) && file.size >= 0;
}

function storedTree(key: string): RepoTree | undefined {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (typeof data?.truncated === "boolean" && Array.isArray(data.files)
      && data.files.every(validFile)) return data;
  } catch { /* Storage can be disabled or contain invalid JSON. */ }
}

export async function loadTree(projectId: string): Promise<RepoTree> {
  const slug = requireRepo(projectId);
  return trees(slug, async () => {
    const key = "ide:tree:" + slug;
    let tree = storedTree(key);
    if (!tree) {
      const response = await request("https://api.github.com/repos/" + slug + "/git/trees/HEAD?recursive=1");
      const data: { tree: (RepoFile & { type: string })[]; truncated: boolean } = await response.json();
      tree = {
        files: data.tree.filter(f => f.type === "blob" && validFile(f)).map(({ path, size }) => ({ path, size })),
        truncated: Boolean(data.truncated),
      };
      try { sessionStorage.setItem(key, JSON.stringify(tree)); } catch { /* Best effort. */ }
    }
    for (const file of tree.files) sizes.set(slug + "/" + file.path, file.size);
    return tree;
  });
}

async function readText(response: Response) {
  if (Number(response.headers.get("content-length")) > limit) throw new Error(tooLarge);
  const type = response.headers.get("content-type") ?? "";
  if (/^(audio|video|image)\//i.test(type) && !type.startsWith("image/svg+xml")) throw new Error(binary);
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit || value.includes(0)) {
      void reader.cancel().catch(() => {});
      throw new Error(length > limit ? tooLarge : binary);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new Error(binary);
  }
}

export async function loadFile(projectId: string, path: string): Promise<string> {
  const slug = requireRepo(projectId);
  if (!safePath(path)) throw new Error("Invalid source path.");
  const key = slug + "/" + path;
  if ((sizes.get(key) ?? 0) > limit) throw new Error(tooLarge);
  return files(key, async () => {
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    return readText(await request("https://raw.githubusercontent.com/" + slug + "/HEAD/" + encoded));
  });
}

// Resolve only on demand. The tree SHA cannot serve as a commit permalink.
const permalinks = cache<string>();

export async function loadPermalink(projectId: string, path: string): Promise<string> {
  const slug = requireRepo(projectId);
  const code = await loadFile(projectId, path);
  return permalinks(slug + "/" + path, async () => {
    const response = await request("https://api.github.com/repos/" + slug + "/commits?per_page=1&path=" + encodeURIComponent(path));
    const sha = (await response.json())[0]?.sha;
    if (!/^[0-9a-f]{40}$/i.test(sha)) throw new Error("No revision found.");
    const revision = sha + "/" + path.split("/").map(encodeURIComponent).join("/");
    const pinned = await request("https://raw.githubusercontent.com/" + slug + "/" + revision);
    if (await readText(pinned) !== code) {
      throw new Error("The file has changed. Reload the page and try again.");
    }
    return "https://github.com/" + slug + "/blob/" + revision;
  });
}

export async function loadCommit(projectId: string, sha: string): Promise<CommitDetail> {
  const slug = requireRepo(projectId);
  if (!validSha.test(sha)) throw new Error("Invalid commit SHA.");
  const key = slug + "/commits/" + sha.toLowerCase();
  return commits(key, async () => {
    const response = await request("https://api.github.com/repos/" + key);
    const data = await response.json();
    if (!validSha.test(data.sha) || !data.sha.toLowerCase().startsWith(sha.toLowerCase())
      || typeof data.commit?.message !== "string" || !Array.isArray(data.files)) {
      throw new Error("GitHub returned an invalid commit.");
    }
    const changed: CommitFile[] = [];
    let page = response;
    let batch = data.files;
    let number = 1;
    while (true) {
      for (const { filename, status, additions, deletions, patch } of batch) {
        changed.push({ filename, status, additions, deletions, patch });
      }
      if (!page.headers.get("link")?.includes('rel="next"')) break;
      page = await request("https://api.github.com/repos/" + key + "?page=" + ++number);
      batch = (await page.json()).files;
    }
    return {
      sha: data.sha,
      message: data.commit.message,
      author: data.commit.author?.name ?? data.author?.login ?? "Unknown author",
      date: data.commit.author?.date ?? data.commit.committer?.date ?? "",
      url: "https://github.com/" + slug + "/commit/" + data.sha,
      files: changed,
    };
  });
}

export async function findDependency(projectId: string, term: string): Promise<DependencyHit[]> {
  const tree = await loadTree(projectId);
  const needle = term.trim().toLowerCase();
  const manifests = tree.files.filter(f => /(^|\/)package\.json$/.test(f.path));
  const hits: DependencyHit[] = [];
  for (const { path } of manifests) {
    const text = await loadFile(projectId, path);
    let manifest;
    try { manifest = JSON.parse(text); } catch { continue; }
    for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
      for (const [name, version] of Object.entries(manifest?.[field] ?? {})) {
        if (typeof version === "string" && name.toLowerCase().includes(needle)) {
          hits.push({ path, name, version });
        }
      }
    }
  }
  return hits;
}
