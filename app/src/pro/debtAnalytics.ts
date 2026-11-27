import type { DebtAnalyticsSummary, TodoItem } from '../core/types';

export function computeDebtAnalytics(items: TodoItem[]): DebtAnalyticsSummary {
  const totalCount = items.length;

  // Tag distribution
  const tagCounts = new Map<string, number>();
  for (const item of items) {
    tagCounts.set(item.tag, (tagCounts.get(item.tag) ?? 0) + 1);
  }
  const byTag = Array.from(tagCounts.entries())
    .map(([tag, count]) => ({
      tag,
      count,
      percentage:
        totalCount > 0 ? Math.round((count / totalCount) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

  // Hotspot files (top 10)
  const fileMap = new Map<string, { count: number; tags: Map<string, number> }>();
  for (const item of items) {
    let entry = fileMap.get(item.relativePath);
    if (!entry) {
      entry = { count: 0, tags: new Map() };
      fileMap.set(item.relativePath, entry);
    }
    entry.count++;
    entry.tags.set(item.tag, (entry.tags.get(item.tag) ?? 0) + 1);
  }

  const hotspots = Array.from(fileMap.entries())
    .map(([relativePath, data]) => {
      let topTag = 'TODO';
      let topCount = -1;
      for (const [t, c] of data.tags.entries()) {
        if (c > topCount) {
          topTag = t;
          topCount = c;
        }
      }
      return { relativePath, count: data.count, topTag };
    })
    .sort((a, b) => b.count - a.count || a.relativePath.localeCompare(b.relativePath))
    .slice(0, 10);

  // Git-blame metrics
  let staleOver30Days = 0;
  let staleOver90Days = 0;
  let uncommittedCount = 0;

  const authorStats = new Map<string, { count: number; totalAge: number }>();
  for (const item of items) {
    const blame = item.gitBlame;
    if (!blame) continue;
    if (blame.isUncommitted) {
      uncommittedCount++;
    } else {
      if (blame.ageDays >= 30) staleOver30Days++;
      if (blame.ageDays >= 90) staleOver90Days++;
    }

    const author = blame.author || 'Unknown';
    const cur = authorStats.get(author) ?? { count: 0, totalAge: 0 };
    cur.count++;
    cur.totalAge += blame.ageDays;
    authorStats.set(author, cur);
  }

  const byAuthor = Array.from(authorStats.entries())
    .map(([author, stats]) => ({
      author,
      count: stats.count,
      avgAgeDays: Math.round(stats.totalAge / stats.count),
    }))
    .sort((a, b) => b.count - a.count || a.author.localeCompare(b.author));

  const oldestItems = items
    .filter((i) => i.gitBlame && !i.gitBlame.isUncommitted)
    .sort((a, b) => (b.gitBlame?.ageDays ?? 0) - (a.gitBlame?.ageDays ?? 0))
    .slice(0, 20);

  return {
    totalCount,
    byTag,
    hotspots,
    oldestItems,
    byAuthor,
    staleOver30Days,
    staleOver90Days,
    uncommittedCount,
  };
}
