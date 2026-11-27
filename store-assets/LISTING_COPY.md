# TodoPulse — Marketplace Listing Copy (`LISTING_COPY.md`)

Ready-to-paste metadata, description, keywords, and privacy disclosures for **Visual Studio Code Marketplace** (publisher `caliberhttp`) and **Open VSX Registry**.

---

## 1. Marketplace Metadata

- **Display Name:** `TodoPulse — Ripgrep-Free TODO & Tech-Debt Scanner`
- **Extension ID:** `caliberhttp.todopulse`
- **Short Summary:**
  `Ripgrep-free comment & task scanner for VS Code, Remote-SSH, WSL & Cursor. Zero native binaries. 1-click todo-tree.* migration.`
- **Categories:** `Other`, `Linters`, `Visualization`
- **Keywords:** `todo`, `todo tree`, `fixme`, `ripgrep`, `tech debt`, `remote ssh`, `comments`, `tasks`, `git blame`
- **Assets Included (`products/todopulse/store-assets/`):**
  - `icon.png` (256×256 PNG — zero SVGs)
  - `banner.png` (1280×640 PNG)
  - `screenshot-1-tree.png` (1280×800 PNG)
  - `screenshot-2-dashboard.png` (1280×800 PNG)
  - `screenshot-3-blame-export.png` (1280×800 PNG)

---

## 2. Full Marketplace Description (Markdown)

```markdown
# TodoPulse — Ripgrep-Free TODO & Tech-Debt Scanner

**Never breaks on VS Code updates or Remote-SSH.**

Hit `Failed to find vscode-ripgrep` after updating VS Code or connecting over Remote-SSH? **TodoPulse** is a clean-room, **100% ripgrep-free** comment and task scanner built on pure Node.js 20+ and VS Code's native `workspace.findFiles` API—zero external binaries, zero path hacks.

---

## Why Developers Switch to TodoPulse

- **Zero Binary Dependencies:** Works identically on Desktop, **Remote-SSH**, **WSL**, **DevContainers**, **Codespaces**, **Cursor**, **Windsurf**, and **VS Code v1.122+**.
- **One-Click `todo-tree.*` Migration:** Run `TodoPulse: Import Settings from Todo Tree` to bring over your custom tags, exclude globs, and highlight colors in seconds.
- **Fast Streaming Scanner:** Respects `.gitignore` / `.vscodeignore`, skips lockfiles and binary files (NUL-byte detection), and rescans incrementally on file save.
- **Zero Telemetry, Zero Login:** 100% local execution.

---

## Free Forever ($0)

- Zero-config Activity Bar TreeView (group by **File**, **Tag**, or **Folder**; instant click-to-jump)
- Unlimited tags: `TODO`, `FIXME`, `BUG`, `HACK`, `NOTE`, `XXX` + custom regex & colors
- Inline gutter icons & editor highlight decorations
- Automatic `.gitignore` / `.vscodeignore` + binary file skipping
- Live incremental file-save rescanning & TreeView search/filter
- One-click `todo-tree.*` settings importer

---

## TodoPulse Pro (Optional Tech-Debt Power Tools)

Upgrade once (**$12 Early Bird** / **$15 Perpetual One-Time** or **$4/mo**) via Polar.sh—no cloud account required, with a **14-day offline grace cache**:

- **Git-Blame Author & Age Filtering:** Filter tasks by commit author, stale age (`>30d`, `>90d`, `>180d`), uncommitted changes, or current branch diff.
- **Local Tech-Debt Dashboard Webview:** Interactive KPIs, Tag Distribution chart, Top Hotspot Files leaderboard, and Oldest/Stalest Tasks table with click-to-jump.
- **Sprint & Audit Report Export:** One-click export to **Markdown** (GFM table), **RFC-4180 CSV** (Jira/Linear/Sheets), or **JSON**.

---

## Privacy & Security Disclosure

TodoPulse collects **zero telemetry**, **zero analytics**, and **zero crash reports**. All scanning, Git-blame queries, and tech-debt analytics run 100% locally on your machine. Outbound network calls occur only if you choose to activate or validate a Polar.sh Pro license key (`https://api.polar.sh/v1/customer-portal/license-keys/*`).
```
