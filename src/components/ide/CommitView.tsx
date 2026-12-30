import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { loadCommit, parseCommitId, type CommitDetail, type CommitFile } from "@/lib/ide/repoSource";

function Changes({ additions, deletions }: Pick<CommitFile, "additions" | "deletions">) {
  return <span className="whitespace-nowrap">
    <span className="text-emerald-400">+{additions}</span>{" "}
    <span className="text-rose-400">-{deletions}</span>
  </span>;
}

function Diff({ patch }: { patch: string }) {
  let oldLine = 0;
  let newLine = 0;
  const rows = [];
  for (const [index, line] of patch.split("\n").entries()) {
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk) {
      oldLine = Number(hunk[1]);
      newLine = Number(hunk[2]);
    }
    const add = line.startsWith("+");
    const remove = line.startsWith("-");
    const context = line.startsWith(" ");
    const before = remove || context ? oldLine++ : "";
    const after = add || context ? newLine++ : "";
    const color = add ? "bg-emerald-400/10 text-emerald-400"
      : remove ? "bg-rose-400/10 text-rose-400" : hunk ? "bg-sky-400/10 text-sky-400" : "";
    rows.push(<div key={index} className={color}>
      <span className="inline-block w-12 select-none pr-2 text-right text-slate-500">{before}</span>
      <span className="mr-2 inline-block w-12 select-none border-r border-white/8 pr-2 text-right text-slate-500">{after}</span>
      {line}
    </div>);
  }
  return <div className="overflow-x-auto"><div className="w-max min-w-full whitespace-pre leading-5">{rows}</div></div>;
}

function FileDiff({ file, initial }: { file: CommitFile; initial: boolean }) {
  const [open, setOpen] = useState(initial);
  const Arrow = open ? ChevronDown : ChevronRight;
  return <section className="border-b border-white/8">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-white/5">
      <Arrow size={14} className="shrink-0" />
      <span className="min-w-0 flex-1 break-all">{file.filename}</span>
      <span className="text-slate-400">{file.status}</span>
      <Changes {...file} />
    </button>
    {open && (file.patch ? <Diff patch={file.patch} /> : <p className="px-4 py-2 text-slate-400">Patch not available</p>)}
  </section>;
}

function Commit({ projectId, sha }: { projectId: string; sha: string }) {
  const [detail, setDetail] = useState<CommitDetail>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    loadCommit(projectId, sha).then(
      value => { if (current) setDetail(value); },
      reason => { if (current) setError(String(reason.message ?? reason)); },
    );
    return () => { current = false; };
  }, [projectId, sha, attempt]);
  if (error) return <div role="alert" className="p-4">{error}{" "}
    <button type="button" className="text-sky-400" onClick={() => {
      setError("");
      setAttempt(attempt + 1);
    }}>Retry</button>
  </div>;
  if (!detail) return <p role="status" className="p-4">Loading commit...</p>;
  const totals = detail.files.reduce((sum, file) => ({
    additions: sum.additions + file.additions,
    deletions: sum.deletions + file.deletions,
  }), { additions: 0, deletions: 0 });
  return <>
    <header className="max-h-[45%] shrink-0 space-y-2 overflow-y-auto border-b border-white/8 p-4">
      <p className="whitespace-pre-wrap break-words text-slate-200">{detail.message}</p>
      <div className="flex flex-wrap items-center gap-3 text-slate-400">
        <span>{detail.author}</span>
        {detail.date && <time dateTime={detail.date}>{new Date(detail.date).toLocaleString()}</time>}
        <Changes {...totals} />
        <a href={detail.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sky-400">
          GitHub {detail.sha.slice(0, 7)} <ExternalLink size={13} />
        </a>
      </div>
    </header>
    <div className="min-h-0 flex-1 overflow-y-auto">
      {detail.files.map((file, i) => <FileDiff key={file.filename} file={file} initial={i === 0} />)}
    </div>
  </>;
}

export default function CommitView({ fileId }: { fileId: string }) {
  const commit = parseCommitId(fileId);
  // Keep the scroller below this wrapper: as a direct child of the editor's own scroller,
  // Chrome stops painting the neighbouring 3D panels.
  return <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#0b0f17] font-mono text-xs text-slate-300">
    {commit ? <Commit key={fileId} {...commit} /> : <p role="alert" className="p-4">Invalid commit ID.</p>}
  </div>;
}
