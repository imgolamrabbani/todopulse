---
title: "Why Your VS Code TODO Tree Broke on v1.122+ & Remote-SSH (And How We Built a Ripgrep-Free Replacement in Pure Node 20)"
published: true
tags: vscode, typescript, devtools, productivity
---

If you opened VS Code after updating to `v1.122+`—or connected to a Remote-SSH, WSL, or DevContainer workspace—and saw `Todo-Tree: Failed to find vscode-ripgrep`, you ran into a structural fragility in how legacy extensions locate native binaries.

`Gruntfuggly.todo-tree` (nearly 8M installs, unmaintained since 2023) shells out to VS Code's internal ripgrep binary. When VS Code migrated its internal binary packaging to `@vscode/ripgrep-universal` and shifted where remote/extension host binaries live across platforms, hardcoded binary path resolution broke.

Instead of patching another fragile path lookup, we built **[TodoPulse](https://imgolamrabbani.github.io/todopulse/)**: a 100% ripgrep-free comment & task scanner written in strict TypeScript using pure Node.js 20+ built-ins. Here is how it works under the hood.

---

## 1. Why `@vscode/ripgrep-universal` Breaks Across Updates & Remotes

Extensions that shell out to VS Code's bundled `rg` binary inherit three brittle assumptions:

1. **Internal layout stability:** VS Code's `node_modules` layout inside `resources/app/` is an implementation detail, not a public extension API. Moving from `vscode-ripgrep` to `@vscode/ripgrep-universal` changes binary names and directory nesting.
2. **Host vs. Remote divergence:** On Remote-SSH, WSL, and DevContainers, the extension host runs inside `~/.vscode-server` on the remote OS/architecture (e.g., `linux-arm64` vs. local `darwin-arm64`). Any fallback path that assumes local desktop paths fails silently or throws `ENOENT`.
3. **Subprocess spawn overhead & quoting:** Spawning a native process per incremental file save or passing complex custom tag regexes across shell boundaries introduces platform-specific escaping bugs.

Eliminating the external binary entirely removes all three failure modes. If the VS Code Extension Host is running Node 20+, the scanner works identically on macOS, Windows, Linux, Remote-SSH, WSL, and DevContainers.

---

## 2. Pure Node 20+ Scanning: `.gitignore`, NUL-Byte Skipping & Bounded Concurrency

The common objection to a pure-JS/TS scanner is performance: *"Won't reading every file in Node stall on `node_modules` or 50 MB minified bundles?"*

Only if you scan naively. In `scanner.ts` and `ignoreMatcher.ts`, TodoPulse keeps workspace scans fast and predictable with four layers of defense:

### Layer 1: `.gitignore` & `.vscodeignore` + Default Prune Sets
Before touching file contents, `IgnoreMatcher.fromWorkspace()` loads `.gitignore` and `.vscodeignore` rules (converting globs to anchored/unanchored `RegExp`s via `globToRegExp()`, including `!` negation rules) alongside `DEFAULT_IGNORED_DIRS` (`.git`, `node_modules`, `dist`, `build`, `.next`, `target`, `.venv`, `coverage`) and `DEFAULT_IGNORED_FILES` (lockfiles). Directory pruning happens **before** descending into subdirectories, so `node_modules` is never traversed.

### Layer 2: Extension & Size Gates + 512-Byte NUL-Byte Binary Check
In `scanSingleFile()`:
1. `BINARY_EXTENSIONS` skips known binary formats (`.png`, `.wasm`, `.vsix`, `.pdf`, `.sqlite`, etc.) before `stat()`.
2. `stat.size > options.maxFileSizeBytes` (default `1_048_576` bytes / 1 MB) skips huge generated or minified artifacts.
3. For everything else, `bufferContainsNulByte(buf, 512)` inspects the first 512 bytes for `0x00`. Any binary file with an unfamiliar extension is aborted before UTF-8 decoding.

### Layer 3: Single Compiled Comment-Prefix Regex
Rather than running one regex per tag, `buildTagRegex()` compiles a single alternation pattern anchored to comment prefixes (`//`, `/*`, `*`, `#`, `--`, `<!--`, `;`, `%`):

```ts
const pattern = `(?:\\/\\/|\\/\\*|\\*|#|--|<!--|;|%)\\s*\\b(${alternation})\\b(?:\\([^)]+\\))?\\s*:?\\s*(.*)`;
```

This matches `// TODO: fix`, `# FIXME(auth): rotate key`, `-- HACK`, and `<!-- BUG -->` in a single pass per line without false-positiving on identifiers like `todoList` or `getTodoItems()`.

### Layer 4: Bounded Concurrency Worker Pool & Incremental Save Rescanning
`scanWorkspace()` uses a 16-worker in-flight pool (`Promise.all` over a shared cursor) so large repos saturate disk I/O cleanly without hitting `EMFILE` file descriptor limits. After the initial workspace scan, saving a file only triggers `scanSingleFile()` on that single URI and patches the in-memory index—zero full-workspace rescans on save.

---

## 3. Powering Local Tech-Debt Analytics via `git blame --porcelain`

Finding `TODO`s is table stakes; knowing whether a `FIXME` was written yesterday or three years ago is what makes it actionable.

In `gitBlameService.ts`, TodoPulse enriches `TodoItem`s on demand using `execFile('git', ['blame', '--porcelain', '--', relPath])` (note `execFile`, not `exec`, avoiding shell injection):

- **Single call per file:** Items are grouped by `relativePath` so `git blame` runs at most once per file containing TODOs.
- **Mtime-keyed cache:** `CachedFileBlame` stores `{ mtimeMs, lines: Map<number, GitBlameMeta> }`. If a file hasn't changed on disk, re-opening the dashboard hits memory in `O(1)`.
- **Porcelain commit deduplication:** `parseGitBlamePorcelain()` caches `{ author, authorEmail, authorTimeSec }` by 40-char commit SHA as it streams the output, mapping 1-based Git line numbers to 0-based editor lines and flagging `00000000...` hashes as `Uncommitted`.

From there, `debtAnalytics.ts` computes hotspot files, tag distributions, author breakdowns, and stale buckets (`>30d`, `>90d`), and `sprintExporter.ts` exports clean Markdown tables, RFC-4180 CSV, or JSON for sprint planning.

---

## 4. Transparent Free vs. Pro Split (Zero Login, Zero Telemetry)

We built TodoPulse so every core feature you relied on in `todo-tree` is **Free Forever** with zero login and zero telemetry:

- **Free ($0 Forever):** Ripgrep-free pure Node 20+ scanner, Activity Bar TreeView (group by File, Tag, or Folder), unlimited custom tags/colors, `.gitignore`/`.vscodeignore` + binary skipping, inline gutter icons & editor highlights, incremental save rescanning, and a one-click `todo-tree.*` settings migrator.
- **Pro ($12 Early Bird one-time / $4/mo):** Git-blame author & stale-age filtering (`>30d/>90d/>180d`), branch/uncommitted diff filter, Local Tech-Debt Dashboard Webview, and Markdown/CSV/JSON sprint exports.

Pro licensing uses Polar.sh (`api.polar.sh`) with OS-keychain `SecretStorage`, a 72-hour local cache, and a **14-day offline grace window**—zero background phone-home in Free, and zero lockouts when offline in Pro.

---

## Try TodoPulse

- **GitHub Repository:** [github.com/imgolamrabbani/todopulse](https://github.com/imgolamrabbani/todopulse)
- **Direct VSIX (`v1.0.0`) for VS Code, Cursor, Windsurf & VSCodium:** [GitHub Release v1.0.0](https://github.com/imgolamrabbani/todopulse/releases/tag/v1.0.0) (`code --install-extension todopulse-1.0.0.vsix`)
- **Website & Docs:** [imgolamrabbani.github.io/todopulse](https://imgolamrabbani.github.io/todopulse/)
- **Optional Pro License:** [$12 Early Bird One-Time](https://buy.polar.sh/polar_cl_wsM9r9y1kBAy9ef0mBAL5EnlLwSt3E8MHYs5S0n7F0C) or [$4/month](https://buy.polar.sh/polar_cl_yqypNcBuYHVgXcdoyuYAbtzASrxRsBHZ57HvH3B6efr)

If you have a custom comment syntax or monorepo `.gitignore` edge case, open an issue on GitHub—we're actively shipping v1.x patches.
