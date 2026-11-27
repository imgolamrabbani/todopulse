import fs from 'node:fs/promises';
import path from 'node:path';
import {
  IgnoreMatcher,
  bufferContainsNulByte,
} from './ignoreMatcher';
import {
  DEFAULT_TAGS,
  type ScanOptions,
  type ScanResult,
  type TodoItem,
} from './types';

function escapeTag(tag: string): string {
  return tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Compiles a single optimized regex that matches comment prefixes followed by a configured tag.
 * Supports: `//`, `/*`, `*`, `#`, `--`, `<!--`, `;`, `%`.
 */
export function buildTagRegex(tags: string[], caseSensitive: boolean): RegExp {
  const cleanTags = (tags.length > 0 ? tags : DEFAULT_TAGS)
    .map((t) => t.trim())
    .filter(Boolean)
    .map(escapeTag);
  const alternation = cleanTags.join('|');
  const pattern = `(?:\\/\\/|\\/\\*|\\*|#|--|<!--|;|%)\\s*\\b(${alternation})\\b(?:\\([^)]+\\))?\\s*:?\\s*(.*)`;
  return new RegExp(pattern, caseSensitive ? '' : 'i');
}

export function toPosixRelative(workspaceRoot: string, filePath: string): string {
  return path.relative(workspaceRoot, filePath).split(path.sep).join('/');
}

export function scanTextContent(
  content: string,
  filePath: string,
  workspaceRoot: string,
  regex: RegExp
): TodoItem[] {
  const relativePath = toPosixRelative(workspaceRoot, filePath);
  const lines = content.split(/\r?\n/);
  const items: TodoItem[] = [];

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const rawLine = lines[lineIdx];
    const match = regex.exec(rawLine);
    if (!match) continue;

    const matchedTag = match[1].toUpperCase();
    const rawBody = (match[2] ?? '')
      .replace(/\*\/\s*$/, '')
      .replace(/-->\s*$/, '')
      .trim();

    const tagOffsetInMatch = match[0].toUpperCase().indexOf(matchedTag);
    const column =
      match.index + (tagOffsetInMatch >= 0 ? tagOffsetInMatch : 0);

    items.push({
      id: `${relativePath}:${lineIdx}:${column}:${matchedTag}`,
      tag: matchedTag,
      text: rawBody || matchedTag,
      filePath,
      relativePath,
      line: lineIdx,
      column,
      lineText: rawLine.trim(),
    });
  }

  return items;
}

export async function scanSingleFile(
  filePath: string,
  options: ScanOptions,
  regex?: RegExp
): Promise<{ items: TodoItem[]; skipped: boolean }> {
  const compiled = regex ?? buildTagRegex(options.tags, options.caseSensitive);
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile() || stat.size > options.maxFileSizeBytes) {
      return { items: [], skipped: true };
    }
    const buf = await fs.readFile(filePath);
    if (bufferContainsNulByte(buf, 512)) {
      return { items: [], skipped: true };
    }
    const text = buf.toString('utf8');
    return {
      items: scanTextContent(text, filePath, options.workspaceRoot, compiled),
      skipped: false,
    };
  } catch {
    return { items: [], skipped: true };
  }
}

async function collectFilesNodeFs(
  dir: string,
  workspaceRoot: string,
  matcher: IgnoreMatcher,
  out: string[]
): Promise<void> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const rel = toPosixRelative(workspaceRoot, fullPath);
    if (entry.isDirectory()) {
      if (matcher.isIgnored(rel, true)) continue;
      await collectFilesNodeFs(fullPath, workspaceRoot, matcher, out);
    } else if (entry.isFile()) {
      if (matcher.isIgnored(rel, false)) continue;
      out.push(fullPath);
    }
  }
}

/**
 * Pure Node.js 20+ Ripgrep-Free Workspace Scanner.
 * Optionally accepts a `fileList` (e.g. from `vscode.workspace.findFiles`) or walks the filesystem directly.
 */
export async function scanWorkspace(
  options: ScanOptions,
  fileList?: string[],
  concurrency = 16
): Promise<ScanResult> {
  const start = performance.now();
  const matcher = await IgnoreMatcher.fromWorkspace(options.workspaceRoot, {
    respectGitignore: options.respectGitignore,
    excludeGlobs: options.excludeGlobs,
  });

  let candidates: string[];
  if (fileList) {
    candidates = fileList.filter((fp) => {
      const rel = toPosixRelative(options.workspaceRoot, fp);
      return !matcher.isIgnored(rel, false);
    });
  } else {
    candidates = [];
    await collectFilesNodeFs(
      options.workspaceRoot,
      options.workspaceRoot,
      matcher,
      candidates
    );
  }

  candidates.sort();
  const regex = buildTagRegex(options.tags, options.caseSensitive);

  const items: TodoItem[] = [];
  let filesScanned = 0;
  let filesSkipped = 0;

  // Bounded concurrency worker pool (default 16 in flight)
  let cursor = 0;
  const worker = async () => {
    while (cursor < candidates.length) {
      const idx = cursor++;
      const filePath = candidates[idx];
      const res = await scanSingleFile(filePath, options, regex);
      if (res.skipped) {
        filesSkipped++;
      } else {
        filesScanned++;
        if (res.items.length > 0) {
          items.push(...res.items);
        }
      }
    }
  };

  const workers = Array.from(
    { length: Math.min(concurrency, Math.max(1, candidates.length)) },
    () => worker()
  );
  await Promise.all(workers);

  items.sort(
    (a, b) =>
      a.relativePath.localeCompare(b.relativePath) ||
      a.line - b.line ||
      a.column - b.column
  );

  return {
    items,
    filesScanned,
    filesSkipped,
    durationMs: Math.round((performance.now() - start) * 100) / 100,
    scannedAtIso: new Date().toISOString(),
  };
}
