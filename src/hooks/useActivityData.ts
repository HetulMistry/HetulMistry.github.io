import { useEffect, useState } from "react";
import {
  fallbackActivityData,
  type ActivityData,
} from "@/data/fallback-commits";

export type { ActivityCommit, ActivityData } from "@/data/fallback-commits";

let cachedActivity: ActivityData | null = null;
let cachedError: string | null = null;
let inFlightPromise: Promise<{ data: ActivityData; error: string | null }> | null =
  null;

function loadActivityOnce(): Promise<{
  data: ActivityData;
  error: string | null;
}> {
  if (cachedActivity) {
    return Promise.resolve({ data: cachedActivity, error: cachedError });
  }
  if (inFlightPromise) return inFlightPromise;

  inFlightPromise = (async () => {
    try {
      const response = await fetch("/api/github/commits", {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(
          `API error: ${response.status} ${response.statusText}`,
        );
      }

      const activityData: ActivityData = await response.json();
      const merged: ActivityData = { ...fallbackActivityData };
      for (const [projectId, commits] of Object.entries(activityData)) {
        if (Array.isArray(commits) && commits.length > 0) {
          merged[projectId] = commits;
        }
      }
      cachedActivity = merged;
      cachedError = null;
      return { data: merged, error: null };
    } catch (err) {
      cachedActivity = fallbackActivityData;
      cachedError =
        err instanceof Error ? err.message : "Failed to load activity data.";
      return { data: fallbackActivityData, error: cachedError };
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

export function useActivityData() {
  const [data, setData] = useState<ActivityData | null>(() => cachedActivity);
  const [isLoading, setIsLoading] = useState(() => cachedActivity === null);
  const [error, setError] = useState<string | null>(() => cachedError);

  useEffect(() => {
    if (cachedActivity) return;
    let mounted = true;

    void loadActivityOnce().then((result) => {
      if (!mounted) return;
      setData(result.data);
      setError(result.error);
      setIsLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, []);

  return {
    data: data ?? fallbackActivityData,
    isLoading,
    error,
    isFallback: data === null,
  };
}
