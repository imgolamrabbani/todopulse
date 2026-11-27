import fs from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  'vendor',
  '__pycache__',
  'target',
  '.venv',
  'venv',
  '.cache',
  'coverage',
]);

export const DEFAULT_IGNORED_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'Cargo.lock',
  'poetry.lock',
  'composer.lock',
  'Gemfile.lock',
]);

export const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
  '.ico',
  '.svg',
  '.pdf',
  '.zip',
  '.tar',
  '.gz',
  '.7z',
  '.rar',
  '.vsix',
  '.wasm',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.bin',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.otf',
  '.mp3',
  '.mp4',
  '.mov',
  '.avi',
  '.webm',
  '.sqlite',
  '.db',
  '.pyc',
  '.class',
  '.jar',
]);

interface CompiledRule {
  negated: boolean;
  dirOnly: boolean;
  regex: RegExp;
}

function escapeRegex(str: string): string {
  return str.replace(/[.+^${}()|[\]\\]/g, '\\$&');
}

export function globToRegExp(pattern: string): RegExp {
  let clean = pattern.trim().replace(/\\/g, '/');
  const anchored = clean.startsWith('/');
  if (anchored) clean = clean.slice(1);
  if (clean.endsWith('/')) clean = clean.slice(0, -1);

  let regexStr = '';
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '*') {
      if (clean[i + 1] === '*') {
        if (clean[i + 2] === '/') {
          regexStr += '(?:.*/)?';
          i += 2;
        } else {
          regexStr += '.*';
          i += 1;
        }
      } else {
        regexStr += '[^/]*';
      }
    } else if (ch === '?') {
      regexStr += '[^/]';
    } else {
      regexStr += escapeRegex(ch);
    }
  }

  const hasSlash = clean.includes('/');
  if (anchored || hasSlash) {
    return new RegExp(`^${regexStr}(?:/.*)?$`);
  }
  return new RegExp(`(?:^|/)${regexStr}(?:/.*)?$`);
}

export function parseIgnoreFileContent(content: string): CompiledRule[] {
  const rules: CompiledRule[] = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    let pattern = trimmed;
    let negated = false;
    if (pattern.startsWith('!')) {
      negated = true;
      pattern = pattern.slice(1);
    }
    const dirOnly = pattern.endsWith('/');
    rules.push({
      negated,
      dirOnly,
      regex: globToRegExp(pattern),
    });
  }
  return rules;
}

export class IgnoreMatcher {
  private readonly rules: CompiledRule[];
  private readonly extraGlobs: RegExp[];

  constructor(rules: CompiledRule[] = [], excludeGlobs: string[] = []) {
    this.rules = rules;
    this.extraGlobs = excludeGlobs
      .map((g) => g.trim())
      .filter(Boolean)
      .map(globToRegExp);
  }

  static async fromWorkspace(
    workspaceRoot: string,
    options: { respectGitignore: boolean; excludeGlobs: string[] }
  ): Promise<IgnoreMatcher> {
    const rules: CompiledRule[] = [];
    if (options.respectGitignore) {
      for (const ignoreFile of ['.gitignore', '.vscodeignore']) {
        try {
          const content = await fs.readFile(
            path.join(workspaceRoot, ignoreFile),
            'utf8'
          );
          rules.push(...parseIgnoreFileContent(content));
        } catch {
          // Ignore missing files
        }
      }
    }
    return new IgnoreMatcher(rules, options.excludeGlobs);
  }

  isIgnored(relativePosixPath: string, isDirectory = false): boolean {
    const normalized = relativePosixPath
      .replace(/\\/g, '/')
      .replace(/^\/+/, '');
    if (!normalized) return false;

    const segments = normalized.split('/');
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const isLast = i === segments.length - 1;
      if ((!isLast || isDirectory) && DEFAULT_IGNORED_DIRS.has(seg)) {
        return true;
      }
    }

    if (!isDirectory) {
      const base = segments[segments.length - 1];
      if (DEFAULT_IGNORED_FILES.has(base)) {
        return true;
      }
      const ext = path.extname(base).toLowerCase();
      if (BINARY_EXTENSIONS.has(ext)) {
        return true;
      }
    }

    for (const rx of this.extraGlobs) {
      if (rx.test(normalized)) {
        return true;
      }
    }

    let ignored = false;
    for (const rule of this.rules) {
      if (rule.dirOnly && !isDirectory) {
        // Check if any parent directory matches
        let parentMatched = false;
        for (let i = 1; i < segments.length; i++) {
          const parentPath = segments.slice(0, i).join('/');
          if (rule.regex.test(parentPath)) {
            parentMatched = true;
            break;
          }
        }
        if (parentMatched) {
          ignored = !rule.negated;
        }
        continue;
      }
      if (rule.regex.test(normalized)) {
        ignored = !rule.negated;
      }
    }

    return ignored;
  }
}

export function bufferContainsNulByte(buf: Buffer, checkBytes = 512): boolean {
  const limit = Math.min(buf.length, checkBytes);
  for (let i = 0; i < limit; i++) {
    if (buf[i] === 0) {
      return true;
    }
  }
  return false;
}
