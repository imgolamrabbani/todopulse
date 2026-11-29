import * as vscode from 'vscode';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { DecorationManager } from './core/decorations';
import { formatGithubIssue } from './core/issueFormatter';
import { scanSingleFile, scanWorkspace } from './core/scanner';
import { migrateTodoTreeSettings } from './core/todoTreeMigrator';
import {
  DEFAULT_TAG_COLORS,
  DEFAULT_TAGS,
  type ExportFormat,
  type ScanOptions,
  type ScanResult,
} from './core/types';
import {
  FeatureGate,
  LicenseManager,
  PRO_FEATURE_LABELS,
  type ProFeatureId,
} from './licensing';
import { computeDebtAnalytics } from './pro/debtAnalytics';
import { GitBlameService } from './pro/gitBlameService';
import { exportSprintReport } from './pro/sprintExporter';
import {
  DashboardPanel,
  buildEmptyScanResult,
  type DashboardWebviewMessage,
} from './ui/dashboardPanel';
import { TodoTreeProvider, type TodoTreeNode } from './ui/todoTreeProvider';

const execFileAsync = promisify(execFile);

const DEFAULT_POLAR_ORG_ID = 'c9b3a57f-c07f-4f81-b9b8-aa9f5b497a1e';
const DEFAULT_CHECKOUT_URL =
  'https://buy.polar.sh/polar_cl_wsM9r9y1kBAy9ef0mBAL5EnlLwSt3E8MHYs5S0n7F0C';

export function activate(context: vscode.ExtensionContext): void {
  const cfg = vscode.workspace.getConfiguration('todopulse');
  const organizationId =
    cfg.get<string>('polarOrganizationId') || DEFAULT_POLAR_ORG_ID;
  const checkoutUrl =
    cfg.get<string>('polarCheckoutUrl') || DEFAULT_CHECKOUT_URL;

  const licenseManager = new LicenseManager(
    context.secrets,
    context.globalState,
    {
      organizationId,
      apiBaseUrl: 'https://api.polar.sh',
    }
  );
  const featureGate = new FeatureGate(licenseManager, checkoutUrl);

  const treeProvider = new TodoTreeProvider();
  const decorations = new DecorationManager();
  const gitBlameService = new GitBlameService();
  let lastScan: ScanResult = buildEmptyScanResult();

  context.subscriptions.push(decorations);

  const treeView = vscode.window.createTreeView('todopulse.tree', {
    treeDataProvider: treeProvider,
    showCollapseAll: true,
  });
  context.subscriptions.push(treeView);

  const statusBar = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    50
  );
  statusBar.command = 'todopulse.scanWorkspace';
  context.subscriptions.push(statusBar);

  const getWorkspaceRoot = (): string | undefined =>
    vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

  const getScanOptions = (): ScanOptions | undefined => {
    const workspaceRoot = getWorkspaceRoot();
    if (!workspaceRoot) return undefined;
    const c = vscode.workspace.getConfiguration('todopulse');
    return {
      workspaceRoot,
      tags: c.get<string[]>('tags') ?? [...DEFAULT_TAGS],
      caseSensitive: c.get<boolean>('caseSensitive') ?? false,
      excludeGlobs: c.get<string[]>('excludeGlobs') ?? [],
      maxFileSizeBytes: c.get<number>('maxFileSizeBytes') ?? 1_048_576,
      respectGitignore: c.get<boolean>('respectGitignore') ?? true,
    };
  };

  const syncDecorationsConfig = () => {
    const c = vscode.workspace.getConfiguration('todopulse');
    decorations.configure({
      enabled: c.get<boolean>('enableHighlights') ?? true,
      tagColors: c.get<Record<string, string>>('tagColors') ?? DEFAULT_TAG_COLORS,
    });
  };

  const updateStatusBar = () => {
    const filteredCount = treeProvider.getFilteredItems().length;
    const totalCount = lastScan.items.length;
    const proLabel = licenseManager.isPro()
      ? licenseManager.getState().offlineGraceActive
        ? ' · Pro (Offline)'
        : ' · Pro'
      : '';
    statusBar.text = `$(checklist) TodoPulse: ${filteredCount}${filteredCount !== totalCount ? `/${totalCount}` : ''}${proLabel}`;
    statusBar.tooltip = `Scanned ${lastScan.filesScanned} files in ${lastScan.durationMs}ms (100% ripgrep-free). Click to rescan.`;
    statusBar.show();
  };

  const showProUpgradePrompt = (feature: ProFeatureId, url: string) => {
    const info = PRO_FEATURE_LABELS[feature];
    void vscode.window
      .showInformationMessage(
        `${info.title} is a TodoPulse Pro feature. ${info.summary}`,
        'Upgrade to Pro',
        'Activate License Key'
      )
      .then((choice) => {
        if (choice === 'Upgrade to Pro') {
          void vscode.env.openExternal(vscode.Uri.parse(url));
        } else if (choice === 'Activate License Key') {
          void vscode.commands.executeCommand('todopulse.activateLicense');
        }
      });
  };

  const runFullScan = async (): Promise<void> => {
    const opts = getScanOptions();
    if (!opts) {
      treeProvider.setItems([]);
      updateStatusBar();
      return;
    }

    // Use VS Code native findFiles (works seamlessly on Remote-SSH / WSL / DevContainers)
    const excludeDefault =
      '{**/node_modules/**,**/.git/**,**/dist/**,**/build/**,**/out/**,**/.next/**,**/vendor/**,**/__pycache__/**,**/target/**}';
    const uris = await vscode.workspace.findFiles('**/*', excludeDefault);
    const filePaths = uris.map((u) => u.fsPath);

    const result = await scanWorkspace(opts, filePaths);
    lastScan = result;

    // Enrich with git blame automatically if Pro is active
    if (licenseManager.isPro() && result.items.length > 0) {
      lastScan = {
        ...result,
        items: await gitBlameService.enrichItems(opts.workspaceRoot, result.items),
      };
    }

    treeProvider.setItems(lastScan.items);
    decorations.applyToEditor(vscode.window.activeTextEditor, lastScan.items);
    updateStatusBar();
    await DashboardPanel.getCurrent()?.pushPayload();
  };

  const rescanSingleFile = async (filePath: string): Promise<void> => {
    const opts = getScanOptions();
    if (!opts) return;

    const { items: fileItems } = await scanSingleFile(filePath, opts);
    const enriched =
      licenseManager.isPro() && fileItems.length > 0
        ? await gitBlameService.enrichItems(opts.workspaceRoot, fileItems)
        : fileItems;

    const remaining = lastScan.items.filter((i) => i.filePath !== filePath);
    lastScan = {
      ...lastScan,
      items: [...remaining, ...enriched].sort(
        (a, b) =>
          a.relativePath.localeCompare(b.relativePath) || a.line - b.line
      ),
    };
    treeProvider.setItems(lastScan.items);
    decorations.applyToEditor(vscode.window.activeTextEditor, lastScan.items);
    updateStatusBar();
    await DashboardPanel.getCurrent()?.pushPayload();
  };

  const handleExport = async (format: ExportFormat): Promise<void> => {
    if (!featureGate.requirePro('sprint_export', showProUpgradePrompt)) {
      return;
    }
    const root = getWorkspaceRoot();
    const workspaceName = root ? path.basename(root) : 'workspace';
    const items = treeProvider.getFilteredItems();
    const content = exportSprintReport(format, items, workspaceName);
    const ext =
      format === 'markdown' ? 'md' : format === 'csv' ? 'csv' : 'json';

    const saveUri = await vscode.window.showSaveDialog({
      defaultUri: root
        ? vscode.Uri.file(path.join(root, `todopulse-report.${ext}`))
        : undefined,
    });
    if (saveUri) {
      await fs.writeFile(saveUri.fsPath, content, 'utf8');
      void vscode.window.showInformationMessage(
        `Exported ${items.length} tasks to ${path.basename(saveUri.fsPath)}`
      );
    }
  };

  const dashboardHandlers = {
    getPayload: async () => {
      const root = getWorkspaceRoot();
      return {
        workspaceName: root ? path.basename(root) : 'Workspace',
        scanMeta: {
          filesScanned: lastScan.filesScanned,
          filesSkipped: lastScan.filesSkipped,
          durationMs: lastScan.durationMs,
          scannedAtIso: lastScan.scannedAtIso,
        },
        analytics: computeDebtAnalytics(lastScan.items),
        license: licenseManager.getState(),
      };
    },
    onMessage: async (msg: DashboardWebviewMessage) => {
      if (msg.type === 'refresh') {
        await runFullScan();
      } else if (msg.type === 'openFile') {
        const doc = await vscode.workspace.openTextDocument(msg.filePath);
        const line = Math.max(0, msg.line ?? 0);
        const col = Math.max(0, msg.column ?? 0);
        await vscode.window.showTextDocument(doc, {
          selection: new vscode.Range(line, col, line, col),
        });
      } else if (msg.type === 'exportReport') {
        await handleExport(msg.format);
      }
    },
  };

  // Sync decorations & watch file saves / editor switches
  syncDecorationsConfig();

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      decorations.applyToEditor(editor, lastScan.items);
    }),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (doc.uri.scheme === 'file') {
        void rescanSingleFile(doc.uri.fsPath);
      }
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('todopulse')) {
        syncDecorationsConfig();
        void runFullScan();
      }
    })
  );

  // Register Commands
  context.subscriptions.push(
    vscode.commands.registerCommand('todopulse.scanWorkspace', async () => {
      await runFullScan();
    }),

    vscode.commands.registerCommand('todopulse.groupByFile', () => {
      treeProvider.setGroupMode('file');
    }),

    vscode.commands.registerCommand('todopulse.groupByTag', () => {
      treeProvider.setGroupMode('tag');
    }),

    vscode.commands.registerCommand('todopulse.groupByFolder', () => {
      treeProvider.setGroupMode('folder');
    }),

    vscode.commands.registerCommand('todopulse.filterSearch', async () => {
      const current = treeProvider.getFilter().searchText ?? '';
      const query = await vscode.window.showInputBox({
        prompt: 'Filter TodoPulse tasks by tag, comment text, or file path',
        value: current,
        placeHolder: 'e.g. auth, FIXME, api/',
      });
      if (query === undefined) return;
      treeProvider.setFilter({
        ...treeProvider.getFilter(),
        searchText: query.trim() || undefined,
      });
      updateStatusBar();
    }),

    vscode.commands.registerCommand('todopulse.clearFilters', () => {
      treeProvider.clearFilters();
      updateStatusBar();
    }),

    vscode.commands.registerCommand(
      'todopulse.importTodoTreeSettings',
      async () => {
        const legacyCfg = vscode.workspace.getConfiguration('todo-tree');
        const migrated = migrateTodoTreeSettings({
          tags: legacyCfg.get<string[]>('general.tags'),
          excludeGlobs: legacyCfg.get<string[]>('filtering.excludeGlobs'),
          customHighlight: legacyCfg.get<
            Record<
              string,
              { foreground?: string; background?: string; iconColour?: string }
            >
          >('highlights.customHighlight'),
        });

        const tpCfg = vscode.workspace.getConfiguration('todopulse');
        await tpCfg.update(
          'tags',
          migrated.tags,
          vscode.ConfigurationTarget.Workspace
        );
        if (migrated.excludeGlobs.length > 0) {
          await tpCfg.update(
            'excludeGlobs',
            migrated.excludeGlobs,
            vscode.ConfigurationTarget.Workspace
          );
        }
        await tpCfg.update(
          'tagColors',
          migrated.tagColors,
          vscode.ConfigurationTarget.Workspace
        );

        await runFullScan();
        void vscode.window.showInformationMessage(
          migrated.importedFields.length > 0
            ? `Imported Todo Tree settings (${migrated.importedFields.join(', ')}) into TodoPulse!`
            : 'No legacy todo-tree.* overrides found; TodoPulse defaults are active.'
        );
      }
    ),

    vscode.commands.registerCommand(
      'todopulse.createGithubIssue',
      async (node?: TodoTreeNode) => {
        let targetItem = node && node.kind === 'item' ? node.item : undefined;

        if (!targetItem) {
          const filtered = treeProvider.getFilteredItems();
          if (filtered.length === 0) {
            void vscode.window.showInformationMessage(
              'No TodoPulse tasks found. Run a workspace scan first.'
            );
            return;
          }
          const picked = await vscode.window.showQuickPick(
            filtered.map((item) => ({
              label: `[${item.tag}] ${item.text}`,
              description: `${item.relativePath}:${item.line + 1}`,
              item,
            })),
            { placeHolder: 'Select a task to turn into a GitHub Issue' }
          );
          targetItem = picked?.item;
        }
        if (!targetItem) return;

        // Read surrounding ±3 lines snippet safely
        let snippet = targetItem.lineText;
        try {
          const content = await fs.readFile(targetItem.filePath, 'utf8');
          const lines = content.split(/\r?\n/);
          const from = Math.max(0, targetItem.line - 2);
          const to = Math.min(lines.length, targetItem.line + 4);
          snippet = lines.slice(from, to).join('\n');
        } catch {
          // Fallback to single line
        }

        // Detect origin GitHub remote if available
        let remoteUrl: string | undefined;
        const root = getWorkspaceRoot();
        if (root) {
          try {
            const { stdout } = await execFileAsync(
              'git',
              ['remote', 'get-url', 'origin'],
              { cwd: root, timeout: 3000 }
            );
            remoteUrl = stdout.trim() || undefined;
          } catch {
            remoteUrl = undefined;
          }
        }

        const formatted = formatGithubIssue(targetItem, { snippet, remoteUrl });
        if (formatted.issueUrl) {
          const choice = await vscode.window.showInformationMessage(
            `Ready to open GitHub Issue: "${formatted.title}"`,
            'Open in Browser',
            'Copy Markdown'
          );
          if (choice === 'Open in Browser') {
            void vscode.env.openExternal(vscode.Uri.parse(formatted.issueUrl));
          } else if (choice === 'Copy Markdown') {
            await vscode.env.clipboard.writeText(
              `# ${formatted.title}\n\n${formatted.body}`
            );
            void vscode.window.showInformationMessage(
              'Copied GitHub Issue Markdown to clipboard.'
            );
          }
        } else {
          await vscode.env.clipboard.writeText(
            `# ${formatted.title}\n\n${formatted.body}`
          );
          void vscode.window.showInformationMessage(
            'No GitHub origin remote detected — copied formatted Issue Markdown to clipboard.'
          );
        }
      }
    ),

    vscode.commands.registerCommand('todopulse.filterByAuthor', async () => {
      if (!featureGate.requirePro('git_blame', showProUpgradePrompt)) return;
      const root = getWorkspaceRoot();
      if (!root) return;

      lastScan = {
        ...lastScan,
        items: await gitBlameService.enrichItems(root, lastScan.items),
      };
      treeProvider.setItems(lastScan.items);

      const authors = Array.from(
        new Set(
          lastScan.items
            .map((i) => i.gitBlame?.author)
            .filter((a): a is string => Boolean(a))
        )
      ).sort();

      if (authors.length === 0) {
        void vscode.window.showInformationMessage(
          'No Git blame authors found in this workspace.'
        );
        return;
      }

      const picked = await vscode.window.showQuickPick(
        ['All Authors', ...authors],
        { placeHolder: 'Filter tasks by Git author' }
      );
      if (!picked) return;
      treeProvider.setFilter({
        ...treeProvider.getFilter(),
        author: picked === 'All Authors' ? undefined : picked,
      });
      treeProvider.setGroupMode('author');
      updateStatusBar();
    }),

    vscode.commands.registerCommand('todopulse.filterByStaleAge', async () => {
      if (!featureGate.requirePro('git_blame', showProUpgradePrompt)) return;
      const root = getWorkspaceRoot();
      if (!root) return;

      lastScan = {
        ...lastScan,
        items: await gitBlameService.enrichItems(root, lastScan.items),
      };
      treeProvider.setItems(lastScan.items);

      const picked = await vscode.window.showQuickPick(
        [
          { label: 'Stale > 30 days', minAgeDays: 30, uncommittedOnly: false },
          { label: 'Stale > 90 days', minAgeDays: 90, uncommittedOnly: false },
          { label: 'Stale > 180 days', minAgeDays: 180, uncommittedOnly: false },
          {
            label: 'Uncommitted / New only',
            minAgeDays: undefined,
            uncommittedOnly: true,
          },
          {
            label: 'Clear Age Filter',
            minAgeDays: undefined,
            uncommittedOnly: false,
          },
        ],
        { placeHolder: 'Filter tasks by Git-blame age' }
      );
      if (!picked) return;
      treeProvider.setFilter({
        ...treeProvider.getFilter(),
        minAgeDays: picked.minAgeDays,
        uncommittedOnly: picked.uncommittedOnly || undefined,
      });
      treeProvider.setGroupMode('age');
      updateStatusBar();
    }),

    vscode.commands.registerCommand(
      'todopulse.filterByBranchDiff',
      async () => {
        if (!featureGate.requirePro('git_blame', showProUpgradePrompt)) return;
        const root = getWorkspaceRoot();
        if (!root) return;
        const diffFiles = await gitBlameService.getBranchDiffFiles(root);
        treeProvider.setFilter({
          ...treeProvider.getFilter(),
          branchDiffFiles: diffFiles,
        });
        updateStatusBar();
        void vscode.window.showInformationMessage(
          `Filtering to ${diffFiles.size} file(s) modified in current branch / working tree.`
        );
      }
    ),

    vscode.commands.registerCommand('todopulse.openDashboard', async () => {
      if (!featureGate.requirePro('debt_dashboard', showProUpgradePrompt)) {
        return;
      }
      const root = getWorkspaceRoot();
      if (root && lastScan.items.length > 0) {
        lastScan = {
          ...lastScan,
          items: await gitBlameService.enrichItems(root, lastScan.items),
        };
        treeProvider.setItems(lastScan.items);
      }
      const panel = DashboardPanel.createOrShow(
        context.extensionUri,
        dashboardHandlers
      );
      await panel.pushPayload();
    }),

    vscode.commands.registerCommand('todopulse.exportReport', async () => {
      if (!featureGate.requirePro('sprint_export', showProUpgradePrompt)) {
        return;
      }
      const picked = await vscode.window.showQuickPick(
        [
          { label: 'Markdown (.md)', format: 'markdown' as ExportFormat },
          { label: 'CSV (RFC-4180 .csv)', format: 'csv' as ExportFormat },
          { label: 'JSON (.json)', format: 'json' as ExportFormat },
        ],
        { placeHolder: 'Select Sprint Report Export Format' }
      );
      if (!picked) return;
      await handleExport(picked.format);
    }),

    vscode.commands.registerCommand('todopulse.activateLicense', async () => {
      const key = await vscode.window.showInputBox({
        prompt: 'Enter your TodoPulse Pro license key (from Polar.sh)',
        placeHolder: 'TODOPULSE-XXXX-XXXX-XXXX',
        password: true,
        ignoreFocusOut: true,
      });
      if (!key) return;
      try {
        const state = await licenseManager.activate(key, os.hostname());
        updateStatusBar();
        await runFullScan();
        void vscode.window.showInformationMessage(
          `TodoPulse Pro activated (${state.keyMask || 'Pro'})!`
        );
      } catch (err) {
        void vscode.window.showErrorMessage(
          `License activation failed: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }),

    vscode.commands.registerCommand('todopulse.deactivateLicense', async () => {
      await licenseManager.deactivate();
      updateStatusBar();
      void vscode.window.showInformationMessage(
        'TodoPulse Pro license deactivated on this machine.'
      );
    }),

    vscode.commands.registerCommand('todopulse.showLicenseStatus', async () => {
      const state = licenseManager.getState();
      if (state.tier === 'pro') {
        const msg = state.offlineGraceActive
          ? `TodoPulse Pro (${state.keyMask}) — Offline Grace active until ${state.graceUntilIso}`
          : `TodoPulse Pro (${state.keyMask}) — Active & verified ${state.validatedAtIso}`;
        const choice = await vscode.window.showInformationMessage(
          msg,
          'Refresh Validation',
          'Deactivate License'
        );
        if (choice === 'Refresh Validation') {
          await licenseManager.refreshIfNeeded(true);
          updateStatusBar();
        } else if (choice === 'Deactivate License') {
          await vscode.commands.executeCommand('todopulse.deactivateLicense');
        }
      } else {
        const choice = await vscode.window.showInformationMessage(
          'TodoPulse Free — 100% ripgrep-free, zero login, unlimited local scanning. Upgrade to Pro for Git-Blame Age Filters, Tech-Debt Dashboard & Sprint Report Exports.',
          'Activate License Key',
          'Get TodoPulse Pro'
        );
        if (choice === 'Activate License Key') {
          await vscode.commands.executeCommand('todopulse.activateLicense');
        } else if (choice === 'Get TodoPulse Pro') {
          void vscode.env.openExternal(
            vscode.Uri.parse(featureGate.getCheckoutUrl())
          );
        }
      }
    })
  );

  // Silent non-blocking license refresh + initial scan
  void licenseManager.refreshIfNeeded().then(() => updateStatusBar());
  void runFullScan();
}

export function deactivate(): void {
  // Handled by subscriptions
}
