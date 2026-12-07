import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Terminal, AnimatedSpan } from "@/components/ui/terminal";
import { ErrorPageLayout } from "@/components/ErrorPageLayout";
import { MotionProvider } from "@/lib/motion";
import { useFormattedTimestamp } from "@/hooks/useFormattedTimestamp";

export default function NotFoundPage() {
  const navigate = useNavigate();
  const timestamp = useFormattedTimestamp();

  const goBackOrHome = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/");
  };

  return (
    <MotionProvider>
      <ErrorPageLayout
      pageTitle="404 - Page Not Found | Hetul Mistry"
      badge="Route Error"
      code="404"
      headline="Route Not Found"
      description="The page you're looking for doesn't exist, may have been moved, or never existed."
      terminal={
        <Terminal
          className="max-w-none border-white/10 bg-dark-900/80"
          startOnView={false}
          title="request.log"
        >
          <AnimatedSpan delay={0}>
            <span className="font-mono text-xs text-slate-300">
              <span className="text-sky-400">$ </span>
              GET{" "}
              <span className="text-white">{window.location.pathname}</span>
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
              404 Not Found — resource could not be resolved
            </span>
          </AnimatedSpan>
          <AnimatedSpan delay={650}>
            <div className="my-2 h-px bg-white/8" />
          </AnimatedSpan>
          <AnimatedSpan delay={750}>
            <div className="flex flex-wrap gap-2 font-mono text-xs">
              <a
                href="/#projects"
                className="rounded border border-white/10 bg-white/4 px-2.5 py-1 text-slate-300 transition hover:text-white"
              >
                /#projects
              </a>
              <a
                href="/#about"
                className="rounded border border-white/10 bg-white/4 px-2.5 py-1 text-slate-300 transition hover:text-white"
              >
                /#about
              </a>
              <a
                href="/#contact"
                className="rounded border border-white/10 bg-white/4 px-2.5 py-1 text-slate-300 transition hover:text-white"
              >
                /#contact
              </a>
            </div>
          </AnimatedSpan>
        </Terminal>
      }
      actions={
        <>
          <button
            type="button"
            onClick={goBackOrHome}
            className="inline-flex items-center gap-2 rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
          >
            <ArrowLeft size={15} />
            Go Back
          </button>
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/8"
          >
            Go Home
          </a>
          <a
            href="/#projects"
            className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/8"
          >
            Explore Projects
          </a>
        </>
      }
    />
    </MotionProvider>
  );
}
