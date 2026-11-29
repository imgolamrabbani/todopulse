# Changelog

## [1.1.0] - 2026-11-29

### Added
- **1-Click GitHub Issue Generator (Free):**
  - New command **`TodoPulse: Create GitHub Issue from Task`** (`todopulse.createGithubIssue`, also available inline on every task in the sidebar TreeView) extracts the surrounding code snippet, infers the Markdown fence language, reads your GitHub `origin` remote, and opens a prefilled GitHub Issue URL (or copies clean Issue Markdown to your clipboard when offline / non-GitHub).

## [1.0.0] - 2026-11-27

### Added
- **Ripgrep-Free Core Scanner (Free Forever):**
  - Pure Node.js 20+ streaming scanner with bounded concurrency and incremental file-save rescanning — zero ripgrep or native binaries.
  - Built-in `.gitignore` / `.vscodeignore` parser, binary extension + NUL-byte skipping, and 1 MB file size guard.
  - Activity Bar TreeView grouped by File, Tag, or Folder with search filter and inline editor highlight decorations.
  - One-click `TodoPulse: Import Settings from Todo Tree` migrator.
- **Pro Tech-Debt Suite:**
  - Batched `git blame --porcelain` author, stale age (`>30d`, `>90d`, `>180d`, uncommitted), and current branch diff filtering.
  - Local Tech-Debt Dashboard Webview themed with `--vscode-*` CSS variables and strict nonce CSP.
  - One-click Markdown, RFC-4180 CSV, and JSON Sprint Report exporter.
  - Polar.sh offline-resilient licensing (72h cache + 14-day offline grace).
