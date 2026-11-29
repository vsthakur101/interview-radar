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

/** Today in the user's local timezone as YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
