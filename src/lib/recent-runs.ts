const STORAGE_KEY = "soullocke-recent-runs";
const MAX_RECENT = 5;

export interface RecentRun {
  id: string;
  name: string;
  game: string;
  visitedAt: number;
}

export function getRecentRuns(): RecentRun[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as RecentRun[];
  } catch {
    return [];
  }
}

export function addRecentRun(run: { id: string; name: string; game: string }): void {
  if (typeof window === "undefined") return;
  const runs = getRecentRuns().filter((r) => r.id !== run.id);
  runs.unshift({ ...run, visitedAt: Date.now() });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(runs.slice(0, MAX_RECENT)));
}

export function removeRecentRun(runId: string): void {
  if (typeof window === "undefined") return;
  const runs = getRecentRuns().filter((r) => r.id !== runId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
}
