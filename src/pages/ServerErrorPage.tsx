import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { ErrorPageLayout, type LogLine } from "@/components/ErrorPageLayout";

interface StoredError {
  message?: string;
  stack?: string;
  path?: string;
}

function readStoredError(): StoredError {
  try {
    return (JSON.parse(sessionStorage.getItem("lastError") ?? "null") as StoredError | null) ?? {};
  } catch {
    return {};
  }
}

export default function ServerErrorPage() {
  const [searchParams] = useSearchParams();
  const [stored] = useState(readStoredError);
  const message =
    searchParams.get("message") || stored.message || "Unhandled exception in application handler";
  const stack = searchParams.get("stack") || stored.stack;
  // Reloading would only show this page again, so go back to the one that broke.
  const retry = stored.path && /^\/(?!\/|500)/.test(stored.path) ? stored.path : "/";

  const log: LogLine[] = [
    { text: `open ${retry}`, tone: "command" },
    { text: message, tone: "error" },
  ];
  if (stack) log.push({ text: stack.split("\n").slice(0, 3).join("\n") });

  return (
    <ErrorPageLayout
      code="500"
      headline="Something broke"
      description="This page hit an error it could not recover from. Trying again often fixes it."
      command={`open ${retry}`}
      logName="error.log"
      log={log}
      actions={
        <>
          <a href={retry} className="key key-primary h-12 px-6 text-base font-semibold">
            <RotateCcw size={16} aria-hidden /> Try again
          </a>
          <a href="/" className="key h-12 px-6 text-base font-semibold">
            Go home
          </a>
        </>
      }
    />
  );
}
