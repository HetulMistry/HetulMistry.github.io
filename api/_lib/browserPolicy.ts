import fs from "node:fs";
import path from "node:path";
import { createBrowserPolicy, type BrowserPolicy } from "../../src/lib/ide/browserPolicy.js";

/**
 * Reads the allowed places from the portfolio's own data on every use, so a new
 * project works without a restart. If the file is missing, nothing is allowed.
 */
export function loadBrowserPolicy(): BrowserPolicy {
  try {
    const file = path.join(process.cwd(), "src", "data", "portfolio.json");
    return createBrowserPolicy(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return createBrowserPolicy({});
  }
}
