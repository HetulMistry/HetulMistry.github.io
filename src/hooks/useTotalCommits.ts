import { useEffect, useState } from "react";
import { portfolioData } from "@/data/portfolioData";

interface TotalCommitsResponse {
  username: string;
  totalCommits: number;
}

interface ContributionsApiResponse {
  total?: Record<string, number>;
  contributions?: Array<{ count?: number }>;
}

interface UseTotalCommitsReturn {
  totalCommits: number;
  isLoading: boolean;
  error: string | null;
  isFallback: boolean;
}

const FALLBACK_TOTAL_COMMITS = 0;

interface CachedResult {
  totalCommits: number;
  error: string | null;
  isFallback: boolean;
}

let cachedResult: CachedResult | null = null;
let inFlightPromise: Promise<CachedResult> | null = null;

function loadTotalCommitsOnce(): Promise<CachedResult> {
  if (cachedResult) return Promise.resolve(cachedResult);
  if (inFlightPromise) return inFlightPromise;

  inFlightPromise = (async (): Promise<CachedResult> => {
    try {
      const response = await fetch("/api/github/total-commits", {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.ok) {
        const data: TotalCommitsResponse = await response.json();
        if (typeof data.totalCommits === "number" && data.totalCommits > 0) {
          cachedResult = {
            totalCommits: data.totalCommits,
            error: null,
            isFallback: false,
          };
          return cachedResult;
        }
      }

      // Fall back to public GitHub contributions telemetry when /api is unavailable (e.g., local Vite dev/preview)
      const contribRes = await fetch(
        `https://github-contributions-api.jogruber.de/v4/${portfolioData.personal.githubUsername}?y=last`,
      );
      if (!contribRes.ok) {
        throw new Error(
          `API error: ${response.status} ${response.statusText}`,
        );
      }

      const contribJson: ContributionsApiResponse = await contribRes.json();
      const lastYearTotal =
        contribJson.total?.lastYear ??
        (contribJson.contributions ?? []).reduce(
          (sum, item) => sum + (item.count ?? 0),
          0,
        );

      cachedResult = {
        totalCommits: lastYearTotal,
        error: null,
        isFallback: true,
      };
      return cachedResult;
    } catch (err) {
      cachedResult = {
        totalCommits: FALLBACK_TOTAL_COMMITS,
        isFallback: true,
        error:
          err instanceof Error
            ? err.message
            : "Failed to load total commits.",
      };
      return cachedResult;
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

export function useTotalCommits(): UseTotalCommitsReturn {
  const [state, setState] = useState<CachedResult>(() =>
    cachedResult ?? {
      totalCommits: FALLBACK_TOTAL_COMMITS,
      error: null,
      isFallback: false,
    },
  );
  const [isLoading, setIsLoading] = useState(() => cachedResult === null);

  useEffect(() => {
    if (cachedResult) return;
    let mounted = true;

    void loadTotalCommitsOnce().then((result) => {
      if (!mounted) return;
      setState(result);
      setIsLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, []);

  return {
    totalCommits: state.totalCommits,
    isLoading,
    error: state.error,
    isFallback: state.isFallback,
  };
}
