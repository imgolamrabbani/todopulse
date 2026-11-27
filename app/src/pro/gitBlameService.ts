import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import { promisify } from 'node:util';
import type { GitBlameMeta, TodoItem } from '../core/types';

const execFileAsync = promisify(execFile);

interface CachedFileBlame {
  mtimeMs: number;
  lines: Map<number, GitBlameMeta>; // 0-based line -> blame meta
}

export function parseGitBlamePorcelain(
  output: string,
  nowMs = Date.now()
): Map<number, GitBlameMeta> {
  const result = new Map<number, GitBlameMeta>();
  const lines = output.split(/\r?\n/);

  let currentHash = '';
  let currentLine = -1;
  let author = 'Unknown';
  let authorEmail = '';
  let authorTimeSec = 0;

  const commitMetaCache = new Map<
    string,
    { author: string; authorEmail: string; authorTimeSec: number }
  >();

  for (const line of lines) {
    const headerMatch = line.match(/^([0-9a-f]{40})\s+\d+\s+(\d+)(?:\s+\d+)?$/);
    if (headerMatch) {
      currentHash = headerMatch[1];
      currentLine = Number(headerMatch[2]) - 1; // Convert 1-based git line to 0-based
      const cached = commitMetaCache.get(currentHash);
      if (cached) {
        author = cached.author;
        authorEmail = cached.authorEmail;
        authorTimeSec = cached.authorTimeSec;
      } else {
        author = 'Unknown';
        authorEmail = '';
        authorTimeSec = 0;
      }
      continue;
    }

    if (line.startsWith('author ')) {
      author = line.slice(7).trim();
    } else if (line.startsWith('author-mail ')) {
      authorEmail = line.slice(12).trim().replace(/^<|>$/g, '');
    } else if (line.startsWith('author-time ')) {
      authorTimeSec = Number(line.slice(12).trim()) || 0;
    } else if (line.startsWith('\t') && currentLine >= 0 && currentHash) {
      commitMetaCache.set(currentHash, { author, authorEmail, authorTimeSec });
      const isUncommitted = /^0+$/.test(currentHash);
      const authoredMs = authorTimeSec > 0 ? authorTimeSec * 1000 : nowMs;
      const ageDays = isUncommitted
        ? 0
        : Math.max(0, Math.floor((nowMs - authoredMs) / 86_400_000));

      result.set(currentLine, {
        commitHash: currentHash.slice(0, 8),
        author: isUncommitted ? 'Uncommitted' : author,
        authorEmail,
        authoredAtIso: new Date(authoredMs).toISOString(),
        ageDays,
        isUncommitted,
      });
    }
  }

  return result;
}

export class GitBlameService {
  private readonly cache = new Map<string, CachedFileBlame>();

  clearCache(): void {
    this.cache.clear();
  }

  async enrichItems(
    workspaceRoot: string,
    items: TodoItem[],
    nowMs = Date.now()
  ): Promise<TodoItem[]> {
    if (items.length === 0) return items;

    // Group unique relative paths so git blame is called at most once per file
    const uniqueFiles = new Set<string>(items.map((i) => i.relativePath));
    const fileBlames = new Map<string, Map<number, GitBlameMeta>>();

    for (const relPath of uniqueFiles) {
      const sampleItem = items.find((i) => i.relativePath === relPath);
      if (!sampleItem) continue;
      const blameMap = await this.getFileBlame(
        workspaceRoot,
        sampleItem.filePath,
        relPath,
        nowMs
      );
      if (blameMap) {
        fileBlames.set(relPath, blameMap);
      }
    }

    return items.map((item) => {
      const blameMap = fileBlames.get(item.relativePath);
      const meta = blameMap?.get(item.line);
      return meta ? { ...item, gitBlame: meta } : item;
    });
  }

  async getBranchDiffFiles(workspaceRoot: string): Promise<Set<string>> {
    const changed = new Set<string>();
    try {
      // Uncommitted working tree + staged changes
      const { stdout: statusOut } = await execFileAsync(
        'git',
        ['status', '--porcelain'],
        { cwd: workspaceRoot, timeout: 5000 }
      );
      for (const line of statusOut.split(/\r?\n/)) {
        if (line.length > 3) {
          const p = line.slice(3).trim().replace(/^"(.*)"$/, '$1');
          if (p) changed.add(p.replace(/\\/g, '/'));
        }
      }

      // Try diff against main or master merge-base
      for (const baseBranch of ['main', 'master']) {
        try {
          const { stdout: mergeBase } = await execFileAsync(
            'git',
            ['merge-base', 'HEAD', baseBranch],
            { cwd: workspaceRoot, timeout: 5000 }
          );
          const baseSha = mergeBase.trim();
          if (baseSha) {
            const { stdout: diffOut } = await execFileAsync(
              'git',
              ['diff', '--name-only', `${baseSha}...HEAD`],
              { cwd: workspaceRoot, timeout: 5000 }
            );
            for (const f of diffOut.split(/\r?\n/)) {
              const clean = f.trim();
              if (clean) changed.add(clean.replace(/\\/g, '/'));
            }
            break;
          }
        } catch {
          // Base branch not present, try next
        }
      }
    } catch {
      // Not a git repo or git unavailable
    }
    return changed;
  }

  private async getFileBlame(
    workspaceRoot: string,
    absolutePath: string,
    relativePath: string,
    nowMs: number
  ): Promise<Map<number, GitBlameMeta> | null> {
    try {
      const stat = await fs.stat(absolutePath);
      const cached = this.cache.get(relativePath);
      if (cached && cached.mtimeMs === stat.mtimeMs) {
        return cached.lines;
      }

      const { stdout } = await execFileAsync(
        'git',
        ['blame', '--porcelain', '--', relativePath],
        {
          cwd: workspaceRoot,
          maxBuffer: 10 * 1024 * 1024,
          timeout: 8000,
        }
      );

      const parsed = parseGitBlamePorcelain(stdout, nowMs);
      this.cache.set(relativePath, { mtimeMs: stat.mtimeMs, lines: parsed });
      return parsed;
    } catch {
      // Non-git workspace, untracked file, or git not installed
      return null;
    }
  }
}
