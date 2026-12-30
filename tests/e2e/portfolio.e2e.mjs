import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const WORKDIR = process.cwd();

function resolveBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for server at ${url}`);
}

function generateMockContributions() {
  const contributions = [];
  for (let i = 0; i < 371; i++) {
    const d = new Date(Date.UTC(2025, 0, 1 + i));
    contributions.push({
      date: d.toISOString().slice(0, 10),
      count: i % 5,
      level: i % 5,
    });
  }
  return contributions;
}

async function setupApiMocks(page) {
  const mockContributions = generateMockContributions();

  await page.route("**/api/github/total-commits", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ username: "HetulMistry", totalCommits: 450 }),
    }),
  );

  await page.route("**/api/github/commits", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        stylenome: [
          { hash: "b24afba", message: "feat(web): add an About page" },
        ],
      }),
    }),
  );

  await page.route("https://github-contributions-api.jogruber.de/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        total: { lastYear: 450 },
        contributions: mockContributions,
      }),
    }),
  );

  // Prevent external live demo iframe network calls from flaking offline/slow tests
  await page.route("https://hetulmistry.tech/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<html><body>Mock Live Preview</body></html>",
    }),
  );
  await page.route("https://*.hetulmistry.tech/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<html><body>Mock Subdomain Preview</body></html>",
    }),
  );
}

async function measurePhase(page, cdp, actionFn) {
  const before = Object.fromEntries(
    (await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]),
  );

  await page.evaluate(() => {
    window.__frames = [];
    window.__longTasks = [];
    window.__rafActive = true;
    window.__observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__longTasks.push(entry.duration);
      }
    });
    try {
      window.__observer.observe({ entryTypes: ["longtask"] });
    } catch {
      // ignore if unsupported
    }
    let last = performance.now();
    const tick = (now) => {
      window.__frames.push(now - last);
      last = now;
      if (window.__rafActive) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  await actionFn();

  const perf = await page.evaluate(() => {
    window.__rafActive = false;
    window.__observer?.disconnect();
    const frames = window.__frames.slice(2);
    const sorted = [...frames].sort((a, b) => a - b);
    const totalMs = frames.reduce((s, x) => s + x, 0);
    const fps = frames.length && totalMs > 0 ? (frames.length / totalMs) * 1000 : 0;
    const p50Ms = sorted[Math.floor(sorted.length * 0.5)] ?? 0;
    const p95Ms = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
    const dropped = frames.filter((f) => f > 22).length;
    return {
      frameCount: frames.length,
      fps: Number(fps.toFixed(1)),
      p50Ms: Number(p50Ms.toFixed(2)),
      p95Ms: Number(p95Ms.toFixed(2)),
      dropped,
      longTasks: window.__longTasks.length,
    };
  });

  const after = Object.fromEntries(
    (await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]),
  );
  const delta = (key) => Number(((after[key] ?? 0) - (before[key] ?? 0)).toFixed(4));

  return {
    ...perf,
    layoutCount: Math.round(delta("LayoutCount")),
    scriptDurationMs: Number((delta("ScriptDuration") * 1000).toFixed(1)),
  };
}

async function runTests() {
  const executablePath = resolveBrowserExecutable();
  assert(executablePath, "No Chromium/Chrome/Edge executable found on machine.");

  const viteBin = path.join(WORKDIR, "node_modules/vite/bin/vite.js");
  const previewServer = spawn(
    process.execPath,
    [viteBin, "preview", "--port", "4181", "--strictPort"],
    { cwd: WORKDIR, stdio: "pipe" },
  );
  const devServer = spawn(
    process.execPath,
    [viteBin, "--port", "5181", "--strictPort"],
    {
      cwd: WORKDIR,
      stdio: "pipe",
      env: {
        ...process.env,
        CONSOLE_PASSWORD: "e2e-test-password",
        CONSOLE_SESSION_SECRET: "e2e-session-secret",
        CONSOLE_SYNC_MODE: "local",
      },
    },
  );

  let browser;
  try {
    await Promise.all([
      waitForServer("http://localhost:4181/"),
      waitForServer("http://localhost:5181/"),
    ]);

    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ["--no-sandbox"],
    });

    const PREVIEW_URL = "http://localhost:4181";
    const DEV_URL = "http://localhost:5181";

    // =========================================================================
    // 1. Desktop Black-Box E2E + 60fps Performance Gate
    // =========================================================================
    {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        permissions: ["clipboard-read", "clipboard-write"],
      });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Performance.enable");
      await setupApiMocks(page);

      const consoleErrors = [];
      const pageErrors = [];
      page.on("console", (m) => {
        if (m.type() === "error") consoleErrors.push(m.text());
      });
      page.on("pageerror", (e) => pageErrors.push(String(e)));

      await page.goto(PREVIEW_URL, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".runtime-3d-on canvas[data-engine]", { timeout: 10000 });
      await page.waitForTimeout(1000);

      // Verify Hero state: 0 iframes mounted prematurely, 5 spatial panels active
      assert.equal(await page.locator("iframe").count(), 0, "No premature iframe in Hero");
      assert.equal(
        await page.locator('[data-hero-overlay="true"]').count(),
        1,
        "Hero overlay lock active initially",
      );

      // Performance Gate: Hero idle + mouse move
      const heroPerf = await measurePhase(page, cdp, async () => {
        for (let i = 0; i < 15; i++) {
          await page.mouse.move(750 + (i % 4) * 70, 320 + (i % 3) * 60);
          await page.waitForTimeout(100);
        }
      });
      assert(heroPerf.p95Ms < 16.7, `Hero p95Ms too high: ${heroPerf.p95Ms}`);
      assert.equal(heroPerf.dropped, 0, `Hero dropped frames: ${heroPerf.dropped}`);
      assert.equal(heroPerf.longTasks, 0, `Hero longTasks: ${heroPerf.longTasks}`);

      // Performance Gate: Hero under 4x CPU throttle
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      const hero4xPerf = await measurePhase(page, cdp, async () => {
        for (let i = 0; i < 12; i++) {
          await page.mouse.move(780 + (i % 4) * 60, 340 + (i % 3) * 50);
          await page.waitForTimeout(100);
        }
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      assert(hero4xPerf.p95Ms <= 18, `Hero 4x CPU p95Ms too high: ${hero4xPerf.p95Ms}`);
      assert(hero4xPerf.dropped <= 3, `Hero 4x CPU dropped frames: ${hero4xPerf.dropped}`);
      assert.equal(hero4xPerf.longTasks, 0, `Hero 4x CPU longTasks: ${hero4xPerf.longTasks}`);

      // Click Hero panel CTA -> scrolls to #projects and unlocks IDE
      const workspaceBtn = page.getByLabel(/03 \/ WORKSPACE/i);
      const workspaceBox = await workspaceBtn.boundingBox();
      assert(workspaceBox && workspaceBox.width > 50, "Hero 3D workspace button visible");
      await page.mouse.move(
        workspaceBox.x + workspaceBox.width / 2,
        workspaceBox.y + workspaceBox.height / 2,
      );
      await page.waitForTimeout(100);
      await page.mouse.click(
        workspaceBox.x + workspaceBox.width / 2,
        workspaceBox.y + workspaceBox.height / 2,
      );
      await page.waitForSelector('[data-hero-overlay="false"]', { timeout: 6000 });
      await page.waitForTimeout(700);

      // Performance Gate: IDE Docked Settled Idle -> zero layout & <20ms script
      const ideIdlePerf = await measurePhase(page, cdp, async () => {
        await page.waitForTimeout(1200);
      });
      assert.equal(ideIdlePerf.layoutCount, 0, `IDE idle layoutCount: ${ideIdlePerf.layoutCount}`);
      assert(ideIdlePerf.scriptDurationMs < 20, `IDE idle scriptDurationMs: ${ideIdlePerf.scriptDurationMs}`);
      assert.equal(ideIdlePerf.dropped, 0, `IDE idle dropped frames: ${ideIdlePerf.dropped}`);

      // Interact inside docked 3D IDE: select file in explorer
      const explorer = page.getByRole("complementary", { name: "Workspace file explorer" });
      const projectHeading = page.getByRole("heading", { name: "Stylenome", exact: true });
      await explorer.getByRole("button", { name: "about.json" }).click();
      await projectHeading.waitFor({ state: "detached", timeout: 5000 });
      await explorer.getByRole("button", { name: "stylenome.tsx" }).click();
      await projectHeading.waitFor({ state: "visible", timeout: 5000 });

      // Toggle Architecture / Preview tabs
      await page.getByRole("button", { name: "Architecture" }).click();
      await page.waitForSelector("text=System Architecture Layers", { timeout: 5000 });
      await page.getByRole("button", { name: "Preview" }).click();

      // Open Terminal via button & run commands + autocomplete
      await page.getByRole("button", { name: "Terminal", exact: true }).click();
      const termInput = page.getByLabel("IDE terminal command input");
      await termInput.fill("open about.json");
      await termInput.press("Enter");
      await projectHeading.waitFor({ state: "detached", timeout: 5000 });
      await termInput.fill("open stylenome.tsx");
      await termInput.press("Enter");
      await projectHeading.waitFor({ state: "visible", timeout: 5000 });

      await termInput.fill("skills redis");
      await termInput.press("Enter");
      await page.waitForSelector("text=Backend & Databases", { timeout: 5000 });

      // IDE browser: blocked site -> reader view, playground, then close the tab
      await page.route("**/api/browser/page?**", (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            url: "https://stylenome.site/",
            status: 200,
            redirected: false,
            headers: {},
            contentType: "text/html",
            title: "Stylenome",
            description: "",
            frameable: false,
            blockedBy: "X-Frame-Options: DENY",
            blocks: [{ type: "text", spans: [{ text: "Reader body text" }] }],
            truncated: false,
          }),
        }),
      );
      await termInput.fill("browse stylenome");
      await termInput.press("Enter");
      await page.waitForSelector("text=Reader body text", { timeout: 5000 });
      // Focusing an input inside a 3D panel must not scroll the panel layer.
      await page.getByLabel("Browser address").click();
      assert.equal(
        await page.evaluate(() =>
          Math.max(
            ...[...document.querySelectorAll("[data-hero-overlay] > div")].map((d) => d.scrollTop),
          ),
        ),
        0,
        "Focus scrolled a 3D panel layer",
      );
      await explorer.getByRole("button", { name: "index.html" }).click();
      await page
        .frameLocator('iframe[title="Workspace index.html"]')
        .getByRole("heading")
        .waitFor({ timeout: 5000 });
      await page.getByLabel("Close Browser", { exact: true }).click();

      // Close a tab & verify tab switching
      await page.getByLabel("Close skills.ts").click();
      await page.getByLabel("Close skills.ts").waitFor({ state: "detached", timeout: 3000 });

      // Context menu right-click on interactive section heading
      await page.locator("#projects .section-heading").click({ button: "right", position: { x: 20, y: 20 } });
      await page.waitForSelector("text=Back to top", { timeout: 3000 });
      await page.keyboard.press("Escape");

      // Command Palette (Ctrl+K)
      await page.keyboard.press("Control+k");
      const paletteInput = page.getByPlaceholder(
        "Search or jump to",
      );
      await paletteInput.waitFor({ state: "visible", timeout: 5000 });
      await paletteInput.fill("contact.tsx");
      await paletteInput.press("Enter");
      await page.waitForSelector("text=Open to internships and full-stack roles", { timeout: 5000 });

      // Wheel scroll to #about and #contact + verify smooth zero-longtask scroll
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(300);
      const scrollPerf = await measurePhase(page, cdp, async () => {
        for (let i = 0; i < 20; i++) {
          await page.mouse.wheel(0, 160);
          await page.waitForTimeout(80);
        }
      });
      assert.equal(scrollPerf.longTasks, 0, `Scroll longTasks: ${scrollPerf.longTasks}`);

      // Verify About section: accordion + Copy JSON + Contribution Graph tooltip
      await page.locator("#about").scrollIntoViewIfNeeded();
      await page.getByRole("button", { name: /education/i }).click();
      await page.waitForSelector("text=Silver Oak University", { timeout: 5000 });

      await page.getByRole("button", { name: /Copy JSON/i }).click();
      await page.waitForSelector("text=Copied", { timeout: 3000 });

      const cell = page.locator("#about [data-date][data-level='4']").last();
      await cell.waitFor({ state: "visible", timeout: 5000 });
      await cell.hover();
      await page.locator("#about [role='tooltip']").waitFor({ state: "visible", timeout: 3000 });

      // Verify Contact section Copy Email & 3D Deployment Relay interactive anchor
      await page.locator("#contact").scrollIntoViewIfNeeded();
      await page.locator("#contact-3d-anchor").click();
      await page.getByRole("button", { name: /Copy contact@hetulmistry\.tech/i }).click();
      await page.waitForSelector("text=Copied contact@hetulmistry.tech", { timeout: 3000 });

      // Verify Theme Toggle (Dark -> Light -> Dark) across Navbar, DOM, and 3D scene
      const themeToggleBtn = page.getByRole("button", { name: /Switch to light theme/i }).first();
      await themeToggleBtn.click();
      assert.equal(
        await page.evaluate(() => document.documentElement.classList.contains("light")),
        true,
        "Light theme class applied",
      );
      await page.getByRole("button", { name: /Switch to dark theme/i }).first().click();
      assert.equal(
        await page.evaluate(() => document.documentElement.classList.contains("dark")),
        true,
        "Dark theme class restored",
      );

      assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join("; ")}`);
      assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join("; ")}`);

      console.log("✓ Desktop 1440x900 E2E + 60fps Gate PASSED", {
        heroPerf,
        hero4xPerf,
        ideIdlePerf,
        scrollPerf,
      });
      await context.close();
    }

    // =========================================================================
    // 2. Mobile Viewport (375x812) Fallback & Responsiveness
    // =========================================================================
    {
      const context = await browser.newContext({
        viewport: { width: 375, height: 812 },
      });
      const page = await context.newPage();
      await setupApiMocks(page);

      const pageErrors = [];
      page.on("pageerror", (e) => pageErrors.push(String(e)));

      await page.goto(PREVIEW_URL, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".runtime-3d-off", { timeout: 10000 });
      await page
        .locator('[aria-label="RUNTIME Spatial IDE preview"] >> visible=true')
        .waitFor({ state: "visible", timeout: 5000 });
      assert.equal(await page.locator("canvas[data-engine]").count(), 0, "No WebGL canvas on mobile");

      // Check horizontal overflow
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      assert.equal(hasOverflow, false, "Mobile viewport has horizontal overflow");

      // Mobile nav menu toggle
      await page.getByLabel("Toggle menu").click();
      await page.locator("#mobile-menu").waitFor({ state: "visible", timeout: 3000 });
      await page.locator("#mobile-menu").getByRole("link", { name: "Projects" }).click();
      await page.waitForTimeout(300);

      assert.deepEqual(pageErrors, []);
      console.log("✓ Mobile 375x812 Fallback & Responsive PASSED");
      await context.close();
    }

    // =========================================================================
    // 3. Reduced Motion & WebGL Graceful Fallback
    // =========================================================================
    {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      await setupApiMocks(page);
      await page.goto(PREVIEW_URL, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".runtime-3d-off", { timeout: 10000 });
      await page
        .locator('[aria-label="RUNTIME Spatial IDE preview"] >> visible=true')
        .waitFor({ state: "visible", timeout: 5000 });
      console.log("✓ Reduced Motion Fallback PASSED");
      await context.close();
    }

    {
      // Simulate WebGL unavailable on desktop -> must NOT redirect to /500
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      const page = await context.newPage();
      await setupApiMocks(page);
      await page.addInitScript(() => {
        const origGetContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") {
            return null;
          }
          return origGetContext.call(this, type, ...args);
        };
      });
      await page.goto(PREVIEW_URL, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".runtime-3d-off", { timeout: 10000 });
      assert(!page.url().includes("/500"), "WebGL failure crashed to /500 instead of falling back");
      await page
        .locator('[aria-label="RUNTIME Spatial IDE preview"] >> visible=true')
        .waitFor({ state: "visible", timeout: 5000 });
      console.log("✓ WebGL Unavailable Graceful Fallback PASSED");
      await context.close();
    }

    // =========================================================================
    // 4. Error Routes (/404, /500, /504) & Hash Navigation
    // =========================================================================
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
      });
      const page = await context.newPage();
      await setupApiMocks(page);

      // Catch-all -> /404
      await page.goto(`${PREVIEW_URL}/does-not-exist-route`, {
        waitUntil: "domcontentloaded",
      });
      await page.waitForSelector("text=Route Not Found", { timeout: 5000 });
      assert(page.url().endsWith("/404"));

      // /500 reads sessionStorage.lastError
      await page.addInitScript(() => {
        sessionStorage.setItem(
          "lastError",
          JSON.stringify({ message: "E2E simulated error", stack: "Error: E2E\n at line 1" }),
        );
      });
      await page.goto(`${PREVIEW_URL}/500`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("text=E2E simulated error", { timeout: 5000 });

      // /504 custom query params
      await page.goto(`${PREVIEW_URL}/504?service=EdgeProxy&path=/api/v2`, {
        waitUntil: "domcontentloaded",
      });
      await page.waitForSelector("text=Gateway Timeout", { timeout: 5000 });
      await page.waitForSelector("text=EdgeProxy/api/v2", { timeout: 5000 });

      console.log("✓ Error Routes (/404, /500, /504) PASSED");
      await context.close();
    }

    // =========================================================================
    // 5. /console Admin Auth, Tabs, Validation & Discard/Lock Flow (Vite Dev)
    // =========================================================================
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
      });
      const page = await context.newPage();

      await page.goto(`${DEV_URL}/console`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("text=Portfolio Admin", { timeout: 10000 });

      const robotsMeta = await page
        .locator('meta[name="robots"]')
        .getAttribute("content");
      assert.equal(robotsMeta, "noindex, nofollow");

      // Wrong password -> 401 message
      await page.getByLabel("Admin Password").fill("wrong-pass");
      await page.getByRole("button", { name: /Unlock Console/i }).click();
      await page.waitForSelector("text=Invalid console password.", { timeout: 5000 });

      // Valid password -> unlock console
      await page.getByLabel("Admin Password").fill("e2e-test-password");
      await page.getByRole("button", { name: /Unlock Console/i }).click();
      await page.waitForSelector("text=Personal Information", { timeout: 5000 });

      // Visit every console tab
      for (const tab of ["Hero", "About", "Skills", "Projects", "Contact", "Raw JSON", "Personal"]) {
        await page.getByRole("button", { name: tab, exact: true }).click();
      }

      // Edit field -> unsaved badge -> validation check -> Discard -> Lock
      const nameInput = page.locator("#p-name");
      await nameInput.fill("");
      await page.waitForSelector("text=unsaved", { timeout: 3000 });
      await page.getByRole("button", { name: /Save Changes/i }).click();
      await page.waitForSelector("text=Please fix the validation errors before saving.", {
        timeout: 3000,
      });

      await page.getByRole("button", { name: /Discard/i }).click();
      await page.waitForSelector("text=synced", { timeout: 3000 });

      await page.getByRole("button", { name: /Lock/i }).click();
      await page.waitForSelector("text=Portfolio Admin", { timeout: 5000 });

      console.log("✓ /console Admin Auth, Tabs, Validation, Discard, Lock PASSED");
      await context.close();
    }

    console.log("\nALL BLACK-BOX E2E & 60FPS PERFORMANCE TESTS PASSED!");
  } finally {
    if (browser) await browser.close();
    previewServer.kill();
    devServer.kill();
  }
}

runTests().catch((err) => {
  console.error("E2E test failure:", err);
  process.exit(1);
});
