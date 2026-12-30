import { portfolioData } from "@/data/portfolioData";
import { createBrowserPolicy } from "./browserPolicy";
import type { PageInfo } from "./browserTypes";

export type { PageInfo, ReaderBlock, ReaderSpan } from "./browserTypes";

/** Same rules as the server, used here for a clear message before asking it. */
export const browserPolicy = createBrowserPolicy(portfolioData);

/** Raised when the inspection endpoint itself is not deployed or reachable. */
export class InspectorUnavailable extends Error {}

export async function inspectPage(url: string, signal?: AbortSignal): Promise<PageInfo> {
  let res: Response;
  try {
    res = await fetch(`/api/browser/page?url=${encodeURIComponent(url.split("#")[0])}`, { signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new InspectorUnavailable("The page inspector could not be reached.");
  }
  // A static host answers unknown paths with the SPA shell instead of JSON.
  if (!res.headers.get("content-type")?.includes("application/json")) {
    throw new InspectorUnavailable("The page inspector is not available here.");
  }
  const body = (await res.json()) as PageInfo & { error?: string };
  if (!res.ok) throw new Error(body.error ?? "That page could not be opened.");
  return body;
}
