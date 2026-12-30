import { useState } from "react";
import { ExternalLink, ImageIcon } from "lucide-react";
import type { PageInfo, ReaderBlock, ReaderSpan } from "@/lib/ide/browserApi";

function Spans({
  spans,
  onNavigate,
}: {
  spans: ReaderSpan[];
  onNavigate: (url: string) => void;
}) {
  return spans.map((span, i) => {
    let node: React.ReactNode = span.text;
    if (span.code) {
      node = (
        <code className="rounded bg-white/8 px-1 py-0.5 font-mono text-[0.9em]">{node}</code>
      );
    }
    if (span.bold) node = <strong className="font-semibold text-white">{node}</strong>;
    const href = span.href;
    if (href) {
      return (
        <a
          key={i}
          href={href}
          title={href}
          rel="noreferrer"
          onClick={(e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return;
            e.preventDefault();
            onNavigate(href);
          }}
          className="text-sky-300 underline decoration-sky-400/35 underline-offset-2 hover:decoration-sky-300"
        >
          {node}
        </a>
      );
    }
    return <span key={i}>{node}</span>;
  });
}

function Block({
  block,
  showImages,
  onNavigate,
}: {
  block: ReaderBlock;
  showImages: boolean;
  onNavigate: (url: string) => void;
}) {
  switch (block.type) {
    case "heading": {
      const Tag = block.level <= 2 ? "h3" : "h4";
      return (
        <Tag
          className={`font-display font-semibold text-white ${
            block.level <= 2 ? "mt-7 text-lg" : "mt-5 text-base"
          }`}
        >
          <Spans spans={block.spans} onNavigate={onNavigate} />
        </Tag>
      );
    }
    case "item":
      return (
        <div className="mt-1.5 flex gap-2.5 pl-2">
          <span aria-hidden className="mt-[0.7em] h-1 w-1 shrink-0 rounded-full bg-slate-500" />
          <div className="min-w-0">
            <Spans spans={block.spans} onNavigate={onNavigate} />
          </div>
        </div>
      );
    case "quote":
      return (
        <blockquote className="mt-4 rounded bg-white/4 px-4 py-2.5 text-slate-400">
          <Spans spans={block.spans} onNavigate={onNavigate} />
        </blockquote>
      );
    case "code":
      return (
        <pre className="mt-4 overflow-x-auto rounded-md border border-white/8 bg-dark-950/60 p-3 font-mono text-xs leading-5 text-slate-300">
          {block.text}
        </pre>
      );
    case "image":
      return showImages ? (
        <img
          src={block.src}
          alt={block.alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="mt-4 max-h-96 max-w-full rounded-md border border-white/8"
        />
      ) : null;
    default:
      return (
        <p className="mt-3">
          <Spans spans={block.spans} onNavigate={onNavigate} />
        </p>
      );
  }
}

/** Readable, navigable version of a page that refuses to be embedded. */
export function ReaderView({
  page,
  screenshot,
  onNavigate,
}: {
  page: PageInfo;
  screenshot?: string;
  onNavigate: (url: string) => void;
}) {
  // Remote images would reveal the visitor to third parties, so they ask first.
  const [showImages, setShowImages] = useState(false);
  const host = new URL(page.url).hostname;
  const botCheck = [403, 429, 503].includes(page.status) && page.blocks.length === 0;
  const imageCount = page.blocks.filter((b) => b.type === "image").length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/8 bg-white/2 px-4 py-1.5 text-xs text-slate-400">
        <span>
          {page.frameable
            ? `Text from ${host}`
            : `${host} does not allow embedding, so this is a text version`}
        </span>
        <span className="ml-auto flex items-center gap-4">
          {imageCount > 0 && !showImages && (
            <button
              type="button"
              onClick={() => setShowImages(true)}
              className="inline-flex items-center gap-1.5 text-sky-300 hover:text-white"
            >
              <ImageIcon size={12} /> Load {imageCount} {imageCount === 1 ? "image" : "images"}
            </button>
          )}
          <a
            href={page.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sky-300 hover:text-white"
          >
            Open original <ExternalLink size={12} />
          </a>
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <article className="mx-auto max-w-2xl break-words px-6 py-6 text-sm leading-7 text-slate-300">
          {screenshot && (
            <img
              src={screenshot}
              alt={`Screenshot of ${page.title}`}
              className="mb-6 w-full rounded-md border border-white/10"
            />
          )}
          <h2 className="font-display text-2xl font-semibold leading-tight text-white">
            {botCheck ? host : page.title}
          </h2>
          {page.status >= 400 && !botCheck && (
            <p className="mt-2 text-amber-300">The site answered with status {page.status}.</p>
          )}
          {page.blocks.length === 0 && (
            <p className="mt-3 text-slate-400">
              {botCheck
                ? "This site checks that visitors are human before showing anything. Open the original to read it."
                : page.description ||
                  "This page builds itself with scripts, so there is no text to show here."}
            </p>
          )}
          {page.blocks.map((block, i) => (
            <Block key={i} block={block} showImages={showImages} onNavigate={onNavigate} />
          ))}
          {page.truncated && (
            <p className="mt-6 border-t border-white/8 pt-4 text-slate-400">
              This page is long. Open the original for the rest.
            </p>
          )}
        </article>
      </div>
    </div>
  );
}
