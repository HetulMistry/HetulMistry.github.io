import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FileText, Folder, FolderOpen } from "lucide-react";
import type { WorkspaceFileId } from "@/components/IdeTerminal";
import { getRepoSlug, loadTree, type RepoTree } from "@/lib/ide/repoSource";

interface Props {
  projectId: string;
  activeFile: string;
  onOpenFile: (id: WorkspaceFileId) => void;
}

interface Directory {
  folders: Map<string, Directory>;
  files: string[];
}

function directory(): Directory {
  return { folders: new Map(), files: [] };
}

function group(tree: RepoTree | undefined, query: string) {
  const root = directory();
  let count = 0;
  for (const { path } of tree?.files ?? []) {
    const parts = path.split("/");
    const name = parts.pop()!;
    if (!name.toLowerCase().includes(query)) continue;
    count++;
    let current = root;
    for (const part of parts) {
      if (!current.folders.has(part)) current.folders.set(part, directory());
      current = current.folders.get(part)!;
    }
    current.files.push(name);
  }
  return { root, count };
}

const row = "flex w-full items-center gap-1.5 py-1 pr-2 text-left hover:bg-white/5";

function Entries({ node, prefix, filtering, ...props }: Props & {
  node: Directory;
  prefix: string;
  filtering: boolean;
}) {
  const [expanded, setExpanded] = useState(new Set<string>());
  const indent = 8 + Math.min(prefix.split("/").length, 7) * 12;
  return <>
    {Array.from(node.folders, ([name, child]) => {
      const open = filtering ? !expanded.has(name) : expanded.has(name);
      const Arrow = open ? ChevronDown : ChevronRight;
      const Icon = open ? FolderOpen : Folder;
      return <div key={name}>
        <button type="button" aria-expanded={open} className={row} style={{ paddingLeft: indent }}
          onClick={() => {
            const next = new Set(expanded);
            if (!next.delete(name)) next.add(name);
            setExpanded(next);
          }}>
          <Arrow size={12} className="shrink-0" />
          <Icon size={14} className="shrink-0 text-sky-400" />
          <span className="truncate" title={name}>{name}</span>
        </button>
        {open && <Entries {...props} node={child} prefix={prefix + name + "/"} filtering={filtering} />}
      </div>;
    })}
    {node.files.map(name => {
      const id: WorkspaceFileId = `source:${props.projectId}/${prefix}${name}`;
      const active = props.activeFile === id;
      return <button key={name} type="button" title={prefix + name} aria-current={active ? "page" : undefined}
        className={row + (active ? " bg-sky-400/10 text-sky-400" : "")}
        style={{ paddingLeft: indent + 18 }} onClick={() => props.onOpenFile(id)}>
        <FileText size={13} className="shrink-0" /><span className="truncate">{name}</span>
      </button>;
    })}
  </>;
}

function Contents(props: Props) {
  const [tree, setTree] = useState<RepoTree>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const { root, count } = useMemo(() => group(tree, query), [tree, query]);

  useEffect(() => {
    let current = true;
    loadTree(props.projectId).then(
      value => { if (current) setTree(value); },
      reason => { if (current) setError(String(reason.message ?? reason)); },
    );
    return () => { current = false; };
  }, [props.projectId, attempt]);

  if (error) return <div role="alert" className="px-4 py-2">{error}{" "}
    <button type="button" className="text-sky-400" onClick={() => {
      setError("");
      setAttempt(attempt + 1);
    }}>Retry</button>
  </div>;
  if (!tree) return <p role="status" className="px-4 py-2">Loading files...</p>;
  return <>
    <div className="flex items-center gap-2 px-3 py-1">
      <input type="search" aria-label="Filter filenames" placeholder="Filter filenames"
        className="min-w-0 flex-1 rounded border border-white/8 bg-[#0b0f17] px-2 py-1"
        value={filter} onChange={e => setFilter(e.target.value)} />
      <span className="text-slate-400">{count} {count === 1 ? "file" : "files"}</span>
    </div>
    {tree.truncated && <p className="px-3 py-1">GitHub returned a partial tree.</p>}
    <Entries key={query ? "filtered" : "all"} {...props} node={root} prefix="" filtering={!!query} />
  </>;
}

export function SourceExplorer(props: Props) {
  const [open, setOpen] = useState(false);
  if (!getRepoSlug(props.projectId)) return null;
  const Arrow = open ? ChevronDown : ChevronRight;
  return <div className="border-t border-white/8 py-1 font-mono text-xs text-slate-300">
    <button type="button" className={row + " pl-3"} aria-expanded={open} onClick={() => setOpen(!open)}>
      <Arrow size={13} /><Folder size={14} className="text-sky-400" />{`${props.projectId}/source`}
    </button>
    {open && <Contents key={props.projectId} {...props} />}
  </div>;
}
