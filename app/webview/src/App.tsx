import React, { useEffect, useState } from 'react';
import { postToExtension } from './vscodeApi';

interface GitBlameMeta {
  commitHash: string;
  author: string;
  authorEmail: string;
  authoredAtIso: string;
  ageDays: number;
  isUncommitted: boolean;
}

interface TodoItem {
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

interface DebtAnalyticsSummary {
  totalCount: number;
  byTag: Array<{ tag: string; count: number; percentage: number }>;
  hotspots: Array<{ relativePath: string; count: number; topTag: string }>;
  oldestItems: TodoItem[];
  byAuthor: Array<{ author: string; count: number; avgAgeDays: number }>;
  staleOver30Days: number;
  staleOver90Days: number;
  uncommittedCount: number;
}

interface DashboardPayload {
  workspaceName: string;
  scanMeta: {
    filesScanned: number;
    filesSkipped: number;
    durationMs: number;
    scannedAtIso: string;
  };
  analytics: DebtAnalyticsSummary;
  license: {
    tier: 'free' | 'pro';
    keyMask?: string;
    offlineGraceActive: boolean;
  };
}

export const App: React.FC = () => {
  const [payload, setPayload] = useState<DashboardPayload | null>(null);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const msg = event.data;
      if (msg?.type === 'payload') {
        setPayload(msg.payload as DashboardPayload);
      }
    };
    window.addEventListener('message', handler);
    postToExtension({ type: 'ready' });
    return () => window.removeEventListener('message', handler);
  }, []);

  if (!payload) {
    return <p className="muted">Loading TodoPulse Tech-Debt Dashboard...</p>;
  }

  const { analytics, scanMeta, workspaceName } = payload;
  const topHotspot = analytics.hotspots[0];

  return (
    <div>
      <div className="header">
        <div>
          <h1>
            TodoPulse Tech-Debt Dashboard
            <span className="badge">PRO</span>
          </h1>
          <div className="muted">
            {workspaceName} · Scanned {scanMeta.filesScanned} files in{' '}
            {scanMeta.durationMs}ms (100% ripgrep-free)
          </div>
        </div>
        <div className="actions">
          <button
            className="btn btn-primary"
            onClick={() => postToExtension({ type: 'refresh' })}
          >
            Rescan Workspace
          </button>
          <button
            className="btn"
            onClick={() =>
              postToExtension({ type: 'exportReport', format: 'markdown' })
            }
          >
            Export Markdown
          </button>
          <button
            className="btn"
            onClick={() =>
              postToExtension({ type: 'exportReport', format: 'csv' })
            }
          >
            Export CSV
          </button>
          <button
            className="btn"
            onClick={() =>
              postToExtension({ type: 'exportReport', format: 'json' })
            }
          >
            Export JSON
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="card">
          <div className="kpi-label">Total Tasks</div>
          <div className="kpi-value">{analytics.totalCount}</div>
          <div className="kpi-sub">{analytics.byTag.length} active tag types</div>
        </div>
        <div className="card">
          <div className="kpi-label">Stale (&gt;90 Days)</div>
          <div className="kpi-value">{analytics.staleOver90Days}</div>
          <div className="kpi-sub">{analytics.staleOver30Days} over 30 days</div>
        </div>
        <div className="card">
          <div className="kpi-label">Uncommitted / New</div>
          <div className="kpi-value">{analytics.uncommittedCount}</div>
          <div className="kpi-sub">In local working tree</div>
        </div>
        <div className="card">
          <div className="kpi-label">Top Hotspot File</div>
          <div className="kpi-value">{topHotspot ? topHotspot.count : 0}</div>
          <div className="kpi-sub">
            {topHotspot ? topHotspot.relativePath : 'None'}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 className="section-title">Tag Distribution</h2>
          {analytics.byTag.length === 0 ? (
            <p className="muted">No tags found.</p>
          ) : (
            analytics.byTag.map((row) => (
              <div className="bar-row" key={row.tag}>
                <span className="badge">{row.tag}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: `${Math.max(3, row.percentage)}%` }}
                  />
                </div>
                <span className="muted">
                  {row.count} ({row.percentage}%)
                </span>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <h2 className="section-title">Author Breakdown (Git Blame)</h2>
          {analytics.byAuthor.length === 0 ? (
            <p className="muted">
              No Git blame metadata available for this workspace.
            </p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Author</th>
                  <th>Tasks</th>
                  <th>Avg Age</th>
                </tr>
              </thead>
              <tbody>
                {analytics.byAuthor.map((a) => (
                  <tr key={a.author}>
                    <td>{a.author}</td>
                    <td>{a.count}</td>
                    <td>{a.avgAgeDays}d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <h2 className="section-title">Top 10 Hotspot Files</h2>
        {analytics.hotspots.length === 0 ? (
          <p className="muted">No hotspot files detected.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>File</th>
                <th>Count</th>
                <th>Top Tag</th>
              </tr>
            </thead>
            <tbody>
              {analytics.hotspots.map((h) => (
                <tr key={h.relativePath}>
                  <td>
                    <code>{h.relativePath}</code>
                  </td>
                  <td>{h.count}</td>
                  <td>
                    <span className="badge">{h.topTag}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h2 className="section-title">Top 20 Oldest / Stalest Tasks</h2>
        {analytics.oldestItems.length === 0 ? (
          <p className="muted">
            No committed tasks with Git-blame age found yet.
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Tag</th>
                <th>Age</th>
                <th>Author</th>
                <th>Location</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {analytics.oldestItems.map((item) => (
                <tr
                  key={item.id}
                  className="clickable-row"
                  onClick={() =>
                    postToExtension({
                      type: 'openFile',
                      filePath: item.filePath,
                      line: item.line,
                      column: item.column,
                    })
                  }
                >
                  <td>
                    <span className="badge">{item.tag}</span>
                  </td>
                  <td>{item.gitBlame?.ageDays ?? 0}d</td>
                  <td>{item.gitBlame?.author ?? '—'}</td>
                  <td>
                    <code>
                      {item.relativePath}:{item.line + 1}
                    </code>
                  </td>
                  <td>{item.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
