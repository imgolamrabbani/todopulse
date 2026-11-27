import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  IgnoreMatcher,
  bufferContainsNulByte,
  parseIgnoreFileContent,
} from '../src/core/ignoreMatcher';
import {
  buildTagRegex,
  scanTextContent,
  scanWorkspace,
} from '../src/core/scanner';
import { migrateTodoTreeSettings } from '../src/core/todoTreeMigrator';
import { DEFAULT_TAGS } from '../src/core/types';

describe('Core: ignoreMatcher', () => {
  it('respects .gitignore rules, default dirs, binary extensions, and NUL-byte detection', () => {
    const rules = parseIgnoreFileContent(`
# comment
generated/
*.log
!important.log
`);
    const matcher = new IgnoreMatcher(rules, ['**/fixtures/**']);

    expect(matcher.isIgnored('node_modules/pkg/index.js')).toBe(true);
    expect(matcher.isIgnored('.git/HEAD')).toBe(true);
    expect(matcher.isIgnored('assets/logo.png')).toBe(true);
    expect(matcher.isIgnored('generated/schema.ts')).toBe(true);
    expect(matcher.isIgnored('debug.log')).toBe(true);
    expect(matcher.isIgnored('important.log')).toBe(false);
    expect(matcher.isIgnored('test/fixtures/sample.ts')).toBe(true);
    expect(matcher.isIgnored('src/index.ts')).toBe(false);

    expect(bufferContainsNulByte(Buffer.from([0x61, 0x00, 0x62]))).toBe(true);
    expect(bufferContainsNulByte(Buffer.from('plain utf8 text'))).toBe(false);
  });
});

describe('Core: ripgrep-free streaming scanner', () => {
  it('detects comment tags across JS, Python, SQL, HTML, and C-style block comments', () => {
    const regex = buildTagRegex([...DEFAULT_TAGS], false);
    const sample = `
// TODO: refactor auth middleware
/* FIXME(alice): handle edge case */
# BUG: off-by-one in pagination
-- HACK: temporary index hint
<!-- NOTE: keep banner accessible -->
const regularCode = "TODO inside string is not a comment";
`;
    const items = scanTextContent(sample, '/ws/src/app.ts', '/ws', regex);
    expect(items).toHaveLength(5);
    expect(items.map((i) => i.tag)).toEqual([
      'TODO',
      'FIXME',
      'BUG',
      'HACK',
      'NOTE',
    ]);
    expect(items[0].text).toBe('refactor auth middleware');
    expect(items[1].text).toBe('handle edge case');
    expect(items[4].text).toBe('keep banner accessible');
  });

  it('scans a real temp workspace skipping .gitignore, binary NUL files, and oversized files', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'todopulse-scan-'));
    try {
      await fs.writeFile(path.join(tmp, '.gitignore'), 'ignored_dir/\n');
      await fs.mkdir(path.join(tmp, 'src'), { recursive: true });
      await fs.mkdir(path.join(tmp, 'ignored_dir'), { recursive: true });
      await fs.mkdir(path.join(tmp, 'node_modules', 'dep'), { recursive: true });

      await fs.writeFile(
        path.join(tmp, 'src', 'index.ts'),
        '// TODO: implement cache\n// FIXME: memory leak\n'
      );
      await fs.writeFile(
        path.join(tmp, 'ignored_dir', 'skip.ts'),
        '// TODO: should be ignored by .gitignore\n'
      );
      await fs.writeFile(
        path.join(tmp, 'node_modules', 'dep', 'lib.js'),
        '// TODO: should be ignored in node_modules\n'
      );
      // Unknown extension containing NUL bytes
      await fs.writeFile(
        path.join(tmp, 'src', 'blob.dat'),
        Buffer.concat([Buffer.from([0x00, 0x01]), Buffer.from('// TODO: bin')])
      );
      // Oversized file (> 100 bytes limit in test)
      await fs.writeFile(
        path.join(tmp, 'src', 'huge.txt'),
        '// TODO: oversized\n' + 'x'.repeat(300)
      );

      const result = await scanWorkspace({
        workspaceRoot: tmp,
        tags: [...DEFAULT_TAGS],
        caseSensitive: false,
        excludeGlobs: [],
        maxFileSizeBytes: 200,
        respectGitignore: true,
      });

      expect(result.items).toHaveLength(2);
      expect(result.items.map((i) => i.tag)).toEqual(['TODO', 'FIXME']);
      expect(result.filesScanned).toBe(2); // .gitignore + src/index.ts
      expect(result.filesSkipped).toBe(2); // blob.dat + huge.txt
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});

describe('Core: todoTreeMigrator', () => {
  it('migrates legacy todo-tree.* tags, excludeGlobs, and customHighlight colors', () => {
    const migrated = migrateTodoTreeSettings({
      tags: ['TODO', 'REVIEW', 'todo'],
      excludeGlobs: ['**/dist/**', '**/legacy/**'],
      customHighlight: {
        REVIEW: { background: '#10B981' },
      },
      regexCaseSensitive: true,
    });

    expect(migrated.tags).toEqual(['TODO', 'REVIEW']);
    expect(migrated.excludeGlobs).toEqual(['**/dist/**', '**/legacy/**']);
    expect(migrated.tagColors.REVIEW).toBe('#10B981');
    expect(migrated.caseSensitive).toBe(true);
    expect(migrated.importedFields).toEqual([
      'tags',
      'excludeGlobs',
      'tagColors',
      'caseSensitive',
    ]);
  });
});
