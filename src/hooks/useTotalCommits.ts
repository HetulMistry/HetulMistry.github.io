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

export function useTotalCommits(): UseTotalCommitsReturn {
  const [totalCommits, setTotalCommits] = useState<number>(
    FALLBACK_TOTAL_COMMITS,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function fetchTotalCommits() {
      try {
        setIsLoading(true);
        setError(null);
        setIsFallback(false);

        const response = await fetch("/api/github/total-commits", {
          method: "GET",
          headers: {
            Accept: "application/json",
          },
        });

        if (response.ok) {
          const data: TotalCommitsResponse = await response.json();
          if (typeof data.totalCommits === "number" && data.totalCommits > 0) {
            if (mounted) {
              setTotalCommits(data.totalCommits);
              setError(null);
              setIsFallback(false);
            }
            return;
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

        if (mounted) {
          setTotalCommits(lastYearTotal);
          setError(null);
          setIsFallback(true);
        }
      } catch (err) {
        if (mounted) {
          setTotalCommits(FALLBACK_TOTAL_COMMITS);
          setIsFallback(true);
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load total commits.",
          );
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    fetchTotalCommits();

    return () => {
      mounted = false;
    };
  }, []);

  return {
    totalCommits,
    isLoading,
    error,
    isFallback,
  };
}
