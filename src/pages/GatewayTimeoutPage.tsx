import { useSearchParams } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { Terminal, AnimatedSpan } from "@/components/ui/terminal";
import { ErrorPageLayout } from "@/components/ErrorPageLayout";
import { MotionProvider } from "@/lib/motion";
import { useFormattedTimestamp } from "@/hooks/useFormattedTimestamp";

export default function GatewayTimeoutPage() {
  const [searchParams] = useSearchParams();
  const timestamp = useFormattedTimestamp();

  const service = searchParams.get("service") || "API Gateway";
  const path = searchParams.get("path") || "/api/v1/upstream";
  const errorMessage =
    searchParams.get("message") ||
    "Gateway timeout: upstream server unresponsive";

  return (
    <MotionProvider>
      <ErrorPageLayout
      pageTitle="504 - Gateway Timeout | Hetul Mistry"
      badge="Network Timeout"
      code="504"
      headline="Gateway Timeout"
      description="The upstream server took too long to respond. Please check your connection and try again."
      terminal={
        <Terminal
          className="max-w-none border-white/10 bg-dark-900/80"
          startOnView={false}
          title="gateway.log"
        >
          <AnimatedSpan delay={0}>
            <span className="font-mono text-xs text-slate-300">
              <span className="text-sky-400">$ </span>
              curl -I "{service}
              {path}" --connect-timeout 30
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
          <AnimatedSpan delay={650}>
            <span className="font-mono text-xs text-amber-300">
              ⚠ Request exceeded 30 second limit
            </span>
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
