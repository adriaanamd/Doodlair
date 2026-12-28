import { MAX_RECENT_PROJECTS, type RecentProjectEntry } from '../../shared/index.js';

export function recordRecentProject(
  existing: readonly RecentProjectEntry[],
  entry: RecentProjectEntry,
): RecentProjectEntry[] {
  const filtered = existing.filter((item) => item.documentId !== entry.documentId);
  return [entry, ...filtered].slice(0, MAX_RECENT_PROJECTS);
}

export function removeRecentProject(
  existing: readonly RecentProjectEntry[],
  documentId: string,
): RecentProjectEntry[] {
  return existing.filter((item) => item.documentId !== documentId);
}
