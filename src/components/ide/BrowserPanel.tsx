import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CodeXml,
  ExternalLink,
  Globe,
  History,
  Home,
  Info,
  Loader2,
  Maximize,
  Minimize,
  Monitor,
  Plus,
  RotateCw,
  ScanEye,
  ShieldCheck,
  Search,
  Smartphone,
  Star,
  Tablet,
  X,
} from "lucide-react";
import { portfolioData } from "@/data/portfolioData";
import {
  browserPolicy,
  InspectorUnavailable,
  inspectPage,
  type PageInfo,
} from "@/lib/ide/browserApi";
import {
  closeTab,
  currentEntry,
  getBrowserState,
  go,
  MAX_TABS,
  navigate,
  openPlayground,
  openTab,
  parseInternal,
  reload,
  selectTab,
  setDevice,
  setExpanded,
  setMode,
  setTitle,
  START_URL,
  toggleBookmark,
  useBrowserState,
  type BrowserTab,
  type DeviceId,
} from "@/lib/ide/browserStore";
import { needsStream, requireStream, useRemoteBrowser } from "@/lib/ide/remoteBrowser";
import { findEgg } from "@/lib/eggs";
import { ReaderView } from "./ReaderView";
import { RemotePage } from "./RemotePage";
import Playground from "../browser/Playground";

const projects = portfolioData.projectsSection.categories.flatMap((c) => c.projects);

const DEVICES: { id: DeviceId; label: string; width: number; icon: typeof Monitor }[] = [
  { id: "phone", label: "Phone, 390 px", width: 390, icon: Smartphone },
  { id: "tablet", label: "Tablet, 820 px", width: 820, icon: Tablet },
  { id: "desktop", label: "Desktop, 1280 px", width: 1280, icon: Monitor },
];

const bareHost = (host: string) => host.replace(/^www\./, "").toLowerCase();

/** The portfolio must not load inside itself. */
function isThisSite(url: string): boolean {
  try {
    const host = bareHost(new URL(url).hostname);
    return (
      host === bareHost(window.location.hostname) ||
      host === bareHost(new URL(portfolioData.personal.website).hostname)
    );
  } catch {
    return false;
  }
}

const sameAddress = (a: string, b: string) => a.replace(/\/$/, "") === b.replace(/\/$/, "");

/** True once the floating panels have docked (always true in the 2D layout). */
function useIdeDocked(): boolean {
  const [docked, setDocked] = useState(
    () => document.querySelector('[data-hero-overlay="true"]') === null,
  );
  useEffect(() => {
    const on = (e: Event) =>
      setDocked(Boolean((e as CustomEvent<{ docked: boolean }>).detail?.docked));
    window.addEventListener("runtime:ide-docked", on);
    return () => window.removeEventListener("runtime:ide-docked", on);
  }, []);
  return docked;
}

const iconButton =
  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-400 transition hover:bg-white/8 hover:text-white disabled:pointer-events-none disabled:opacity-35";

/* ------------------------------------ chrome --------------------------------- */

function TabStrip({ tabs, activeId }: { tabs: BrowserTab[]; activeId: number }) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = strip.current;
    const active = rail?.querySelector<HTMLElement>('[aria-current="true"]')?.parentElement;
    if (!rail || !active) return;
    if (active.offsetLeft < rail.scrollLeft) rail.scrollLeft = active.offsetLeft;
    else if (active.offsetLeft + active.offsetWidth > rail.scrollLeft + rail.clientWidth) {
      rail.scrollLeft = active.offsetLeft + active.offsetWidth - rail.clientWidth;
    }
  }, [activeId]);
  return (
    <div
      ref={strip}
      role="group"
      aria-label="Browser tabs"
      onDoubleClick={() => setExpanded(!getBrowserState().expanded)}
      className="scrollbar-none relative flex h-8 min-w-0 flex-1 items-center gap-1 overflow-x-auto px-2"
    >
      {tabs.map((tab) => {
        const { title } = currentEntry(tab);
        const active = tab.id === activeId;
        return (
          <div
            key={tab.id}
            className={`flex h-6 min-w-0 max-w-[180px] shrink-0 items-center rounded font-mono text-[11px] ${
              active ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/4"
            }`}
          >
            <button
              type="button"
              aria-current={active ? "true" : undefined}
              onClick={() => selectTab(tab.id)}
              title={title}
              className="flex min-w-0 items-center gap-1.5 py-1 pl-2 pr-1"
            >
              <Globe size={11} className="shrink-0 text-sky-400" />
              <span className="truncate">{title}</span>
            </button>
            <button
              type="button"
              onClick={() => closeTab(tab.id)}
              aria-label={`Close browser tab ${title}`}
              className="mr-1 rounded p-0.5 text-slate-500 hover:bg-white/10 hover:text-white"
            >
              <X size={11} />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => openTab()}
        disabled={tabs.length >= MAX_TABS}
        aria-label="New browser tab"
        title={tabs.length >= MAX_TABS ? `Up to ${MAX_TABS} tabs` : "New tab"}
        className="rounded p-1 text-slate-400 hover:bg-white/8 hover:text-white disabled:opacity-35"
      >
        <Plus size={13} />
      </button>
    </div>
  );
}

function AddressBar({ tab, suggestions }: { tab: BrowserTab; suggestions: string[] }) {
  const { url } = currentEntry(tab);
  const shown = url === START_URL ? "" : url;
  const [draft, setDraft] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-2 rounded border border-white/10 bg-dark-950/75 px-2.5 focus-within:border-sky-400/50 @max-md:order-first @max-md:basis-full"
      onSubmit={(e) => {
        e.preventDefault();
        navigate(draft ?? shown, tab.id);
        setDraft(null);
        inputRef.current?.blur();
      }}
    >
      <Search size={12} className="shrink-0 text-slate-500" />
      <input
        ref={inputRef}
        value={draft ?? shown}
        list="ide-browser-suggestions"
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        enterKeyHint="go"
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          setDraft(null);
          e.currentTarget.blur();
        }}
        placeholder="Type a project name or its address"
        aria-label="Browser address"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="none"
        className="h-7 min-w-0 flex-1 bg-transparent font-mono text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none"
      />
      <datalist id="ide-browser-suggestions">
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <button type="submit" title="Go" aria-label="Go" className="text-slate-400 hover:text-sky-300">
        <ArrowRight size={13} />
      </button>
    </form>
  );
}

function Toolbar({
  tab,
  bookmarked,
  suggestions,
}: {
  tab: BrowserTab;
  bookmarked: boolean;
  suggestions: string[];
}) {
  const { url, title } = currentEntry(tab);
  const isWeb = !parseInternal(url);

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-white/8 bg-white/2 px-2 py-1.5 @max-md:justify-around @max-md:gap-y-0 @max-md:pb-0.5">
      <button type="button" aria-label="Back" title="Back" disabled={tab.index === 0} onClick={() => go(tab.id, -1)} className={iconButton}>
        <ArrowLeft size={14} />
      </button>
      <button type="button" aria-label="Forward" title="Forward" disabled={tab.index >= tab.entries.length - 1} onClick={() => go(tab.id, 1)} className={iconButton}>
        <ArrowRight size={14} />
      </button>
      <button type="button" aria-label="Reload page" title="Reload" onClick={() => reload(tab.id)} className={iconButton}>
        <RotateCw size={13} />
      </button>
      <button type="button" aria-label="Start page" title="Start page" onClick={() => navigate(START_URL, tab.id)} className={iconButton}>
        <Home size={13} />
      </button>

      <AddressBar key={`${tab.id}:${tab.loadKey}`} tab={tab} suggestions={suggestions} />

      {isWeb && (
        <>
          <button
            type="button"
            aria-pressed={bookmarked}
            aria-label="Bookmark this page"
            title={bookmarked ? "Remove bookmark" : "Bookmark"}
            onClick={() => toggleBookmark(url, title)}
            className={iconButton}
          >
            <Star size={13} className={bookmarked ? "fill-amber-400 text-amber-400" : ""} />
          </button>
          <button
            type="button"
            aria-pressed={tab.mode === "reader"}
            aria-label="Reader view"
            title="Reader view"
            onClick={() => setMode(tab.id, tab.mode === "reader" ? "auto" : "reader")}
            className={`${iconButton} ${tab.mode === "reader" ? "bg-sky-400/12 text-sky-300" : ""}`}
          >
            <BookOpen size={13} />
          </button>
          <div role="group" aria-label="Viewport size" className="flex items-center @max-xl:hidden">
            {DEVICES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={tab.device === id}
                aria-label={label}
                title={label}
                onClick={() => setDevice(tab.id, tab.device === id ? "fit" : id)}
                className={`${iconButton} ${tab.device === id ? "bg-sky-400/12 text-sky-300" : ""}`}
              >
                <Icon size={13} />
              </button>
            ))}
          </div>
          <a href={url} target="_blank" rel="noreferrer" aria-label="Open in a real tab" title="Open in a real tab" className={iconButton}>
            <ExternalLink size={13} />
          </a>
        </>
      )}
    </div>
  );
}

/* -------------------------------- internal pages ----------------------------- */

function StartPage({ tabId }: { tabId: number }) {
  const { bookmarks } = useBrowserState();
  const remote = useRemoteBrowser();

  return (
    <div className="@container mx-auto max-w-3xl px-4 py-5 sm:px-6">
      <h2 className="font-display text-xl font-semibold text-white">Open one of my projects</h2>
      <p className="mt-1 mb-4 text-sm leading-6 text-slate-400">
        {remote.status === "off"
          ? "They run right here, in the panel."
          : "The real sites, running right here."}
      </p>
      <PlaceList places={PLACES} tabId={tabId} />

      <div className="mt-4 grid gap-5 @xl:grid-cols-2">
        <div className="relative isolate overflow-hidden rounded-lg bg-[#f8f7f2] p-5 text-[#18172a]">
          <svg className="pointer-events-none absolute -top-3 -right-14 -z-10 w-60 -rotate-12" viewBox="-210 -170 420 340" fill="none" stroke="#543de0" strokeWidth="1.6" aria-hidden>
            {Array.from({ length: 56 }, (_, i) => {
              const t = i / 55;
              return <ellipse key={i} rx="101" ry="64" transform={`translate(${(t - .5) * 150} ${48 * Math.sin(t * Math.PI * 2)}) rotate(${82 * (t - .5)})`} />;
            })}
          </svg>
          <div className="font-mono text-[11px] text-[#543de0]">PLAYGROUND</div>
          <h3 className="mt-2 font-display text-2xl leading-6 font-semibold tracking-tight">Form<br />Studies</h3>
          <div className="mt-8 flex flex-wrap gap-2 text-xs font-semibold">
            <button type="button" onClick={() => openPlayground("source")} className="inline-flex items-center gap-1.5 rounded-md bg-[#543de0] px-3 py-2 text-[#fff] hover:bg-[#432ccb]">
              <CodeXml size={14} /> Edit source
            </button>
            <button type="button" onClick={() => openPlayground("lens")} className="inline-flex items-center gap-1.5 rounded-md border border-[#18172a]/20 bg-[#f8f7f2] px-3 py-2 hover:border-[#543de0]">
              <ScanEye size={14} /> Token Lens
            </button>
          </div>
        </div>
        <div className="min-w-0">
      <h3 className="mb-2 font-mono text-xs font-semibold text-slate-400">Bookmarks</h3>
      {bookmarks.length === 0 ? (
        <p className="text-sm text-slate-400">Star a page to keep it here for this session.</p>
      ) : (
        <ul className="grid gap-1">
          {bookmarks.map((b) => (
            <li key={b.url}>
              <button
                type="button"
                onClick={() => navigate(b.url, tabId)}
                className="flex w-full min-w-0 items-center gap-3 rounded-md px-2 py-1.5 text-left transition hover:bg-white/6"
              >
                <Globe size={14} className="shrink-0 text-sky-400" />
                <span className="min-w-0">
                  <span className="block truncate text-sm text-slate-200">{b.title}</span>
                  <span className="block truncate font-mono text-[11px] text-slate-500">
                    {b.url.replace(/^https:\/\//, "")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

        </div>
      </div>
      <button
        type="button"
        onClick={() => navigate("hetul://history", tabId)}
        className="mt-4 inline-flex items-center gap-2 font-mono text-xs text-slate-400 hover:text-sky-300"
      >
        <History size={13} /> Pages visited this session
      </button>
    </div>
  );
}

function HistoryPage({ tabId }: { tabId: number }) {
  const { tabs } = useBrowserState();
  const seen = new Map<string, string>();
  for (const e of tabs.flatMap((t) => t.entries).reverse()) {
    if (parseInternal(e.url)?.page !== "start" && !seen.has(e.url)) seen.set(e.url, e.title);
  }
  seen.delete("hetul://history");

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <h3 className="mb-4 font-display text-lg font-semibold text-white">History</h3>
      {seen.size === 0 && <p className="text-sm text-slate-400">Nothing visited yet.</p>}
      <ul className="divide-y divide-white/6">
        {[...seen].map(([url, title]) => (
          <li key={url}>
            <button type="button" onClick={() => navigate(url, tabId)} className="block w-full py-2 text-left hover:text-sky-300">
              <span className="block truncate text-sm text-slate-200">{title}</span>
              <span className="block truncate font-mono text-[11px] text-slate-500">{url}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Every address of the owner that the browser may open. */
const PLACES = [
  ...projects.flatMap((p) => [
    ...(p.status === "live" && p.demo
      ? [{ title: p.title, url: p.demo, note: p.tagline, words: [p.description, ...p.stack] }]
      : []),
    ...(p.repo
      ? [{ title: `${p.title} source`, url: p.repo, note: "Code, issues and releases on GitHub", words: p.stack }]
      : []),
  ]),
  {
    title: "All repositories",
    url: `${portfolioData.personal.githubProfileUrl}?tab=repositories`,
    note: "Everything public on GitHub",
    words: ["github", "code"],
  },
  { title: "This portfolio", url: portfolioData.personal.website, note: "Yes, inside itself", words: [] },
].filter((p) => browserPolicy.check(p.url) === null);

function PlaceList({ places, tabId }: { places: typeof PLACES; tabId: number }) {
  return (
    <ul className="grid gap-2 @lg:grid-cols-2">
      {places.map((p) => (
        <li key={p.url}>
          <button
            type="button"
            onClick={() => navigate(p.url, tabId)}
            className="flex h-full w-full min-w-0 items-start gap-3 rounded-lg border border-white/8 bg-white/3 px-3 py-2.5 text-left transition hover:border-sky-400/40 hover:bg-white/6"
          >
            <Globe size={15} className="mt-0.5 shrink-0 text-sky-400" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-slate-200">{p.title}</span>
              <span className="block truncate text-xs text-slate-400">{p.note}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function SearchPage({ query, tabId }: { query: string; tabId: number }) {
  if (!query) return <StartPage tabId={tabId} />;
  const needle = query.toLowerCase();
  const found = PLACES.filter((p) =>
    [p.title, p.note, p.url, ...p.words].join(" ").toLowerCase().includes(needle),
  );
  return (
    <div className="@container mx-auto max-w-3xl px-6 py-6">
      <h2 className="mb-4 font-display text-lg font-semibold text-white">
        {found.length > 0 ? `Projects matching "${query}"` : `Nothing here matches "${query}"`}
      </h2>
      {found.length === 0 && (
        <p className="mb-4 text-sm leading-6 text-slate-400">
          This browser opens Hetul's own projects, not the whole web. These are the places to go:
        </p>
      )}
      <PlaceList places={found.length > 0 ? found : PLACES} tabId={tabId} />
    </div>
  );
}

function BlockedPage({ url, reason, tabId }: { url: string; reason: string; tabId: number }) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="@container mx-auto max-w-3xl px-6 py-8">
        <ShieldCheck size={26} className="text-amber-300" />
        <h2 className="mt-3 font-display text-xl font-semibold text-white">Not in this browser</h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">{reason}</p>
        {/^https:\/\//.test(url) && (
          <a href={url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm text-sky-300 hover:underline">
            Open it in a real tab <ExternalLink size={13} />
          </a>
        )}
        <h3 className="mb-3 mt-7 font-mono text-xs font-semibold text-slate-400">What you can open here</h3>
        <PlaceList places={PLACES} tabId={tabId} />
      </div>
    </div>
  );
}

/* ---------------------------------- web pages -------------------------------- */

function LiveFrame({ url, title, device }: { url: string; title: string; device: DeviceId }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  // The frame's own navigations are invisible to us; `load` firing again is the only clue.
  const [loads, setLoads] = useState(0);
  const width = DEVICES.find((d) => d.id === device)?.width;

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale = width && box.w ? Math.min(1, box.w / width) : 1;

  return (
    <div className="flex h-full flex-col">
      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden bg-[#080b11]">
        {loads === 0 && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 font-mono text-xs text-slate-400">
            <Loader2 size={14} className="animate-spin" /> Loading {title}
          </div>
        )}
        <iframe
          src={url}
          title={title}
          onLoad={() => setLoads((n) => n + 1)}
          // "same-origin" here means the site's own origin, which it needs for storage,
          // fonts and module scripts. Our own origin is never framed (isThisSite), and
          // without allow-top-navigation a page cannot take over the portfolio.
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="no-referrer"
          className={`relative border-0 ${loads > 0 ? "bg-[#ffffff]" : ""}`}
          style={
            width
              ? {
                  width,
                  height: box.h / scale || "100%",
                  transform: `scale(${scale})`,
                  transformOrigin: "0 0",
                  marginLeft: Math.max(0, (box.w - width * scale) / 2),
                }
              : { width: "100%", height: "100%", display: "block" }
          }
        />
      </div>
      {(width || loads > 1) && (
        <p className="shrink-0 border-t border-white/6 px-3 py-1 font-mono text-[10px] text-slate-400">
          {width ? `${width} px wide at ${Math.round(scale * 100)}%` : ""}
          {width && loads > 1 ? " · " : ""}
          {loads > 1
            ? "You followed links inside this page. Sites keep that private, so the address bar still shows where you started."
            : ""}
        </p>
      )}
    </div>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="font-display text-lg font-semibold text-white">{title}</p>
      <div className="text-sm leading-6 text-slate-400">{children}</div>
    </div>
  );
}

type PageState =
  | { status: "loading" }
  | { status: "ready"; page: PageInfo }
  /** Nothing could check the page, so load it directly and say so. */
  | { status: "unchecked" }
  | { status: "error"; message: string };

function WebPage({ tab }: { tab: BrowserTab }) {
  const { url, title } = currentEntry(tab);
  const own = isThisSite(url);
  const tabId = tab.id;
  const [state, setState] = useState<PageState>({ status: "loading" });

  useEffect(() => {
    if (own) return;
    const controller = new AbortController();
    inspectPage(url, controller.signal)
      .then((page) => {
        setTitle(tabId, url, page.title);
        if (!page.frameable) requireStream(url);
        setState({ status: "ready", page });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof InspectorUnavailable) setState({ status: "unchecked" });
        else {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : "That page could not be opened.",
          });
        }
      });
    return () => controller.abort();
  }, [own, tabId, url]);

  if (own || (state.status === "ready" && isThisSite(state.page.url))) {
    return (
      <Message title="You are already here">
        This is the site you are using right now, so it will not open inside itself.
      </Message>
    );
  }
  if (state.status === "loading") {
    return (
      <div role="status" className="flex h-full items-center justify-center gap-2 font-mono text-xs text-slate-400">
        <Loader2 size={14} className="animate-spin" /> Opening {title}
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <Message title="This page did not open">
        <p>{state.message}</p>
        <button
          type="button"
          onClick={() => reload(tabId)}
          className="mt-4 rounded-md border border-white/10 bg-white/4 px-4 py-2 font-semibold text-white hover:bg-white/8"
        >
          Try again
        </button>
      </Message>
    );
  }
  if (state.status === "unchecked") {
    return (
      <div className="flex h-full flex-col">
        <p className="flex shrink-0 items-center gap-2 border-b border-white/6 px-3 py-1.5 text-xs text-slate-400">
          <Info size={12} className="shrink-0 text-amber-300" />
          Reader view is offline. If this stays blank, the site does not allow embedding.
        </p>
        <div className="min-h-0 flex-1">
          <LiveFrame url={url} title={title} device={tab.device} />
        </div>
      </div>
    );
  }

  const { page } = state;
  if (page.frameable && tab.mode !== "reader") {
    return <LiveFrame url={page.url} title={page.title} device={tab.device} />;
  }
  const project = projects.find((p) => p.demo && sameAddress(p.demo, url));
  return (
    <ReaderView
      page={page}
      screenshot={project?.previewImage}
      onNavigate={(next) => navigate(next, tabId)}
    />
  );
}

/**
 * Sites open in a plain frame, which is instant and needs no server. Only one
 * that refuses to be embedded runs in streamed Chromium, when that is around.
 */
function useStreamed(tab: BrowserTab): boolean {
  const { status, reason, hosts } = useRemoteBrowser();
  const unavailable = status === "off" || (status === "ended" && reason === "busy");
  const { url } = currentEntry(tab);
  return (
    !unavailable &&
    tab.mode !== "reader" &&
    !parseInternal(url) &&
    browserPolicy.check(url) === null &&
    needsStream(hosts, url)
  );
}

function TabContent({ tab, streamed }: { tab: BrowserTab; streamed: boolean }) {
  const { url } = currentEntry(tab);
  const internal = parseInternal(url);
  if (!internal) {
    const reason = browserPolicy.check(url);
    if (reason) return <BlockedPage url={url} reason={reason} tabId={tab.id} />;
  }
  if (!internal) return streamed ? <RemotePage tab={tab} /> : <WebPage tab={tab} />;
  if (internal.page === "invalid") {
    return <Message title="Check the address">Enter an HTTPS address without a username or password, or try a search.</Message>;
  }
  if (internal.page === "playground") return <Playground tab={tab} />;

  return (
    <div className="h-full overflow-y-auto">
      {internal.page === "search" ? (
        <SearchPage query={internal.query} tabId={tab.id} />
      ) : internal.page === "history" ? (
        <HistoryPage tabId={tab.id} />
      ) : (
        <StartPage tabId={tab.id} />
      )}
    </div>
  );
}

function TabSlot({ tab, active }: { tab: BrowserTab; active: boolean }) {
  const streamed = useStreamed(tab);
  // A streamed page lives on the server, so only the visible one is drawn.
  const key = streamed ? "stream" : `${tab.loadKey}:${currentEntry(tab).url}`;
  return (
    <div hidden={!active} className="h-full">
      {(active || !streamed) && <TabContent key={key} tab={tab} streamed={streamed} />}
    </div>
  );
}

/** The browser inside the IDE, or in a large window when expanded. */
export default function BrowserPanel() {
  const { expanded } = useBrowserState();
  useEffect(() => {
    if (!expanded) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded]);
  if (!expanded) return <Browser />;
  return (
    <>
      <Message title="The browser is in its own window">
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="mt-2 rounded-md border border-white/10 bg-white/4 px-4 py-2 font-semibold text-white hover:bg-white/8"
        >
          Bring it back
        </button>
      </Message>
      {createPortal(
        <div
          className="ide-window-backdrop"
          onPointerDown={(e) => e.target === e.currentTarget && setExpanded(false)}
        >
          <div role="dialog" aria-modal="true" aria-label="Browser window" className="ide-window">
            <Browser />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

function Browser() {
  const { expanded, tabs, activeId, bookmarks } = useBrowserState();
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const docked = useIdeDocked();
  // Load a tab the first time it is shown while docked, then keep it alive.
  const [awake, setAwake] = useState<ReadonlySet<number>>(() => new Set());
  if (docked && !awake.has(active.id)) setAwake(new Set([...awake, active.id]));

  const activeUrl = currentEntry(active).url;
  const inside = isThisSite(activeUrl);
  useEffect(() => {
    if (inside) findEgg("inception");
  }, [inside]);
  const suggestions = [
    ...new Set([
      ...bookmarks.map((b) => b.url),
      ...tabs.flatMap((t) => t.entries.map((e) => e.url)).filter((u) => !parseInternal(u)),
    ]),
  ];

  return (
    <div role="region" aria-label="IDE browser" className="@container flex h-full flex-col bg-[#0b0f17]">
      <div className="flex shrink-0 items-center border-b border-white/6 bg-[#080b11]/85 pr-2">
        <TabStrip tabs={tabs} activeId={active.id} />
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          title={expanded ? "Back into the IDE (Esc)" : "Open in a large window"}
          className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded border border-white/10 bg-white/4 px-2 font-mono text-[11px] text-slate-300 hover:border-sky-400/40 hover:text-white"
        >
          {expanded ? <Minimize size={12} /> : <Maximize size={12} />}
          {expanded ? "Dock" : "Expand"}
        </button>
      </div>
      <Toolbar
        tab={active}
        bookmarked={bookmarks.some((b) => b.url === activeUrl)}
        suggestions={suggestions}
      />
      <div className="min-h-0 flex-1">
        {tabs
          .filter((t) => awake.has(t.id))
          .map((t) => (
            <TabSlot key={t.id} tab={t} active={t.id === active.id} />
          ))}
      </div>
    </div>
  );
}

