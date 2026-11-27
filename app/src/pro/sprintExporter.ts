import type {
  DebtAnalyticsSummary,
  ExportFormat,
  TodoItem,
} from '../core/types';
import { computeDebtAnalytics } from './debtAnalytics';

function escapeMarkdownCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function escapeCsvField(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportMarkdownReport(
  items: TodoItem[],
  workspaceName: string,
  summary: DebtAnalyticsSummary = computeDebtAnalytics(items)
): string {
  const lines: string[] = [
    `# TodoPulse Sprint & Tech-Debt Report — ${workspaceName}`,
    '',
    `- **Generated:** ${new Date().toISOString()}`,
    `- **Total Tasks:** ${summary.totalCount}`,
    `- **Stale (>30d):** ${summary.staleOver30Days} | **Stale (>90d):** ${summary.staleOver90Days} | **Uncommitted:** ${summary.uncommittedCount}`,
    '',
    '| Tag | File | Line | Author | Age (d) | Description |',
    '|---|---|---:|---|---:|---|',
  ];

  for (const item of items) {
    const author = item.gitBlame?.author ?? '—';
    const age = item.gitBlame
      ? item.gitBlame.isUncommitted
        ? 'new'
        : String(item.gitBlame.ageDays)
      : '—';
    lines.push(
      `| \`${item.tag}\` | \`${escapeMarkdownCell(item.relativePath)}\` | ${item.line + 1} | ${escapeMarkdownCell(author)} | ${age} | ${escapeMarkdownCell(item.text)} |`
    );
  }

  return lines.join('\n') + '\n';
}

export function exportCsvReport(items: TodoItem[]): string {
  const header = [
    'Tag',
    'File',
    'Line',
    'Column',
    'Author',
    'AgeDays',
    'Commit',
    'Description',
  ].join(',');

  const rows = items.map((item) =>
    [
      escapeCsvField(item.tag),
      escapeCsvField(item.relativePath),
      escapeCsvField(item.line + 1),
      escapeCsvField(item.column + 1),
      escapeCsvField(item.gitBlame?.author ?? ''),
      escapeCsvField(item.gitBlame ? item.gitBlame.ageDays : ''),
      escapeCsvField(item.gitBlame?.commitHash ?? ''),
      escapeCsvField(item.text),
    ].join(',')
  );

  return [header, ...rows].join('\r\n') + '\r\n';
}

export function exportJsonReport(
  items: TodoItem[],
  workspaceName: string,
  summary: DebtAnalyticsSummary = computeDebtAnalytics(items)
): string {
  return (
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        workspace: workspaceName,
        summary,
        items,
      },
      null,
      2
    ) + '\n'
  );
}

export function exportSprintReport(
  format: ExportFormat,
  items: TodoItem[],
  workspaceName: string
): string {
  const summary = computeDebtAnalytics(items);
  switch (format) {
    case 'markdown':
      return exportMarkdownReport(items, workspaceName, summary);
    case 'csv':
      return exportCsvReport(items);
    case 'json':
      return exportJsonReport(items, workspaceName, summary);
  }
}
