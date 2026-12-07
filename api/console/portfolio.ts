import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleConsolePortfolioRequest } from "../_lib/console.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  await handleConsolePortfolioRequest(req, res);
}
