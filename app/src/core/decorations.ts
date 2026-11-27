import * as vscode from 'vscode';
import { DEFAULT_TAG_COLORS, type TodoItem } from './types';

export class DecorationManager implements vscode.Disposable {
  private readonly decorationTypes = new Map<
    string,
    vscode.TextEditorDecorationType
  >();
  private tagColors: Record<string, string> = { ...DEFAULT_TAG_COLORS };
  private enabled = true;

  configure(options: {
    enabled: boolean;
    tagColors: Record<string, string>;
  }): void {
    this.enabled = options.enabled;
    this.tagColors = { ...DEFAULT_TAG_COLORS, ...options.tagColors };
    this.clearAllTypes();
  }

  applyToEditor(editor: vscode.TextEditor | undefined, items: TodoItem[]): void {
    if (!editor) return;
    if (!this.enabled) {
      for (const dec of this.decorationTypes.values()) {
        editor.setDecorations(dec, []);
      }
      return;
    }

    const filePath = editor.document.uri.fsPath;
    const byTag = new Map<string, vscode.DecorationOptions[]>();

    for (const item of items) {
      if (item.filePath !== filePath) continue;
      if (item.line < 0 || item.line >= editor.document.lineCount) continue;

      const start = new vscode.Position(item.line, Math.max(0, item.column));
      const end = new vscode.Position(
        item.line,
        Math.max(0, item.column) + item.tag.length
      );
      const hoverParts = [`**${item.tag}**: ${item.text}`];
      if (item.gitBlame) {
        hoverParts.push(
          `Author: ${item.gitBlame.author} · ${item.gitBlame.isUncommitted ? 'Uncommitted' : `${item.gitBlame.ageDays}d old`}`
        );
      }

      const list = byTag.get(item.tag) ?? [];
      list.push({
        range: new vscode.Range(start, end),
        hoverMessage: new vscode.MarkdownString(hoverParts.join('  \n')),
      });
      byTag.set(item.tag, list);
    }

    // Clear tags not present in this editor
    for (const [tag, dec] of this.decorationTypes.entries()) {
      if (!byTag.has(tag)) {
        editor.setDecorations(dec, []);
      }
    }

    // Apply present tags
    for (const [tag, ranges] of byTag.entries()) {
      const dec = this.getOrCreateType(tag);
      editor.setDecorations(dec, ranges);
    }
  }

  private getOrCreateType(tag: string): vscode.TextEditorDecorationType {
    const existing = this.decorationTypes.get(tag);
    if (existing) return existing;

    const color = this.tagColors[tag] || '#F59E0B';
    const created = vscode.window.createTextEditorDecorationType({
      backgroundColor: `${color}26`,
      border: `1px solid ${color}80`,
      borderRadius: '3px',
      fontWeight: '600',
      overviewRulerColor: color,
      overviewRulerLane: vscode.OverviewRulerLane.Right,
    });
    this.decorationTypes.set(tag, created);
    return created;
  }

  private clearAllTypes(): void {
    for (const dec of this.decorationTypes.values()) {
      dec.dispose();
    }
    this.decorationTypes.clear();
  }

  dispose(): void {
    this.clearAllTypes();
  }
}
