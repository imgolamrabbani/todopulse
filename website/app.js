(function () {
  const root = document.documentElement;
  const saved = localStorage.getItem('todopulse_theme');
  if (saved === 'light' || saved === 'dark') {
    root.setAttribute('data-theme', saved);
  }

  const toggleBtn = document.getElementById('theme-toggle');
  function syncLabel() {
    if (!toggleBtn) return;
    const current = root.getAttribute('data-theme') || 'dark';
    toggleBtn.textContent = current === 'light' ? 'Dark Mode' : 'Light Mode';
  }
  syncLabel();

  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      localStorage.setItem('todopulse_theme', next);
      syncLabel();
    });
  }

  const snippets = {
    scan: {
      code: `// Pure Node.js 20+ Streaming Scanner (Zero Ripgrep)
// Works on VS Code v1.122+, Remote-SSH, WSL & Cursor

src/auth/session.ts
  [FIXME:18]  Rotate Redis lock TTL before refresh
  [TODO:42]   Support PKCE refresh verifier
  [BUG:79]    Clock skew on JWT exp check

src/workers/queue.ts
  [TODO:12]   Add dead-letter queue metric
  [HACK:64]   Bounded backoff cap for legacy worker`,
      status: '412 files scanned in 68 ms · 0 native binaries'
    },
    migrate: {
      code: `// Command: TodoPulse: Import Settings from Todo Tree
// Reads legacy todo-tree.* settings automatically:

✓ Imported tags:      TODO, FIXME, BUG, HACK, NOTE, PERF
✓ Imported excludes:  **/dist/**, **/coverage/**, **/*.min.js
✓ Imported colors:    FIXME (#EF4444), TODO (#F59E0B)
✓ Ripgrep binary:     NOT REQUIRED (removed!)`,
      status: 'Migrated 4 todo-tree.* settings in 1 click'
    },
    blame: {
      code: `# TodoPulse Tech-Debt Sprint Report (Pro)
| Tag   | File                 | Line | Author | Age  |
|-------|----------------------|-----:|--------|-----:|
| FIXME | src/auth/session.ts  |   18 | @alex  | 214d |
| HACK  | src/core/parser.ts   |   92 | @sam   | 187d |
| TODO  | src/billing/hook.ts  |   44 | @maya  | 143d |
| BUG   | src/workers/retry.ts |   11 | @alex  | 118d |`,
      status: 'Exported Markdown / RFC-4180 CSV / JSON'
    }
  };

  const tabs = document.querySelectorAll('[data-snippet]');
  const codeEl = document.getElementById('preview-code');
  const statusEl = document.getElementById('preview-status');

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      tab.classList.add('active');
      const item = snippets[tab.getAttribute('data-snippet')];
      if (item && codeEl && statusEl) {
        codeEl.textContent = item.code;
        statusEl.textContent = item.status;
      }
    });
  });
})();
