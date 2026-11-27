import type { LicenseManager } from './licenseManager';

export type ProFeatureId = 'git_blame' | 'debt_dashboard' | 'sprint_export';

export const PRO_FEATURE_LABELS: Record<
  ProFeatureId,
  { title: string; summary: string }
> = {
  git_blame: {
    title: 'Git-Blame Author & Age Filtering',
    summary:
      'Filter workspace TODOs by git author, stale age (>30d / >90d / >180d), or current branch diff.',
  },
  debt_dashboard: {
    title: 'Local Tech-Debt Dashboard',
    summary:
      'Inspect hotspot files, tag distribution, author breakdown, and stalest tasks in a native VS Code Webview.',
  },
  sprint_export: {
    title: 'Sprint & Audit Report Export',
    summary:
      'Export filtered TODO lists to Markdown tables, RFC-4180 CSV, or structured JSON for Jira, Linear, or GitHub Issues.',
  },
};

export class FeatureGate {
  constructor(
    private readonly licenseManager: LicenseManager,
    private readonly checkoutUrl: string
  ) {}

  isAllowed(feature: ProFeatureId): boolean {
    void feature;
    return this.licenseManager.isPro();
  }

  requirePro(
    feature: ProFeatureId,
    onBlocked?: (feature: ProFeatureId, checkoutUrl: string) => void
  ): boolean {
    if (this.isAllowed(feature)) {
      return true;
    }
    onBlocked?.(feature, this.checkoutUrl);
    return false;
  }

  getCheckoutUrl(): string {
    return this.checkoutUrl;
  }
}
