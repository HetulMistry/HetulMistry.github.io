import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SourceExplorer } from "@/components/ide/SourceExplorer";
import SourceView from "@/components/ide/SourceView";
import CommitView from "@/components/ide/CommitView";
import { highlight, languageFor } from "@/lib/ide/highlight";
import {
  findDependency, getRepoSlug, loadCommit, loadFile, loadTree, parseCommitId, parseSourceId,
} from "@/lib/ide/repoSource";

const project = "stylenome";
const fetchMock = () => {
  const mock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", mock);
  return mock;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

it("validates IDs and rejects unsafe paths before requesting anything", async () => {
  const mock = fetchMock();
  expect(getRepoSlug(project)).toBe("HetulMistry/Stylenome");
  expect(parseSourceId("source:stylenome/a/b.ts")).toEqual({ projectId: project, path: "a/b.ts" });
  expect(parseCommitId("commit:stylenome@abC1234")).toEqual({ projectId: project, sha: "abC1234" });
  expect(parseCommitId("commit:stylenome@HEAD")).toBeNull();
  expect(parseSourceId("source:unknown/file")).toBeNull();
  for (const path of ["../secret", "dir/../a", "/abs", "a\\b", "a//b", ""]) {
    expect(parseSourceId("source:stylenome/" + path)).toBeNull();
    await expect(loadFile(project, path)).rejects.toThrow();
  }
  await expect(loadCommit(project, "a".repeat(41))).rejects.toThrow();
  expect(mock).not.toHaveBeenCalled();
});

it("deduplicates raw requests, encodes segments and retries failures", async () => {
  const mock = fetchMock()
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(new Response("ok"));
  const read = () => loadFile(project, "src/a #?.ts");
  await expect(read()).rejects.toThrow(/rate limit/i);
  expect(await Promise.all([read(), read()])).toEqual(["ok", "ok"]);
  expect(await read()).toBe("ok");
  expect(mock).toHaveBeenCalledTimes(2);
  expect(mock).toHaveBeenCalledWith("https://raw.githubusercontent.com/HetulMistry/Stylenome/HEAD/src/a%20%23%3F.ts");
});

it("rejects oversized bodies and binary data even without headers", async () => {
  fetchMock().mockResolvedValueOnce(new Response("x".repeat(409601)))
    .mockResolvedValueOnce(new Response("a\0b"))
    .mockResolvedValueOnce(new Response(new Uint8Array([255, 255])));
  await expect(loadFile(project, "large")).rejects.toThrow(/400 KB/);
  await expect(loadFile(project, "binary")).rejects.toThrow(/binary/i);
  await expect(loadFile(project, "binary")).rejects.toThrow(/binary/i);
});

it("loads only on expansion, retries, filters nested files and scans every manifest", async () => {
  const mock = fetchMock()
    .mockResolvedValueOnce(new Response(null, { status: 403 }))
    .mockResolvedValueOnce(Response.json({ truncated: false, tree: [
      { type: "tree", path: "src" },
      ...["package.json", "src/package.json", "src/lib/test.ts"].map(path => ({ type: "blob", path, size: 42 })),
    ] }))
    .mockResolvedValueOnce(Response.json({ dependencies: { react: "19" } }))
    .mockResolvedValueOnce(Response.json({ devDependencies: { "@types/react": "^19", vite: "6" } }));
  const open = vi.fn();
  render(<SourceExplorer projectId={project} activeFile="" onOpenFile={open} />);
  expect(mock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText(/\/source$/));
  fireEvent.click(await screen.findByText("Retry"));
  await screen.findByText("3 files");
  expect(screen.queryByText("test.ts")).toBeNull();
  fireEvent.change(screen.getByLabelText("Filter filenames"), { target: { value: "TEST" } });
  fireEvent.click(screen.getByText("test.ts"));
  expect(open).toHaveBeenCalledWith("source:stylenome/src/lib/test.ts");
  expect(sessionStorage.length).toBeGreaterThan(0);
  expect((await loadTree(project)).files).toHaveLength(3);
  expect(await findDependency(project, "ReAcT")).toEqual([
    { path: "package.json", name: "react", version: "19" },
    { path: "src/package.json", name: "@types/react", version: "^19" },
  ]);
  expect(mock).toHaveBeenCalledTimes(4);
});

it("round trips whitespace, comments, escaped quotes and template continuations", () => {
  const code = "/* open\r\nclose */ const a = \u0060one\n two\u0060; \"a\\\"b\"\n\n";
  for (const ext of ["ts", "tsx", "js", "jsx", "json", "css", "html", "yaml", "md", "sh", "txt"]) {
    const lines = highlight(code, languageFor("index." + ext));
    expect(lines.map(line => line.map(t => t.text).join("")).join("\n")).toBe(code);
  }
  const tokens = highlight(code, "ts");
  expect(tokens[1][0].kind).toBe("comment");
  expect(tokens[2][0].kind).toBe("string");
  expect(languageFor("unknown.xyz")).toBe("plain");
});

it("ignores a late file and navigates literal matches across syntax tokens", async () => {
  let resolve!: (response: Response) => void;
  fetchMock().mockReturnValueOnce(new Promise<Response>(done => { resolve = done; }))
    .mockResolvedValueOnce(new Response("fn();\nFN();"));
  const view = render(<SourceView fileId="source:stylenome/slow.ts" />);
  view.rerender(<SourceView fileId="source:stylenome/fast.ts" />);
  const input = await screen.findByLabelText("Find in file");
  await act(async () => resolve(new Response("stale")));
  expect(screen.queryByText("stale")).toBeNull();
  fireEvent.change(input, { target: { value: "fn()" } });
  expect(screen.getByText("1/2")).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Next match"));
  expect(screen.getByText("2/2")).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Previous match"));
  expect(screen.getByText("1/2")).toBeInTheDocument();
});

it("shows commit totals, resets both line numbers per hunk and handles missing patches", async () => {
  fetchMock().mockResolvedValueOnce(Response.json({
    sha: "abcdef123", commit: { message: "Update", author: { name: "Dev", date: "2026-01-01" } },
    files: [
      { filename: "a", status: "modified", additions: 1, deletions: 1,
        patch: "@@ -4 +8 @@\n-old\n+new\n@@ -20,1 +30,1 @@\n same" },
      { filename: "b", status: "added", additions: 2, deletions: 0 },
    ],
  }));
  render(<CommitView fileId="commit:stylenome@abcdef1" />);
  await screen.findByText("Update");
  for (const value of ["+3", "4", "8", "20", "30"]) expect(screen.getByText(value)).toBeInTheDocument();
  fireEvent.click(screen.getByText("b"));
  expect(screen.getByText(/patch not available/i)).toBeInTheDocument();
});

it("verifies the displayed source before offering a pinned GitHub link", async () => {
  const sha = "a".repeat(40);
  const mock = fetchMock()
    .mockResolvedValueOnce(new Response("source"))
    .mockResolvedValueOnce(Response.json([{ sha }]))
    .mockResolvedValueOnce(new Response("changed"))
    .mockResolvedValueOnce(Response.json([{ sha }]))
    .mockResolvedValueOnce(new Response("source"));
  render(<SourceView fileId="source:stylenome/docs/a b.md" />);
  fireEvent.click(await screen.findByText("Get permalink"));
  expect(await screen.findByRole("alert")).toHaveTextContent("changed");
  fireEvent.click(screen.getByText("Get permalink"));
  expect(await screen.findByText("Open permalink")).toHaveAttribute("href",
    "https://github.com/HetulMistry/Stylenome/blob/" + sha + "/docs/a%20b.md");
  expect(mock).toHaveBeenCalledTimes(5);
});

it("recovers from corrupt storage and a failed quota write, then restores a valid tree", async () => {
  const key = "ide:tree:HetulMistry/Stylenome";
  sessionStorage.setItem(key, "{");
  const mock = fetchMock().mockResolvedValueOnce(Response.json({
    tree: [{ type: "blob", path: "big.txt", size: 500000 }], truncated: true,
  }));
  vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => { throw new Error("quota"); });
  vi.resetModules();
  const fresh = await import("@/lib/ide/repoSource");
  const tree = await fresh.loadTree(project);
  expect(tree.truncated).toBe(true);
  await expect(fresh.loadFile(project, "big.txt")).rejects.toThrow(/400 KB/);
  sessionStorage.setItem(key, JSON.stringify(tree));
  vi.resetModules();
  const restored = await import("@/lib/ide/repoSource");
  expect(await restored.loadTree(project)).toEqual(tree);
  expect(mock).toHaveBeenCalledTimes(1);
});
