/**
 * Local development mock API server.
 * Run with `npm run dev:mock`.
 */

import http from "http";

const PORT = 3000;
const MOCK_TOTAL_COMMITS = 450;

const MOCK_COMMITS = {
  "portfolio-website": [
    { hash: "6d6a095", message: "Merge branch 'feat/ui-enhancements'" },
    { hash: "3373650", message: "feat: add git contribution graph" },
  ],
  "subscription-tracker": [
    { hash: "03e422c", message: "fix: update footer url for portfolio" },
  ],
  "notion-clone": [
    { hash: "480a14f", message: "chore: upgrade next.js to 16.2.7" },
  ],
  "url-shortener": [
    { hash: "725768e", message: "feat: implement full backend stack" },
  ],
  test: [
    { hash: "main", message: "Config files for my GitHub profile." },
  ],
};

const routes = {
  "/api/github/total-commits": (req, res) => {
    if (req.method !== "GET") {
      res.writeHead(405, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        username: "HetulMistry",
        totalCommits: MOCK_TOTAL_COMMITS,
        reposChecked: 5,
      }),
    );
  },
  "/api/github/commits": (req, res) => {
    if (req.method !== "GET") {
      res.writeHead(405, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(MOCK_COMMITS));
  },
};

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");

  if (req.method === "OPTIONS") {
    res.writeHead(200);
    res.end();
    return;
  }

  const handler = routes[req.url];
  if (handler) {
    handler(req, res);
  } else {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Route not found" }));
  }
});

server.listen(PORT, () => {
  console.log(`\n✓ Mock API server running on http://localhost:${PORT}`);
  console.log(`  → GET /api/github/total-commits`);
  console.log(`  → GET /api/github/commits\n`);
});
