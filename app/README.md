# TodoPulse — Ripgrep-Free TODO & Tech-Debt Scanner

**Ripgrep-Free Comment & Task Scanner for VS Code. Never breaks on VS Code updates or Remote-SSH.**

Built as a clean-room, zero-binary-dependency replacement for legacy ripgrep-based TODO extensions that break on VS Code v1.122+, Remote-SSH, WSL, DevContainers, and Codespaces.

## Why TodoPulse?

- **100% Ripgrep-Free Pure Node.js 20+ Scanner:** Zero external binaries, zero `@vscode/ripgrep-universal` path crashes. Works identically everywhere VS Code runs.
- **Zero-Config Sidebar TreeView:** Automatically discovers `TODO`, `FIXME`, `BUG`, `HACK`, `NOTE`, `XXX`, and custom tags grouped by File, Tag, or Folder with instant click-to-jump.
- **Smart `.gitignore` & Binary Filtering:** Respects `.gitignore` and `.vscodeignore`, skips `node_modules`/lockfiles/minified bundles (>1 MB), and detects binary NUL bytes automatically.
- **One-Click `todo-tree.*` Migration:** Run **`TodoPulse: Import Settings from Todo Tree`** to migrate your existing tags, excludes, and custom highlight colors in seconds.

## Free vs. Pro

| Capability | Free ($0 Forever) | Pro ($12 Early Bird / $15 One-Time / $4 mo) |
|---|---|---|
| Ripgrep-free streaming scanner (Desktop, Remote-SSH, WSL, DevContainers) | Included | Included |
| Sidebar TreeView (File / Tag / Folder grouping + click-to-jump) | Included | Included |
| Built-in & custom tags + inline editor highlight decorations | Included | Included |
| `.gitignore` / `.vscodeignore` + binary skipping + `todo-tree.*` migrator + **1-Click GitHub Issue Generator** | Included | Included |
| **Git-Blame Author, Stale Age (>30d/>90d/>180d) & Branch Diff Filtering** | — | Included |
| **Local Tech-Debt Dashboard Webview** (Hotspots, Stalest TODOs, Tag Chart, Authors) | — | Included |
| **Sprint & Audit Report Export** (Markdown table, RFC-4180 CSV, JSON) | — | Included |

## Privacy & Security Disclosure

- **Zero Telemetry:** TodoPulse collects zero analytics, zero crash reports, and zero source-code metadata.
- **100% Local Processing:** All scanning, Git-blame analysis, and Tech-Debt Dashboard rendering run strictly on your machine.
- **Network Access:** Zero outbound network calls except optional, user-initiated Polar.sh license key activation/validation (with a 14-day offline grace cache).

Homepage & Privacy Policy: [https://imgolamrabbani.github.io/todopulse/](https://imgolamrabbani.github.io/todopulse/)
