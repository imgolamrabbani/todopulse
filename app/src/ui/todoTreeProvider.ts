import * as vscode from 'vscode';
import path from 'node:path';
import type {
  ActiveFilterState,
  TodoItem,
  TreeGroupMode,
} from '../core/types';

export type TodoTreeNode =
  | { kind: 'group'; id: string; label: string; description: string; items: TodoItem[] }
  | { kind: 'item'; item: TodoItem };

export class TodoTreeProvider implements vscode.TreeDataProvider<TodoTreeNode> {
  private readonly _onDidChangeTreeData =
    new vscode.EventEmitter<TodoTreeNode | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private allItems: TodoItem[] = [];
  private groupMode: TreeGroupMode = 'file';
  private filter: ActiveFilterState = {};

  setItems(items: TodoItem[]): void {
    this.allItems = items;
    this._onDidChangeTreeData.fire();
  }

  getAllItems(): TodoItem[] {
    return this.allItems;
  }

  setGroupMode(mode: TreeGroupMode): void {
    this.groupMode = mode;
    this._onDidChangeTreeData.fire();
  }

  getGroupMode(): TreeGroupMode {
    return this.groupMode;
  }

  setFilter(next: ActiveFilterState): void {
    this.filter = { ...next };
    this._onDidChangeTreeData.fire();
  }

  getFilter(): ActiveFilterState {
    return this.filter;
  }

  clearFilters(): void {
    this.filter = {};
    this._onDidChangeTreeData.fire();
  }

  getFilteredItems(): TodoItem[] {
    return this.allItems.filter((item) => {
      if (this.filter.searchText) {
        const needle = this.filter.searchText.toLowerCase();
        const hay = `${item.tag} ${item.text} ${item.relativePath}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (this.filter.author) {
        if ((item.gitBlame?.author ?? '') !== this.filter.author) return false;
      }
      if (this.filter.uncommittedOnly) {
        if (!item.gitBlame?.isUncommitted) return false;
      }
      if (this.filter.minAgeDays !== undefined) {
        if (!item.gitBlame || item.gitBlame.isUncommitted) return false;
        if (item.gitBlame.ageDays < this.filter.minAgeDays) return false;
      }
      if (this.filter.branchDiffFiles) {
        if (!this.filter.branchDiffFiles.has(item.relativePath)) return false;
      }
      return true;
    });
  }

  getTreeItem(element: TodoTreeNode): vscode.TreeItem {
    if (element.kind === 'group') {
      const ti = new vscode.TreeItem(
        element.label,
        vscode.TreeItemCollapsibleState.Expanded
      );
      ti.description = element.description;
      ti.iconPath = new vscode.ThemeIcon(this.iconForGroup());
      return ti;
    }

    const { item } = element;
    const ti = new vscode.TreeItem(
      `[${item.tag}] ${item.text}`,
      vscode.TreeItemCollapsibleState.None
    );
    const metaParts = [`L${item.line + 1}`];
    if (this.groupMode !== 'file') {
      metaParts.unshift(item.relativePath);
    }
    if (item.gitBlame) {
      metaParts.push(
        item.gitBlame.isUncommitted
          ? 'uncommitted'
          : `${item.gitBlame.author} · ${item.gitBlame.ageDays}d`
      );
    }
    ti.description = metaParts.join(' · ');
    ti.tooltip = `${item.relativePath}:${item.line + 1}\n${item.lineText}`;
    ti.contextValue = 'todoItem';
    ti.iconPath = new vscode.ThemeIcon(iconForTag(item.tag));
    ti.command = {
      command: 'vscode.open',
      title: 'Jump to Task',
      arguments: [
        vscode.Uri.file(item.filePath),
        {
          selection: new vscode.Range(
            item.line,
            item.column,
            item.line,
            item.column + item.tag.length
          ),
        },
      ],
    };
    return ti;
  }

  getChildren(element?: TodoTreeNode): TodoTreeNode[] {
    if (element) {
      if (element.kind === 'group') {
        return element.items.map((item) => ({ kind: 'item', item }));
      }
      return [];
    }

    const filtered = this.getFilteredItems();
    if (filtered.length === 0) return [];

    const groups = new Map<string, TodoItem[]>();
    for (const item of filtered) {
      const key = this.groupKeyForItem(item);
      const list = groups.get(key) ?? [];
      list.push(item);
      groups.set(key, list);
    }

    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, items]) => ({
        kind: 'group' as const,
        id: `${this.groupMode}:${label}`,
        label,
        description: `${items.length}`,
        items,
      }));
  }

  private groupKeyForItem(item: TodoItem): string {
    switch (this.groupMode) {
      case 'tag':
        return item.tag;
      case 'folder': {
        const dir = path.posix.dirname(item.relativePath);
        return dir === '.' ? '(root)' : dir;
      }
      case 'author':
        return item.gitBlame?.author || 'Unknown Author';
      case 'age': {
        if (!item.gitBlame) return 'No Git Blame';
        if (item.gitBlame.isUncommitted) return '0. Uncommitted';
        if (item.gitBlame.ageDays >= 180) return '1. Stale (>180d)';
        if (item.gitBlame.ageDays >= 90) return '2. Aging (90-179d)';
        if (item.gitBlame.ageDays >= 30) return '3. Recent (30-89d)';
        return '4. Fresh (<30d)';
      }
      case 'file':
      default:
        return item.relativePath;
    }
  }

  private iconForGroup(): string {
    switch (this.groupMode) {
      case 'tag':
        return 'tag';
      case 'folder':
        return 'folder';
      case 'author':
        return 'person';
      case 'age':
        return 'history';
      case 'file':
      default:
        return 'file-code';
    }
  }
}

function iconForTag(tag: string): string {
  switch (tag.toUpperCase()) {
    case 'FIXME':
      return 'flame';
    case 'BUG':
      return 'bug';
    case 'HACK':
      return 'warning';
    case 'NOTE':
      return 'note';
    case 'XXX':
      return 'alert';
    default:
      return 'checklist';
  }
}
