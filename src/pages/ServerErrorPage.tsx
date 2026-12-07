import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { Terminal, AnimatedSpan } from "@/components/ui/terminal";
import { ErrorPageLayout } from "@/components/ErrorPageLayout";
import { MotionProvider } from "@/lib/motion";
import { useFormattedTimestamp } from "@/hooks/useFormattedTimestamp";

function readStoredError() {
  try {
    const stored = sessionStorage.getItem("lastError");
    if (stored) {
      return JSON.parse(stored) as { message?: string; stack?: string };
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export default function ServerErrorPage() {
  const [searchParams] = useSearchParams();
  const timestamp = useFormattedTimestamp();

  const { errorMessage, errorStack } = useMemo(() => {
    const stored = readStoredError();
    return {
      errorMessage:
        searchParams.get("message") ||
        stored.message ||
        "Unhandled exception in application handler",
      errorStack: searchParams.get("stack") || stored.stack || "",
    };
  }, [searchParams]);

  return (
    <MotionProvider>
      <ErrorPageLayout
      pageTitle="500 - Internal Server Error | Hetul Mistry"
      badge="Application Error"
      code="500"
      headline="Internal Server Error"
      description="Something went wrong on the server or in the client runtime. Try reloading the page."
      terminal={
        <Terminal
          className="max-w-none border-white/10 bg-dark-900/80"
          startOnView={false}
          title="server.log"
        >
          <AnimatedSpan delay={0}>
            <span className="font-mono text-xs text-slate-300">
              <span className="text-sky-400">$ </span>
              FATAL ERROR
            </span>
          </AnimatedSpan>
          <AnimatedSpan delay={250}>
            <span className="font-mono text-xs text-slate-400">
              <span className="text-sky-400">timestamp: </span>
              {timestamp}
            </span>
          </AnimatedSpan>
          <AnimatedSpan delay={450}>
            <span className="font-mono text-xs text-red-400">
              ✗ {errorMessage}
            </span>
          </AnimatedSpan>
          {errorStack && (
            <AnimatedSpan delay={650}>
              <span className="my-1 block max-w-full overflow-x-auto whitespace-pre border-y border-white/8 py-1.5 font-mono text-[11px] text-slate-500">
                {errorStack.split("\n").slice(0, 3).join("\n")}
              </span>
            </AnimatedSpan>
          )}
          <AnimatedSpan delay={800}>
            <div className="my-2 h-px bg-white/8" />
          </AnimatedSpan>
          <AnimatedSpan delay={900}>
            <div className="flex flex-wrap gap-2 font-mono text-xs">
              <a
                href="/"
                className="rounded border border-white/10 bg-white/4 px-2.5 py-1 text-slate-300 transition hover:text-white"
              >
                Go Home
              </a>
              <a
                href="/#contact"
                className="rounded border border-white/10 bg-white/4 px-2.5 py-1 text-slate-300 transition hover:text-white"
              >
                Contact
              </a>
            </div>
          </AnimatedSpan>
        </Terminal>
      }
      actions={
        <>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
          >
            <RotateCcw size={15} />
            Try Again
          </button>
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/8"
          >
            Go Home
          </a>
        </>
      }
    />
    </MotionProvider>
  );
}
