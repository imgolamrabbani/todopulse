import * as vscode from 'vscode';
import crypto from 'node:crypto';
import type {
  DebtAnalyticsSummary,
  ExportFormat,
  ScanResult,
} from '../core/types';
import type { LicenseState } from '../licensing';

export interface DashboardPayload {
  workspaceName: string;
  scanMeta: {
    filesScanned: number;
    filesSkipped: number;
    durationMs: number;
    scannedAtIso: string;
  };
  analytics: DebtAnalyticsSummary;
  license: LicenseState;
}

export type DashboardWebviewMessage =
  | { type: 'ready' }
  | { type: 'refresh' }
  | { type: 'openFile'; filePath: string; line?: number; column?: number }
  | { type: 'exportReport'; format: ExportFormat };

export interface DashboardPanelHandlers {
  getPayload: () => Promise<DashboardPayload>;
  onMessage: (msg: DashboardWebviewMessage) => Promise<void>;
}

export class DashboardPanel {
  private static current: DashboardPanel | undefined;
  private readonly panel: vscode.WebviewPanel;
  private readonly extensionUri: vscode.Uri;
  private readonly handlers: DashboardPanelHandlers;
  private disposed = false;

  private constructor(
    panel: vscode.WebviewPanel,
    extensionUri: vscode.Uri,
    handlers: DashboardPanelHandlers
  ) {
    this.panel = panel;
    this.extensionUri = extensionUri;
    this.handlers = handlers;

    this.panel.webview.html = this.buildHtml(this.panel.webview);

    this.panel.onDidDispose(() => {
      this.disposed = true;
      if (DashboardPanel.current === this) {
        DashboardPanel.current = undefined;
      }
    });

    this.panel.webview.onDidReceiveMessage(
      async (msg: DashboardWebviewMessage) => {
        if (msg.type === 'ready') {
          await this.pushPayload();
          return;
        }
        await this.handlers.onMessage(msg);
      }
    );
  }

  static createOrShow(
    extensionUri: vscode.Uri,
    handlers: DashboardPanelHandlers
  ): DashboardPanel {
    if (DashboardPanel.current && !DashboardPanel.current.disposed) {
      DashboardPanel.current.panel.reveal(vscode.ViewColumn.One);
      return DashboardPanel.current;
    }

    const panel = vscode.window.createWebviewPanel(
      'todopulse.dashboard',
      'TodoPulse Tech-Debt Dashboard',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(extensionUri, 'dist', 'webview'),
        ],
      }
    );

    DashboardPanel.current = new DashboardPanel(panel, extensionUri, handlers);
    return DashboardPanel.current;
  }

  static getCurrent(): DashboardPanel | undefined {
    return DashboardPanel.current && !DashboardPanel.current.disposed
      ? DashboardPanel.current
      : undefined;
  }

  async pushPayload(): Promise<void> {
    if (this.disposed) return;
    const payload = await this.handlers.getPayload();
    void this.panel.webview.postMessage({ type: 'payload', payload });
  }

  private buildHtml(webview: vscode.Webview): string {
    const nonce = crypto.randomBytes(16).toString('base64');
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(
        this.extensionUri,
        'dist',
        'webview',
        'assets',
        'index.js'
      )
    );
    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(
        this.extensionUri,
        'dist',
        'webview',
        'assets',
        'index.css'
      )
    );

    const csp = [
      `default-src 'none'`,
      `img-src ${webview.cspSource} data:`,
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `font-src ${webview.cspSource}`,
      `script-src 'nonce-${nonce}'`,
    ].join('; ');

    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${csp}" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>TodoPulse Tech-Debt Dashboard</title>
    <link rel="stylesheet" href="${styleUri}" />
  </head>
  <body>
    <div id="root"></div>
    <script nonce="${nonce}" type="module" src="${scriptUri}"></script>
  </body>
</html>`;
  }
}

export function buildEmptyScanResult(): ScanResult {
  return {
    items: [],
    filesScanned: 0,
    filesSkipped: 0,
    durationMs: 0,
    scannedAtIso: new Date().toISOString(),
  };
}
