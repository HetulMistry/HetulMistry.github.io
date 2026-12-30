<p align="center">
  <a href="https://hetulmistry.tech">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/HetulMistry/HetulMistry.github.io/refs/heads/main/public/favicon.svg">
      <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/HetulMistry/HetulMistry.github.io/refs/heads/main/public/favicon.svg">
      <img alt="Hetul Mistry logo" src="https://raw.githubusercontent.com/HetulMistry/HetulMistry.github.io/refs/heads/main/public/favicon.svg" width="100" />
    </picture>
  </a>
</p>

<h1 align="center">Hetul Mistry Portfolio</h1>

<p align="center"><strong>Premium dark‑mode, glass‑morphic developer portfolio built with React, TypeScript, Vite & Tailwind CSS.</strong></p>

<p align="center">
  <a href="https://github.com/HetulMistry/HetulMistry.github.io"><img src="https://img.shields.io/badge/source‑code-blue.svg" alt="Source Code" /></a>
  <a href="https://github.com/HetulMistry/HetulMistry.github.io/blob/main/LICENSE"><img src="https://img.shields.io/badge/license‑Proprietary-blue.svg" alt="License" /></a>
  <a href="https://github.com/HetulMistry/HetulMistry.github.io/graphs/contributors"><img src="https://img.shields.io/badge/PRs‑welcome-brightgreen.svg?style=flat" alt="PRs welcome" /></a>
</p>

---

<p align="center">
  <img src="https://raw.githubusercontent.com/HetulMistry/HetulMistry.github.io/refs/heads/main/public/screenshot.png" alt="Portfolio preview" width="80%" />
</p>

## 🏗️ Architecture

- **React + TypeScript** - component‑driven UI with strict typing.
- **Vite** - fast development server and optimized production build.
- **Tailwind CSS** - utility‑first styling, enabling the glass‑morphic theme.
- **Radix UI** - accessible primitives for Context Menu, Dialog, and Accordion.
- **cmdk** - lightweight command‑palette implementation.
- **Three.js / react‑three‑fiber** - renders the interactive 3‑D hero scene.
- **React‑Remove‑Scroll** - handles body scroll locking when modals or palettes are open, preventing layout shifts.
- **Vercel** - zero‑config deployment; the app builds and deploys automatically.

## 🎯 About

This portfolio showcases my work as a full‑stack developer, emphasizing modern UI/UX, glass‑morphic design, and interactive 3‑D visuals. It demonstrates best practices in component architecture, accessibility, and performance optimization.

## 🌐 Live Demo

Explore the live site at **[HetulMistry.tech](https://hetulmistry.tech)** - the same experience you get from the source code.

**Key shortcuts**:

- `⌘ K` : open the global command palette.
- Right‑click on files/folders : open the context menu.

## 🤝 Contributing

Contributions are welcome! Please fork the repo, create a feature branch, and submit a pull request. Follow the existing code style (Prettier, ESLint) and ensure all components retain the glass‑morphic theme.

### 📦 Installation & Usage

**Prerequisites**: Node.js ≥ 18, npm ≥ 9.

```bash
# Clone the repository
git clone https://github.com/HetulMistry/HetulMistry.github.io.git
cd hetulmistry.github.io

# Setup local environment variables
cp .env.example .env.local

# Install dependencies
npm install

# Development server (hot-reload + local /console API)
npm run dev          # http://localhost:5173

# Or run with Vercel serverless functions locally
npm run dev:vercel   # http://localhost:3000

# Build for production
npm run build

# Preview the production build
npm run preview
```

## 🛠️ Admin Console (`/console`)

A private, password-protected dashboard at `/console` (unlisted and marked `noindex, nofollow`) lets you update all portfolio content without editing source files manually.

### Environment Variables

Set these in `.env.local` for local development and in **Vercel Project Settings → Environment Variables** for production/preview:

- `CONSOLE_PASSWORD` **(required)** — password used to unlock `/console`.
- `GH_PAT` **(required in production)** — GitHub Personal Access Token with **`Contents: Read and write`** permission for `HetulMistry/HetulMistry.github.io` (used to commit `src/data/portfolio.json` updates).
- Optional overrides: `GITHUB_REPO`, `GITHUB_BRANCH`, `CONSOLE_SESSION_SECRET`, `CONSOLE_SYNC_MODE` (`"local"` or `"github"`).

### Accessing & Using the Console

1. **Open `/console`**:
   - Local Vite (`npm run dev`): `http://localhost:5173/console`
   - Local Vercel (`npm run dev:vercel`): `http://localhost:3000/console`
   - Production: `https://hetulmistry.tech/console`
2. **Unlock** with `CONSOLE_PASSWORD` (issues a signed `HttpOnly; SameSite=Strict` session cookie).
3. **Edit content** across the 7 tabs: **Personal**, **Hero**, **About**, **Skills**, **Projects**, **Contact**, and **Raw JSON** (supports import/export and schema validation).
4. **Save (`Ctrl/⌘ + S` or Save button)**:
   - **Local mode**: writes directly to `src/data/portfolio.json` and updates the site immediately via Vite HMR.
   - **GitHub mode (Vercel)**: commits the updated `src/data/portfolio.json` to your active branch (`main` / `deploy/preview`), triggering an automatic Vercel rebuild (~30–60s). Project GitHub repo URLs and `githubUsername` also automatically sync with `/api/github/commits` and `/api/github/total-commits`.

> **Note for `vercel dev`**: If you change `vite.config.ts` or `.env.local` while `npm run dev:vercel` is running and hit `ECONNREFUSED 127.0.0.1:<port>`, stop (`Ctrl+C`) and restart `npm run dev:vercel`.

## 🌐 IDE Browser

The IDE has a browser that opens **only the projects in `src/data/portfolio.json`**, the owner's GitHub and this site. A project becomes available when it is added there with a `demo` (status `live`) or a `repo`.

- Projects run in a plain iframe, on Vercel as well as locally. A `frame-src` policy generated from the same list stops framed pages from leading anywhere else.
- A site that forbids embedding shows its `previewImage` or a text version. During `npm run dev` it runs in real Chromium instead, streamed from this computer.
- To stream such sites in production too, run the optional server on a host that keeps processes alive, then build the site with `VITE_BROWSER_STREAM_URL=wss://<host>/browser-stream`:

```bash
npm run build:browser
ALLOWED_ORIGINS=https://hetulmistry.tech TRUST_PROXY=1 npm run start:browser
```

The rules live in `src/lib/ide/browserPolicy.ts` and are enforced by the server: login and account pages, passwords, uploads, downloads and private network addresses are refused, and sessions are limited in number, length and rate.

## 📞 Contact

- **Website**: [HetulMistry.tech](https://hetulmistry.tech)
- **GitHub**: [GitHub.com/HetulMistry](https://github.com/HetulMistry)

---

## 📄 License

Proprietary © 2026 Hetul Mistry. All rights reserved.

---

_Created by Hetul Mistry - © 2026_
