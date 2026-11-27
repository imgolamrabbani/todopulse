# Product & Technical Specification — TodoPulse (`SPEC.md`)

**Author:** `@strategist` (Product & Monetization Architect)  
**Date:** 2026-11-27  
**Product #:** 2 (Cycle 2 of the $100 Revenue Loop)  
**Product Root:** `/Users/mdgolamrabbani/.gemini/antigravity/scratch/zero-dollar-micro-studio/products/todopulse`  
**Budget Constraint:** Strict **$0.00 upfront** (reusing existing VS Code Publisher `caliberhttp`, Polar.sh org `bani` `c9b3a57f-c07f-4f81-b9b8-aa9f5b497a1e`, GitHub `@imgolamrabbani`, GitHub Pages, Dev.to).

---

## 1. Strategic Positioning & Displaced Demand

- **Incumbent Replaced:** `Gruntfuggly.todo-tree` (**7,946,083 installs**, unmaintained since `2023-04-12` / ~3.6 years).
- **Verified Pain Point:** Broken on **VS Code v1.122+**, **Remote-SSH**, **WSL**, **DevContainers**, and **Cursor/Windsurf** after VS Code migrated internal binaries to `@vscode/ripgrep-universal` (`Todo-Tree: Failed to find vscode-ripgrep`, GitHub Issue #939).
- **Core Differentiator:** **100% Ripgrep-Free, Zero-Binary-Dependency Architecture.** Uses VS Code's native `vscode.workspace.findFiles` + a pure Node.js 20+ streaming line/regex scanner with built-in `.gitignore` / `.vscodeignore` filtering. Zero external executables, zero path hacks, works identically on Desktop, Remote-SSH, WSL, DevContainers, and Codespaces.
- **Product Name:** **TodoPulse** (trademark-clean on VS Code Marketplace & Open VSX).
- **Extension ID:** `caliberhttp.todopulse` (under existing verified publisher `caliberhttp`).
- **Tagline:** *Ripgrep-Free Comment & Task Scanner for VS Code. Never breaks on VS Code updates or Remote-SSH.*
- **Target Marketplaces ($0):**
  1. **Visual Studio Code Marketplace** ($0 — publisher `caliberhttp`)
  2. **Open VSX Registry** ($0 — reaches Cursor, Windsurf, VSCodium, Trae)

---

## 2. Free vs. Pro Feature Matrix & Pricing

**Merchant of Record:** Polar.sh (`bani` org, `organization_id: "c9b3a57f-c07f-4f81-b9b8-aa9f5b497a1e"`, $0/mo).  
**Pricing Tiers:**
- **TodoPulse Free:** **$0 forever** (zero login, zero telemetry, zero limits on workspace size or tag count).
- **TodoPulse Pro — Perpetual Solo License:** **$15 one-time** (**Launch Early Bird: $12 one-time**, all v1.x updates, up to 3 personal machines).
- **TodoPulse Pro — Monthly (Optional):** **$4/month** (cancel anytime via Polar.sh customer portal).

| Capability | Free ($0 Forever) | Pro ($15 One-Time / $12 Early Bird / $4/mo) |
|---|---|---|
| **Ripgrep-Free Pure Node.js 20+ Streaming Scanner** (Desktop, Remote-SSH, WSL, DevContainers, v1.122+) | Full | Full |
| **Zero-Config Activity Bar TreeView** (Group by File, Tag, or Folder; instant click-to-jump) | Full | Full |
| **Built-in & Custom Tags** (`TODO`, `FIXME`, `BUG`, `HACK`, `NOTE`, `XXX` + custom regex/colors) | Unlimited | Unlimited |
| **Automatic `.gitignore` / `.vscodeignore` + Binary File Skipping** | Full | Full |
| **Inline Gutter Icons & Editor Highlight Decorations** | Full | Full |
| **One-Click `todo-tree.*` Settings Migrator** (imports `todo-tree.general.tags`, excludes, custom colors) | Full | Full |
| **Live Incremental File-Save Rescanning & Search/Filter Box** | Full | Full |
| **Git-Blame Author & Age Filtering** (`git blame --porcelain` / `git log` via `node:child_process`: filter by author, stale age `>30d/>90d/>180d`, or current uncommitted/branch diff) | — | **Included** |
| **Local Tech-Debt Dashboard Webview** (Hotspot files leaderboard, oldest/stalest TODOs, tag distribution chart, author breakdown, click-to-jump) | — | **Included** |
| **Sprint & Audit Report Export** (One-click Markdown table, RFC-4180 CSV, or structured JSON export for Jira/Linear/GitHub Issues) | — | **Included** |

---

## 3. Exact Directory Layout (Zero-Collision Ownership)

All Product #2 files live cleanly under `/Users/mdgolamrabbani/.gemini/antigravity/scratch/zero-dollar-micro-studio/products/todopulse/`:

```text
products/todopulse/
├── docs/
│   ├── SPEC.md                       # This specification (@strategist)
│   └── LAUNCH_CHECKLIST.md           # Publishing & QA verification checklist
├── app/                              # VS Code Extension (@engineer)
│   ├── package.json                  # Manifest: publisher "caliberhttp", name "todopulse"
│   ├── tsconfig.json                 # Strict TypeScript config (strict: true)
│   ├── esbuild.config.mjs            # Bundles src/extension.ts -> dist/extension.js
│   ├── vitest.config.ts              # Unit & integration test suite
│   ├── .vscodeignore                 # Excludes src/, test/, webview/src/, *.map
│   ├── README.md                     # Marketplace README (PNG-only images, HTTPS URLs)
│   ├── CHANGELOG.md                  # v1.0.0 release notes
│   ├── LICENSE                       # MIT License
│   ├── src/
│   │   ├── extension.ts              # Activation, commands, TreeView, FileSystemWatcher, Decorations
│   │   ├── core/
│   │   │   ├── types.ts              # Shared strict TypeScript contracts (Section 4)
│   │   │   ├── ignoreMatcher.ts      # .gitignore / .vscodeignore + default ignore glob/binary filter
│   │   │   ├── scanner.ts            # Pure Node.js 20+ streaming line/regex comment scanner (zero ripgrep)
│   │   │   ├── todoTreeMigrator.ts   # One-click importer for legacy `todo-tree.*` settings
│   │   │   └── decorations.ts        # Editor inline highlight & gutter decoration manager
│   │   ├── pro/
│   │   │   ├── gitBlameService.ts    # Batched `git blame --porcelain` & branch diff filter via child_process
│   │   │   ├── debtAnalytics.ts      # Pure analytics engine (hotspots, age buckets, tag/author stats)
│   │   │   └── sprintExporter.ts     # Markdown, RFC-4180 CSV, and JSON report generator
│   │   ├── licensing/
│   │   │   ├── licenseManager.ts     # Polar.sh `bani` org client + SecretStorage + 14-day offline grace
│   │   │   └── featureGate.ts        # Pro feature guard + upgrade modal with Polar checkout links
│   │   └── ui/
│   │       ├── todoTreeProvider.ts   # Sidebar TreeDataProvider (File / Tag / Folder / Author / Stale views)
│   │       └── dashboardPanel.ts     # Local Tech-Debt Dashboard WebviewPanel (CSP nonce, --vscode-* CSS)
│   ├── webview/                      # Lightweight Dashboard UI (Vite + React/TS or clean TS -> dist/webview/)
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   ├── index.html
│   │   └── src/
│   │       ├── App.tsx               # Tech-Debt Dashboard (KPI cards, Tag Chart, Hotspots, Stale List, Export)
│   │       └── vscodeApi.ts          # Typed postMessage RPC bridge
│   └── test/                         # Vitest tests (scanner, ignoreMatcher, migrator, gitBlame, analytics,
│                                     # exporter, licenseManager, featureGate)
├── dist-packages/                    # Built `todopulse-1.0.0.vsix`
├── store-assets/                     # 256x256 PNG icon (`icon.png`), 1280x640 Dev.to cover, screenshots (PNG only)
└── website/                          # Static $0 storefront + privacy policy (GitHub Pages / CF Pages)
    ├── index.html
    ├── privacy.html
    └── styles.css
```

### Parallel Agent Ownership Matrix (Zero Collisions)
- **`@engineer`**: Owns `products/todopulse/app/**` and `products/todopulse/dist-packages/`.
- **`@billing-ops`**: Creates Polar.sh products under org `bani` (`c9b3a57f-c07f-4f81-b9b8-aa9f5b497a1e`) — `TodoPulse Pro (Early Bird)` ($12 one-time), `TodoPulse Pro (Perpetual)` ($15 one-time), `TodoPulse Pro (Monthly)` ($4/mo) — with License Key benefits (`TODOPULSE` prefix, max 3 activations), and delivers live checkout URLs to `@engineer` and `@growth-publisher`.
- **`@growth-publisher`**: Owns `products/todopulse/store-assets/` (PNG-only icon + cover banner) and `products/todopulse/website/` (static landing page + privacy policy).

---

## 4. Core TypeScript Contracts (`src/core/types.ts`)

```ts
export type BuiltinTag = 'TODO' | 'FIXME' | 'BUG' | 'HACK' | 'NOTE' | 'XXX';

export interface TagStyleConfig {
  tag: string;
  color: string;            // Hex color, e.g. "#F59E0B"
  backgroundColor?: string; // Optional highlight background
  icon?: string;            // VS Code codicon id, e.g. "checklist", "flame", "bug"
}

export interface TodoItem {
  id: string;               // Deterministic hash: `${relativePath}:${line}:${column}:${tag}`
  tag: string;              // Uppercase normalized tag, e.g. "TODO"
  text: string;             // Extracted comment body after tag
  filePath: string;         // Absolute workspace file path
  relativePath: string;     // POSIX relative path from workspace root
  line: number;             // 0-based line number
  column: number;           // 0-based column index
  lineText: string;         // Full trimmed source line
  gitBlame?: GitBlameMeta;  // Populated on demand for Pro users
}

export interface GitBlameMeta {
  commitHash: string;       // Short 8-char SHA
  author: string;
  authorEmail: string;
  authoredAtIso: string;    // ISO-8601 timestamp
  ageDays: number;          // Days since commit
  isUncommitted: boolean;   // True if commitHash === '00000000'
}

export interface ScanOptions {
  workspaceRoot: string;
  tags: string[];
  caseSensitive: boolean;
  excludeGlobs: string[];
  maxFileSizeBytes: number; // Default 1_048_576 (1 MB) to prevent minified bundle stalls
  respectGitignore: boolean;
}

export interface ScanResult {
  items: TodoItem[];
  filesScanned: number;
  filesSkipped: number;
  durationMs: number;
  scannedAtIso: string;
}

export interface DebtAnalyticsSummary {
  totalCount: number;
  byTag: Array<{ tag: string; count: number; percentage: number }>;
  hotspots: Array<{ relativePath: string; count: number; topTag: string }>;
  oldestItems: TodoItem[];  // Sorted by gitBlame.ageDays desc (top 20)
  byAuthor: Array<{ author: string; count: number; avgAgeDays: number }>;
  staleOver30Days: number;
  staleOver90Days: number;
  uncommittedCount: number;
}

export type ExportFormat = 'markdown' | 'csv' | 'json';

export type TreeGroupMode = 'file' | 'tag' | 'folder' | 'author' | 'age';
```

---

## 5. Scanner & Performance Design (Zero Ripgrep Guarantee)

1. **Zero External Binaries:** Never calls `rg`, `vscode-ripgrep`, or `@vscode/ripgrep-universal`.
2. **File Discovery:** Uses `vscode.workspace.findFiles('**/*', excludePattern)` (with fallback Node `fs.readdir` recursive walker for pure Vitest unit tests without VS Code host).
3. **Smart Filtering (`ignoreMatcher.ts`):**
   - Always skips `.git/`, `node_modules/`, `dist/`, `build/`, `out/`, `.next/`, `vendor/`, `__pycache__/`, `target/`, lockfiles, and binary extensions (`.png`, `.jpg`, `.pdf`, `.zip`, `.vsix`, `.wasm`, `.exe`, `.so`, `.dylib`).
   - Parses root `.gitignore` and `.vscodeignore` rules into pure-JS regex matchers.
   - Skips files larger than `maxFileSizeBytes` (default `1 MB`) and detects NUL bytes (`0x00`) in the first 512 bytes to skip unknown binary files safely.
4. **Streaming Comment Detection (`scanner.ts`):**
   - Compiles a single optimized regex from configured tags matching common comment prefixes (`//`, `/*`, `*`, `#`, `--`, `<!--`, `;`, `%`) followed by `\b(TAG)\b(?:\([^)]+\))?\s*:?\s*(.*)`.
   - Processes files in bounded concurrency batches (16 files in flight) using `fs.promises.readFile` / `readline` streaming, yielding <150ms scans on typical 500-file repos.
   - Incremental single-file rescanning on `onDidSaveTextDocument` and `FileSystemWatcher` (`onDidCreate`, `onDidDelete`) so the TreeView stays instant without full-workspace rescans.
5. **One-Click `todo-tree.*` Migration (`todoTreeMigrator.ts`):**
   - Command `TodoPulse: Import Settings from Todo Tree` reads `todo-tree.general.tags`, `todo-tree.filtering.excludeGlobs`, `todo-tree.highlights.customHighlight`, and `todo-tree.regex.enableMultiLine` from VS Code settings and writes clean equivalents into `todopulse.*` settings with a summary toast.

---

## 6. Pro Features Technical Design

### 6.1 Git-Blame Author & Age Filtering (`src/pro/gitBlameService.ts`)
- Runs `git blame --porcelain -L <line>,<line> -- <relativePath>` (or single-file `git blame --porcelain -- <relativePath>` cached per file + mtime so a file with 15 TODOs only invokes `git` **once**).
- Gracefully handles non-git workspaces (returns `undefined` without crashing) and uncommitted lines (`00000000...` → `isUncommitted: true`, `ageDays: 0`).
- Supports filtering the sidebar TreeView by:
  - **Author** (QuickPick of all authors in repo)
  - **Stale Age** (`> 30 days`, `> 90 days`, `> 180 days`, or `Uncommitted / New`)
  - **Current Branch Diff** (`git diff --name-only $(git merge-base HEAD main)...HEAD`)

### 6.2 Local Tech-Debt Dashboard Webview (`src/ui/dashboardPanel.ts` + `webview/`)
- Strictly themed via `--vscode-*` CSS variables (automatic Dark, Light, High-Contrast).
- Strict CSP (`default-src 'none'; script-src 'nonce-...'; style-src 'unsafe-inline' ...`).
- Displays:
  - 4 KPI cards: Total Tasks, Stale (>90d), Uncommitted, Hotspot File.
  - Horizontal bar chart of Tag Distribution (`TODO`, `FIXME`, `BUG`, `HACK`, etc.).
  - Top 10 Hotspot Files table (click any row to reveal in Explorer / open file).
  - Top 20 Oldest / Stalest Tasks table with Author, Age badge, and click-to-jump to exact line.
  - Author Breakdown table + one-click **Export Markdown / CSV / JSON** buttons.

### 6.3 Sprint Report Exporter (`src/pro/sprintExporter.ts`)
- **Markdown:** Clean GFM table (`| Tag | File | Line | Author | Age (d) | Description |`) grouped with summary KPIs — ready to paste into GitHub Issues, PR descriptions, or Notion.
- **CSV:** Strict RFC-4180 escaping (double-quoted fields, escaped `""`, CRLF/LF clean) for Excel/Google Sheets/Jira import.
- **JSON:** Structured `{ generatedAt, workspace, summary, items }` payload for CI scripts.

---

## 7. Polar.sh Licensing & Offline-Grace Architecture

Reuses the exact hardened `LicenseManager` pattern proven in CaliberHTTP:
- **Polar Organization ID:** `c9b3a57f-c07f-4f81-b9b8-aa9f5b497a1e` (`bani`)
- **Public Client Endpoints (zero secret keys embedded):**
  - `POST https://api.polar.sh/v1/customer-portal/license-keys/activate`
  - `POST https://api.polar.sh/v1/customer-portal/license-keys/validate`
  - `POST https://api.polar.sh/v1/customer-portal/license-keys/deactivate`
- **Storage Keys:**
  - `context.secrets`: `todopulse.licenseKey`
  - `context.globalState`: `todopulse.licenseState`
- **Re-Validation & Grace Policy:**
  - Silent background re-validation every **72 hours** (`REVALIDATE_INTERVAL_MS`).
  - **14-day offline grace window** (`OFFLINE_GRACE_MS`) on transient network errors — never revokes Pro offline.
  - Explicit downgrade only on HTTP `400`/`404`/`422` or `status !== "granted"`.
- **Commands:** `todopulse.activateLicense`, `todopulse.deactivateLicense`, `todopulse.showLicenseStatus`.

---

## 8. Marketplace Compliance Checklist (VS Code + Open VSX)

- [ ] **PNG-Only Assets:** `store-assets/icon.png` (256×256 PNG) and all `README.md` screenshots in PNG (zero `.svg` files — `vsce package` rejects user SVGs).
- [ ] **HTTPS-Only URLs:** All links in `package.json`, `README.md`, and `CHANGELOG.md` use `https://`.
- [ ] **Required `package.json` Fields:** `publisher: "caliberhttp"`, `name: "todopulse"`, `displayName: "TodoPulse — Ripgrep-Free TODO & Tech-Debt Scanner"`, `engines.vscode: "^1.90.0"`, `categories: ["Other", "Linters", "Visualization"]`, `keywords: ["todo", "todo tree", "fixme", "ripgrep", "tech debt", "remote ssh", "comments", "tasks", "git blame"]`, `license: "MIT"`, `icon: "media/icon.png"`.
- [ ] **Zero-Telemetry Privacy Disclosure:** Explicitly documented in `README.md` and `website/privacy.html` (zero telemetry, zero external network calls except optional user-initiated Polar.sh license activation/validation).
- [ ] **Bundle Size:** `.vsix` packaged via `npx @vscode/vsce package` under `< 1.5 MB` with zero `node_modules` bloat.
