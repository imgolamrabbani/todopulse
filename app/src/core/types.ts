export type BuiltinTag = 'TODO' | 'FIXME' | 'BUG' | 'HACK' | 'NOTE' | 'XXX';

export const DEFAULT_TAGS: BuiltinTag[] = [
  'TODO',
  'FIXME',
  'BUG',
  'HACK',
  'NOTE',
  'XXX',
];

export const DEFAULT_TAG_COLORS: Record<string, string> = {
  TODO: '#F59E0B',
  FIXME: '#EF4444',
  BUG: '#DC2626',
  HACK: '#A855F7',
  NOTE: '#3B82F6',
  XXX: '#EC4899',
};

export interface TagStyleConfig {
  tag: string;
  color: string;
  backgroundColor?: string;
  icon?: string;
}

export interface GitBlameMeta {
  commitHash: string;
  author: string;
  authorEmail: string;
  authoredAtIso: string;
  ageDays: number;
  isUncommitted: boolean;
}

export interface TodoItem {
  id: string;
  tag: string;
  text: string;
  filePath: string;
  relativePath: string;
  line: number;
  column: number;
  lineText: string;
  gitBlame?: GitBlameMeta;
}

export interface ScanOptions {
  workspaceRoot: string;
  tags: string[];
  caseSensitive: boolean;
  excludeGlobs: string[];
  maxFileSizeBytes: number;
  respectGitignore: boolean;
}

export interface ScanResult {
  items: TodoItem[];
  filesScanned: number;
  filesSkipped: number;
  durationMs: number;
  scannedAtIso: string;
}

export interface DebtAnalyticsSummary {
  totalCount: number;
  byTag: Array<{ tag: string; count: number; percentage: number }>;
  hotspots: Array<{ relativePath: string; count: number; topTag: string }>;
  oldestItems: TodoItem[];
  byAuthor: Array<{ author: string; count: number; avgAgeDays: number }>;
  staleOver30Days: number;
  staleOver90Days: number;
  uncommittedCount: number;
}

export type ExportFormat = 'markdown' | 'csv' | 'json';

export type TreeGroupMode = 'file' | 'tag' | 'folder' | 'author' | 'age';

export interface ActiveFilterState {
  searchText?: string;
  author?: string;
  minAgeDays?: number;
  uncommittedOnly?: boolean;
  branchDiffFiles?: Set<string>;
}
