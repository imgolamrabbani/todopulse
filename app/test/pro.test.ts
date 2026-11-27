import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import type { TodoItem } from '../src/core/types';
import { computeDebtAnalytics } from '../src/pro/debtAnalytics';
import {
  GitBlameService,
  parseGitBlamePorcelain,
} from '../src/pro/gitBlameService';
import {
  exportCsvReport,
  exportJsonReport,
  exportMarkdownReport,
} from '../src/pro/sprintExporter';

const execFileAsync = promisify(execFile);

describe('Pro: gitBlameService', () => {
  it('parses git blame --porcelain output including uncommitted lines', () => {
    const nowMs = Date.UTC(2026, 10, 27);
    const oldEpochSec = Math.floor(Date.UTC(2026, 7, 1) / 1000);
    const samplePorcelain = [
      'abcdef1234567890abcdef1234567890abcdef12 1 1 1',
      'author Ada Lovelace',
      'author-mail <ada@example.com>',
      `author-time ${oldEpochSec}`,
      'author-tz +0000',
      'filename src/engine.ts',
      '\t// TODO: optimize loop',
      '0000000000000000000000000000000000000000 2 2 1',
      'author Not Committed Yet',
      'author-mail <not.committed.yet>',
      `author-time ${Math.floor(nowMs / 1000)}`,
      'filename src/engine.ts',
      '\t// FIXME: draft change',
    ].join('\n');

    const map = parseGitBlamePorcelain(samplePorcelain, nowMs);
    const line0 = map.get(0);
    const line1 = map.get(1);

    expect(line0?.commitHash).toBe('abcdef12');
    expect(line0?.author).toBe('Ada Lovelace');
    expect(line0?.isUncommitted).toBe(false);
    expect(line0?.ageDays).toBeGreaterThan(100);

    expect(line1?.isUncommitted).toBe(true);
    expect(line1?.author).toBe('Uncommitted');
    expect(line1?.ageDays).toBe(0);
  });

  it('enriches TodoItems from a real temporary git repo and handles non-git dirs gracefully', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'todopulse-git-'));
    try {
      await execFileAsync('git', ['init'], { cwd: tmp });
      await execFileAsync('git', ['config', 'user.name', 'Test Dev'], { cwd: tmp });
      await execFileAsync('git', ['config', 'user.email', 'dev@test.local'], { cwd: tmp });

      const filePath = path.join(tmp, 'app.ts');
      await fs.writeFile(filePath, '// TODO: committed task\n');
      await execFileAsync('git', ['add', 'app.ts'], { cwd: tmp });
      await execFileAsync('git', ['commit', '-m', 'init'], { cwd: tmp });

      const svc = new GitBlameService();
      const items: TodoItem[] = [
        {
          id: 'app.ts:0:3:TODO',
          tag: 'TODO',
          text: 'committed task',
          filePath,
          relativePath: 'app.ts',
          line: 0,
          column: 3,
          lineText: '// TODO: committed task',
        },
      ];

      const enriched = await svc.enrichItems(tmp, items);
      expect(enriched[0].gitBlame?.author).toBe('Test Dev');
      expect(enriched[0].gitBlame?.isUncommitted).toBe(false);

      // Non-git directory should not throw
      const nonGit = await fs.mkdtemp(path.join(os.tmpdir(), 'todopulse-nogit-'));
      try {
        const res = await svc.enrichItems(nonGit, items);
        expect(res).toHaveLength(1);
      } finally {
        await fs.rm(nonGit, { recursive: true, force: true });
      }
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});

describe('Pro: debtAnalytics & sprintExporter', () => {
  const sampleItems: TodoItem[] = [
    {
      id: 'src/a.ts:0:3:FIXME',
      tag: 'FIXME',
      text: 'fix race, "quoted" edge case',
      filePath: '/ws/src/a.ts',
      relativePath: 'src/a.ts',
      line: 0,
      column: 3,
      lineText: '// FIXME: fix race, "quoted" edge case',
      gitBlame: {
        commitHash: '11111111',
        author: 'Alice',
        authorEmail: 'alice@dev.io',
        authoredAtIso: '2026-01-01T00:00:00.000Z',
        ageDays: 120,
        isUncommitted: false,
      },
    },
    {
      id: 'src/a.ts:5:3:TODO',
      tag: 'TODO',
      text: 'add unit test',
      filePath: '/ws/src/a.ts',
      relativePath: 'src/a.ts',
      line: 5,
      column: 3,
      lineText: '// TODO: add unit test',
      gitBlame: {
        commitHash: '00000000',
        author: 'Uncommitted',
        authorEmail: '',
        authoredAtIso: '2026-11-27T00:00:00.000Z',
        ageDays: 0,
        isUncommitted: true,
      },
    },
    {
      id: 'src/b.ts:10:3:TODO',
      tag: 'TODO',
      text: 'cleanup legacy helper',
      filePath: '/ws/src/b.ts',
      relativePath: 'src/b.ts',
      line: 10,
      column: 3,
      lineText: '// TODO: cleanup legacy helper',
      gitBlame: {
        commitHash: '22222222',
        author: 'Bob',
        authorEmail: 'bob@dev.io',
        authoredAtIso: '2026-10-01T00:00:00.000Z',
        ageDays: 45,
        isUncommitted: false,
      },
    },
  ];

  it('computes tag distribution, hotspot files, stale counts, and oldest items', () => {
    const summary = computeDebtAnalytics(sampleItems);
    expect(summary.totalCount).toBe(3);
    expect(summary.staleOver90Days).toBe(1);
    expect(summary.staleOver30Days).toBe(2);
    expect(summary.uncommittedCount).toBe(1);
    expect(summary.hotspots[0]).toMatchObject({
      relativePath: 'src/a.ts',
      count: 2,
    });
    expect(summary.oldestItems[0].id).toBe('src/a.ts:0:3:FIXME');
    expect(summary.byTag[0]).toMatchObject({ tag: 'TODO', count: 2 });
  });

  it('exports valid Markdown, RFC-4180 CSV, and JSON sprint reports', () => {
    const md = exportMarkdownReport(sampleItems, 'my-repo');
    expect(md).toContain('# TodoPulse Sprint & Tech-Debt Report — my-repo');
    expect(md).toContain('| `FIXME` | `src/a.ts` | 1 | Alice | 120 |');

    const csv = exportCsvReport(sampleItems);
    expect(csv).toContain('"fix race, ""quoted"" edge case"');
    expect(csv.split('\r\n')[0]).toBe(
      'Tag,File,Line,Column,Author,AgeDays,Commit,Description'
    );

    const json = JSON.parse(exportJsonReport(sampleItems, 'my-repo'));
    expect(json.workspace).toBe('my-repo');
    expect(json.summary.totalCount).toBe(3);
    expect(json.items).toHaveLength(3);
  });
});
