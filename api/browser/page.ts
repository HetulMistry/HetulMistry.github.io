import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleBrowserPageRequest } from "../_lib/browser.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  await handleBrowserPageRequest(req, res);
}
