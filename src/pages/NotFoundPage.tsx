import { lazy, Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { ErrorPageLayout } from "@/components/ErrorPageLayout";
import { DotField } from "@/components/ui/dot-field";

const EggLayer = lazy(() => import("@/components/eggs/EggLayer"));

export default function NotFoundPage() {
  const navigate = useNavigate();
  const { state, pathname } = useLocation();
  // The catch-all route passes along the address that was asked for.
  const asked = (state as { from?: string } | null)?.from ?? pathname;

  return (
    <>
      <ErrorPageLayout
        code="404"
        headline="Route not found"
        description="There is no page at this address. It may have moved, or the link may have a typo."
        command={`cd ~${asked}`}
        logName="request.log"
        log={[
          { text: `GET ${asked}`, tone: "command" },
          { text: "404 Not Found", tone: "error" },
        ]}
        actions={
          <>
            <a href="/" className="key key-primary h-12 px-6 text-base font-semibold">
              Go home
            </a>
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
              className="key h-12 px-6 text-base font-semibold"
            >
              <ArrowLeft size={16} aria-hidden /> Go back
            </button>
          </>
        }
        backdrop={<DotField />}
      />
      <Suspense fallback={null}>
        <EggLayer />
      </Suspense>
    </>
  );
}
