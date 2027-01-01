import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CodeXml, Download, FileCode2, Monitor, RotateCcw, ScanEye, Smartphone, X } from "lucide-react";
import { setDevice, setPlaygroundTool, type BrowserTab } from "@/lib/ide/browserStore";
import { highlight, type TokenKind } from "@/lib/ide/highlight";
import "./browser.css";
import starter from "./index.html?raw";
import inspector from "./lens.js?raw";

// Keep the working copy for this visit, even when the browser tab is closed.
// No server writes or automatic execution of saved scripts on a later visit.
let draft = starter;

// This document has its own policy, so the page's strict one does not apply to it.
const FRAME_URL = "/playground-frame.html";

function preview(source: string) {
  return `<!doctype html><meta charset="utf-8">
<script>${inspector}</script>${source.replace(/^\s*<!doctype html>/i, "")}`;
}

function download() {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([draft], { type: "text/html" }));
  link.download = "index.html";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const tokens = [
  { name: "--accent", label: "Accent" },
  { name: "--paper", label: "Paper" },
  { name: "--ink", label: "Ink" },
  { name: "--radius", label: "Radius", max: 28, step: 1 },
  { name: "--stroke", label: "Stroke", max: 4, step: .1 },
];

type Inspection = Record<"tag" | "color" | "font" | "padding" | "radius", string>;

function TokenLens({ source, inspection, onChange }: {
  source: string;
  inspection: Inspection | null;
  onChange: (next: string, name: string, value: string) => void;
}) {
  const root = source.match(/:root\s*\{[^}]*\}/)?.[0] ?? "";
  return (
    <div className="min-h-0 flex-1 overflow-auto px-4 py-3 text-xs text-slate-300">
      <p className="mb-2 leading-5 text-slate-400">Point at an element or tap it to inspect its CSS.</p>
      {inspection && (
        <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 border-y border-white/10 py-2 font-mono text-[11px]">
          <dt className="text-sky-400">&lt;{inspection.tag}&gt;</dt>
          <dd className="truncate text-right">{inspection.color}</dd>
          <dt>Size / weight</dt><dd className="text-right">{inspection.font}</dd>
          <dt>Padding</dt><dd className="text-right">{inspection.padding}</dd>
          <dt>Radius</dt><dd className="text-right">{inspection.radius}</dd>
        </dl>
      )}
      <p className="mb-1 font-mono text-[11px] text-sky-400">:root</p>
      {tokens.map(({ name, label, max, step }) => {
        const pattern = new RegExp("(" + name + ":\\s*)(#[a-f0-9]{6}|[\\d.]+px)\\s*;", "i");
        const value = root.match(pattern)?.[2];
        if (!value || (max ? !value.endsWith("px") : !value.startsWith("#"))) return null;
        return (
          <label key={name} className="flex items-center justify-between gap-2 py-1.5">
            <span>{label}</span>
            <input
              type={max ? "range" : "color"}
              aria-label={label}
              min={step}
              max={max}
              step={step}
              value={max ? parseFloat(value) : value}
              className={max ? "ml-auto h-5 min-w-0 max-w-24 flex-1 accent-sky-400" : "ml-auto h-6 w-8 cursor-pointer"}
              onChange={(event) => {
                const next = event.target.value + (max ? "px" : "");
                const updated = root.replace(pattern, (_, prefix) => prefix + next + ";");
                onChange(source.replace(root, () => updated), name, next);
              }}
            />
            <span className="w-14 text-right font-mono text-[11px]">{value}</span>
          </label>
        );
      })}
      {!root && <p>Restore the starter styles to edit design tokens here.</p>}
    </div>
  );
}

const colors: Record<TokenKind, string> = {
  tag: "text-sky-400", string: "text-emerald-300", keyword: "text-purple-300",
  type: "text-amber-300", number: "text-amber-300", comment: "text-slate-500",
  function: "text-sky-300", plain: "text-slate-200", punct: "text-slate-400",
};

const HighlightedCode = memo(function HighlightedCode({ source }: { source: string }) {
  if (source.length > 32000) return <span className="text-slate-200">{source}</span>;
  return source.split(/(<style\b[^>]*>[\s\S]*?<\/style>|<script\b[^>]*>[\s\S]*?<\/script>)/i)
    .map((part, i) => {
      const language = /^<script/i.test(part) ? "js" : /^<style/i.test(part) ? "css" : "html";
      const lines = highlight(part, language);
      return <span key={i}>{lines.map((tokens, index) => (
        <span key={index}>
          {index > 0 && "\n"}
          {tokens.map(({ text, kind }, j) => <span key={j} className={colors[kind]}>{text}</span>)}
        </span>
      ))}</span>;
    });
});

function SourceEditor({ source, onChange }: {
  source: string;
  onChange: (source: string) => void;
}) {
  const gutter = useRef<HTMLPreElement>(null);
  const code = useRef<HTMLPreElement>(null);
  return (
    <div className="flex min-h-0 flex-1 bg-[#080b11]/98 font-mono text-xs leading-5">
      <pre ref={gutter} aria-hidden className="overflow-hidden border-r border-white/8 px-2 py-3 text-right text-slate-500">
        {source.split("\n").map((_, i) => i + 1).join("\n")}
      </pre>
      <div className="relative min-w-0 flex-1">
        <pre ref={code} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden p-3 font-mono">
          <HighlightedCode source={source} />{"\n"}
        </pre>
      <textarea
        aria-label="Edit index.html"
        value={source}
        wrap="off"
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => {
          if (gutter.current) gutter.current.scrollTop = event.currentTarget.scrollTop;
          if (code.current) {
            code.current.scrollTop = event.currentTarget.scrollTop;
            code.current.scrollLeft = event.currentTarget.scrollLeft;
          }
        }}
        className="absolute inset-0 h-full w-full resize-none bg-transparent p-3 font-mono text-transparent caret-sky-400 outline-none focus-visible:ring-1 focus-visible:ring-sky-400/50 focus-visible:ring-inset"
      />
      </div>
    </div>
  );
}

export default function Playground({ tab }: { tab: BrowserTab }) {
  const { id, tool } = tab;
  const phone = tab.device === "phone";
  const frame = useRef<HTMLIFrameElement>(null);
  const [source, setSource] = useState(draft);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const pending = useRef<number | undefined>(undefined);

  function edit(next: string) {
    draft = next;
    setSource(next);
    setConfirmReset(false);
    window.clearTimeout(pending.current);
    pending.current = window.setTimeout(() => {
      // A fresh document asks for the source again, so old scripts never linger.
      if (frame.current) frame.current.src = FRAME_URL;
    }, 300);
  }
  useEffect(() => () => window.clearTimeout(pending.current), []);

  useLayoutEffect(() => {
    const onReady = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== "null" ||
          event.data?.type !== "ide:ready") return;
      frame.current?.contentWindow?.postMessage({ type: "ide:render", html: preview(draft) }, "*");
    };
    window.addEventListener("message", onReady);
    return () => window.removeEventListener("message", onReady);
  }, []);

  function editToken(next: string, name: string, value: string) {
    draft = next;
    setSource(next);
    setConfirmReset(false);
    frame.current?.contentWindow?.postMessage({ type: "ide:token", name, value }, "*");
  }

  const inspecting = tool === "lens";
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!inspecting || event.source !== frame.current?.contentWindow ||
          event.origin !== "null" || event.data?.type !== "ide:inspection") return;
      const fields = ["tag", "color", "font", "padding", "radius"] as const;
      if (fields.every((key) => typeof event.data[key] === "string" && event.data[key].length < 100)) {
        setInspection(event.data);
      }
    };
    window.addEventListener("message", onMessage);
    frame.current?.contentWindow?.postMessage({ type: "ide:inspect", enabled: inspecting }, "*");
    return () => window.removeEventListener("message", onMessage);
  }, [inspecting]);

  return (
    <div className="ide-browser flex h-full min-h-0 flex-col bg-[#0b0f17] text-slate-400"
      data-tool={tool} data-phone={phone}>
      <div className="ide-shortcuts flex shrink-0 items-center gap-1 border-b border-white/8 px-2 py-1 font-mono text-[11px]">
        <button type="button" aria-pressed={tool === "source"} onClick={() => setPlaygroundTool(id, tool === "source" ? null : "source")}>
          <CodeXml size={14} className="text-amber-400" /> Edit source
        </button>
        <button type="button" aria-pressed={inspecting} onClick={() => setPlaygroundTool(id, inspecting ? null : "lens")}>
          <ScanEye size={14} className="text-sky-400" /> Token Lens
        </button>
        <span className="ide-hint ml-auto">Local preview · index.html</span>
        <button type="button" title={phone ? "Fit to panel" : "Phone width (390px)"}
          aria-label="Phone width" aria-pressed={phone} onClick={() => setDevice(id, phone ? "fit" : "phone")} className="ide-phone">
          {phone ? <Monitor size={15} /> : <Smartphone size={15} />}
        </button>
      </div>
      <div className="ide-content flex min-h-0 flex-1">
      {tool && (
        <div className="ide-tools flex min-h-0 flex-col border-white/10 bg-[#0a0e16]">
          <div className="flex h-9 shrink-0 items-center gap-1 border-b border-white/8 px-2 font-mono text-[11px]">
            {inspecting ? <ScanEye size={14} className="text-sky-400" /> : <FileCode2 size={14} className="text-amber-400" />}
            <span className="mr-auto text-slate-200">{inspecting ? "Token Lens" : "index.html"}</span>
            {confirmReset ? (
              <>
                <button type="button" className="text-amber-300" onClick={() => edit(starter)}>Reset file</button>
                <button type="button" className="ml-2 text-slate-400" onClick={() => setConfirmReset(false)}>Cancel</button>
              </>
            ) : (
              <>
                <button type="button" title="Reset file" aria-label="Reset file" disabled={source === starter}
                  onClick={() => setConfirmReset(true)}><RotateCcw size={13} /></button>
                <button type="button" title="Download index.html" aria-label="Download index.html" onClick={download}><Download size={13} /></button>
                <button type="button" title="Close tools" aria-label="Close tools" onClick={() => setPlaygroundTool(id, null)}><X size={14} /></button>
              </>
            )}
          </div>
          {inspecting
            ? <TokenLens source={source} inspection={inspection} onChange={editToken} />
            : <SourceEditor source={source} onChange={edit} />}
        </div>
      )}
      <div className="ide-viewport">
        <iframe
          ref={frame}
          title="Workspace index.html"
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          src={FRAME_URL}
          onLoad={() => frame.current?.contentWindow?.postMessage({ type: "ide:inspect", enabled: inspecting }, "*")}
        />
      </div>
      </div>
    </div>
  );
}
