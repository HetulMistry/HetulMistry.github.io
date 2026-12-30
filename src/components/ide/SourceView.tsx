import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, ExternalLink, Link } from "lucide-react";
import { highlight, languageFor, type Token, type TokenKind } from "@/lib/ide/highlight";
import { getRepoSlug, loadFile, loadPermalink, parseSourceId } from "@/lib/ide/repoSource";

const colors: Record<TokenKind, string> = {
  plain: "text-slate-300", keyword: "text-violet-400", string: "text-emerald-400",
  comment: "text-slate-500", number: "text-amber-400", function: "text-sky-400",
  type: "text-teal-400", tag: "text-sky-400", punct: "text-slate-400",
};

interface Match { line: number; start: number; end: number }

function search(code: string, query: string) {
  const matches: Match[] = [];
  const byLine = new Map<number, Match[]>();
  if (query) {
    const pattern = new RegExp(query.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"), "gi");
    code.split("\n").forEach((line, index) => {
      for (const result of line.matchAll(pattern)) {
        const match = { line: index, start: result.index, end: result.index + query.length };
        matches.push(match);
        if (!byLine.has(index)) byLine.set(index, []);
        byLine.get(index)!.push(match);
      }
    });
  }
  return { matches, byLine };
}

function paint(tokens: Token[], hits: Match[] = [], active?: Match) {
  let offset = 0;
  let index = 0;
  return tokens.flatMap(token => {
    const end = offset + token.text.length;
    const start = offset;
    const parts = [];
    while (offset < end) {
      const hit = hits[index];
      const inside = hit && offset >= hit.start;
      const stop = Math.min(end, hit ? (inside ? hit.end : hit.start) : end);
      parts.push(<span key={offset} data-active={inside && hit === active || undefined}
        className={inside ? (hit === active ? "bg-sky-400/40" : "bg-amber-400/20") : colors[token.kind]}>
        {token.text.slice(offset - start, stop - start)}
      </span>);
      offset = stop;
      if (offset === hit?.end) index++;
    }
    return parts;
  });
}

const Line = memo(function Line({ tokens, number, hits, active }: {
  tokens: Token[]; number: number; hits?: Match[]; active?: Match;
}) {
  return <div className="h-5">
    <span aria-hidden className="sticky left-0 mr-4 inline-block w-14 select-none bg-[#0b0f17] pr-3 text-right text-slate-500">
      {number}
    </span>
    {paint(tokens, hits, active)}
  </div>;
});

const Chunk = memo(function Chunk({ lines, start, byLine, active }: {
  lines: Token[][]; start: number; byLine: Map<number, Match[]>; active?: Match;
}) {
  return <div style={{ contentVisibility: "auto", containIntrinsicSize: "auto " + lines.length * 20 + "px" }}>
    {lines.map((tokens, i) => <Line key={i} tokens={tokens} number={start + i + 1}
      hits={byLine.get(start + i)} active={active?.line === start + i ? active : undefined} />)}
  </div>;
});

function Permalink({ projectId, path }: { projectId: string; path: string }) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  async function resolve() {
    setBusy(true);
    setError("");
    try {
      setUrl(await loadPermalink(projectId, path));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create a permalink.");
    } finally {
      setBusy(false);
    }
  }
  if (url) return <a href={url} target="_blank" rel="noreferrer" className="text-sky-400">Open permalink</a>;
  return <>
    <button type="button" disabled={busy} onClick={resolve} className="flex items-center gap-1 hover:text-sky-400">
      <Link size={13} />{busy ? "Resolving..." : "Get permalink"}
    </button>
    {error && <span role="alert">{error}</span>}
  </>;
}

function Editor({ code, path, projectId }: { code: string; path: string; projectId: string }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [copy, setCopy] = useState("Copy");
  const container = useRef<HTMLDivElement>(null);
  const chunks = useMemo(() => {
    const lines = highlight(code, languageFor(path));
    const groups = [];
    for (let i = 0; i < lines.length; i += 64) groups.push(lines.slice(i, i + 64));
    return groups;
  }, [code, path]);
  const bytes = useMemo(() => new TextEncoder().encode(code).length, [code]);
  const { matches, byLine } = useMemo(() => search(code, query), [code, query]);
  const active = matches[index];
  const slug = getRepoSlug(projectId);
  const url = "https://github.com/" + slug + "/blob/HEAD/" + path.split("/").map(encodeURIComponent).join("/");

  useEffect(() => {
    if (!active) return;
    const area = container.current;
    const hit = area?.querySelector<HTMLElement>("[data-active]");
    if (area && hit) {
      area.scrollTop = active.line * 20 - area.clientHeight / 2;
      const left = hit.getBoundingClientRect().left - area.getBoundingClientRect().left;
      if (left < 60 || left > area.clientWidth - 40) area.scrollLeft += left - 80;
    }
  }, [active]);

  function move(step: number) {
    if (matches.length) setIndex((index + step + matches.length) % matches.length);
  }

  async function copyFile() {
    try {
      await navigator.clipboard.writeText(code);
      setCopy("Copied");
    } catch { setCopy("Copy failed"); }
  }

  return <>
    <div className="flex flex-wrap items-center gap-3 border-b border-white/8 px-4 py-2">
      <span className="min-w-0 flex-1 basis-full break-all sm:basis-0">{slug} / {path.split("/").join(" / ")}</span>
      <span className="text-slate-400">{bytes.toLocaleString()} B</span>
      <button type="button" onClick={copyFile} className="flex items-center gap-1 hover:text-sky-400">
        <Copy size={13} />{copy}
      </button>
      <Permalink projectId={projectId} path={path} />
      <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sky-400">
        GitHub <ExternalLink size={13} />
      </a>
    </div>
    <div className="flex items-center gap-2 border-b border-white/8 px-4 py-2">
      <input type="search" aria-label="Find in file" placeholder="Find in file"
        className="min-w-0 rounded border border-white/8 bg-[#0b0f17] px-2 py-1"
        value={query} onChange={e => { setQuery(e.target.value); setIndex(0); }}
        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); move(e.shiftKey ? -1 : 1); } }} />
      <span aria-live="polite">{matches.length ? index + 1 : 0}/{matches.length}</span>
      <button type="button" aria-label="Previous match" disabled={!active} onClick={() => move(-1)}><ArrowUp size={14} /></button>
      <button type="button" aria-label="Next match" disabled={!active} onClick={() => move(1)}><ArrowDown size={14} /></button>
    </div>
    <div ref={container} className="min-h-0 flex-1 overflow-auto whitespace-pre font-mono leading-5">
      <div className="w-max min-w-full">
        {chunks.map((lines, i) => <Chunk key={i} lines={lines} start={i * 64} byLine={byLine}
          active={active && Math.floor(active.line / 64) === i ? active : undefined} />)}
      </div>
    </div>
  </>;
}

function FileBuffer({ projectId, path }: { projectId: string; path: string }) {
  const [code, setCode] = useState<string>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    loadFile(projectId, path).then(
      value => { if (current) setCode(value); },
      reason => { if (current) setError(String(reason.message ?? reason)); },
    );
    return () => { current = false; };
  }, [projectId, path, attempt]);
  if (error) return <div role="alert" className="p-4">{error}{" "}
    <button type="button" className="text-sky-400" onClick={() => {
      setError("");
      setAttempt(attempt + 1);
    }}>Retry</button>
  </div>;
  if (code === undefined) return <p role="status" className="p-4">Loading source...</p>;
  return <Editor code={code} path={path} projectId={projectId} />;
}

export default function SourceView({ fileId }: { fileId: string }) {
  const source = parseSourceId(fileId);
  return <div className="flex h-full min-h-0 flex-col bg-[#0b0f17] font-mono text-xs text-slate-300">
    {source ? <FileBuffer key={fileId} {...source} /> : <p role="alert" className="p-4">Invalid source ID.</p>}
  </div>;
}
