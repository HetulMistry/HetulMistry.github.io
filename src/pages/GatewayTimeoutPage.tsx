import { RotateCcw } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { ErrorPageLayout } from "@/components/ErrorPageLayout";
import { DotField } from "@/components/ui/dot-field";

export default function GatewayTimeoutPage() {
  const [searchParams] = useSearchParams();
  const service = searchParams.get("service") || "API Gateway";
  const path = searchParams.get("path") || "/api";
  const message = searchParams.get("message") || "The server did not answer in time";

  return (
    <ErrorPageLayout
      code="504"
      headline="Gateway timeout"
      description="The server took too long to answer. Check your connection, then try again in a moment."
      command={`curl ${path}`}
      logName="gateway.log"
      log={[
        { text: `curl "${service}${path}"`, tone: "command" },
        { text: "504 Gateway Timeout", tone: "error" },
        { text: message, tone: "warn" },
      ]}
      actions={
        <>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="key key-primary h-12 px-6 text-base font-semibold"
          >
            <RotateCcw size={16} aria-hidden /> Try again
          </button>
          <a href="/" className="key h-12 px-6 text-base font-semibold">
            Go home
          </a>
        </>
      }
      backdrop={<DotField />}
    />
  );
}
