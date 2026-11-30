import path from "node:path";

const ROOT = process.env.RADAR_ROOT ?? process.cwd();

export const paths = {
  root: ROOT,
  content: path.join(ROOT, "content"),
  daily: path.join(ROOT, "content", "daily"),
  inbox: path.join(ROOT, "content", "inbox"),
  processed: path.join(ROOT, "content", "inbox", "processed"),
  baseline: path.join(ROOT, "content", "baseline.md"),
  library: path.join(ROOT, "library"),
  db: process.env.RADAR_DB ?? path.join(ROOT, "data", "radar.db"),
};

export function dayFile(day: string) {
  return day === "baseline" ? paths.baseline : path.join(paths.daily, `${day}.md`);
}

/**
 * Hour (local time) when a new "day" starts. Late-night work before this hour still
 * counts as the previous day, like most habit trackers. Override with RADAR_DAY_CUTOFF.
 */
export const DAY_CUTOFF_HOURS = Number(process.env.RADAR_DAY_CUTOFF ?? 4);

/** The study day a moment belongs to, as YYYY-MM-DD (local time, shifted by the cutoff). */
export function dayKey(at: Date = new Date(), cutoffHours = DAY_CUTOFF_HOURS): string {
  const d = new Date(at.getTime() - cutoffHours * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Today's study day (before the cutoff hour this is still yesterday). */
export function today(): string {
  return dayKey();
}
