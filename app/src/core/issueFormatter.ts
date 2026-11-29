import path from 'node:path';
import type { TodoItem } from './types';

export interface GithubRemote {
  owner: string;
  repo: string;
}

export interface FormattedGithubIssue {
  title: string;
  body: string;
  labels: string[];
  issueUrl?: string;
}

const EXT_TO_LANG: Record<string, string> = {
  '.ts': 'ts',
  '.tsx': 'tsx',
  '.mts': 'ts',
  '.cts': 'ts',
  '.js': 'js',
  '.jsx': 'jsx',
  '.mjs': 'js',
  '.cjs': 'js',
  '.py': 'python',
  '.php': 'php',
  '.go': 'go',
  '.rs': 'rust',
  '.java': 'java',
  '.kt': 'kotlin',
  '.rb': 'ruby',
  '.cs': 'csharp',
  '.cpp': 'cpp',
  '.c': 'c',
  '.h': 'c',
  '.swift': 'swift',
  '.sh': 'bash',
  '.bash': 'bash',
  '.zsh': 'bash',
  '.sql': 'sql',
  '.css': 'css',
  '.scss': 'scss',
  '.html': 'html',
  '.xml': 'xml',
  '.json': 'json',
  '.yml': 'yaml',
  '.yaml': 'yaml',
  '.toml': 'toml',
  '.md': 'markdown',
};

export function inferCodeFenceLanguage(relativePath: string): string {
  const ext = path.extname(relativePath).toLowerCase();
  return EXT_TO_LANG[ext] ?? '';
}

/**
 * Parses SSH or HTTPS GitHub remote URLs into `{ owner, repo }`.
 */
export function parseGithubRemote(remoteUrl: string): GithubRemote | null {
  const trimmed = remoteUrl.trim();
  if (!trimmed) return null;

  // git@github.com:owner/repo.git
  const sshMatch = trimmed.match(
    /^git@github\.com:([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+?)(?:\.git)?$/i
  );
  if (sshMatch) {
    return { owner: sshMatch[1], repo: sshMatch[2] };
  }

  // ssh://git@github.com/owner/repo.git or https://github.com/owner/repo(.git)
  const urlMatch = trimmed.match(
    /^(?:https?|ssh):\/\/(?:[^@]+@)?github\.com\/([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+?)(?:\.git)?\/?$/i
  );
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }

  return null;
}

function defaultLabelsForTag(tag: string): string[] {
  switch (tag.toUpperCase()) {
    case 'BUG':
    case 'FIXME':
      return ['bug'];
    case 'HACK':
    case 'XXX':
      return ['tech-debt'];
    default:
      return ['enhancement'];
  }
}

export function formatGithubIssue(
  item: TodoItem,
  options: { snippet?: string; remoteUrl?: string } = {}
): FormattedGithubIssue {
  const cleanText = item.text.trim() || `${item.tag} in ${item.relativePath}`;
  const title = `[${item.tag}] ${cleanText}`.slice(0, 140);
  const lineNumber = item.line + 1;
  const lang = inferCodeFenceLanguage(item.relativePath);
  const codeBlock = (options.snippet?.trim() || item.lineText).trim();

  const metaLines = [
    `- **Tag:** \`${item.tag}\``,
    `- **Location:** \`${item.relativePath}:${lineNumber}\``,
  ];
  if (item.gitBlame) {
    metaLines.push(
      `- **Git Blame:** ${item.gitBlame.author} (${item.gitBlame.isUncommitted ? 'uncommitted' : `${item.gitBlame.ageDays}d old, \`${item.gitBlame.commitHash}\``})`
    );
  }

  const body = [
    '## Task Context',
    '',
    ...metaLines,
    '',
    '### Code Snippet',
    '',
    `\`\`\`${lang}`,
    codeBlock,
    '```',
    '',
    '_Generated locally via TodoPulse._',
  ].join('\n');

  const labels = defaultLabelsForTag(item.tag);
  const parsedRemote = options.remoteUrl
    ? parseGithubRemote(options.remoteUrl)
    : null;

  let issueUrl: string | undefined;
  if (parsedRemote) {
    const params = new URLSearchParams({
      title,
      body,
      labels: labels.join(','),
    });
    issueUrl = `https://github.com/${encodeURIComponent(parsedRemote.owner)}/${encodeURIComponent(parsedRemote.repo)}/issues/new?${params.toString()}`;
  }

  return {
    title,
    body,
    labels,
    issueUrl,
  };
}
