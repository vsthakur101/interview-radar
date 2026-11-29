import fs from "node:fs";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { DocReader } from "@/components/DocReader";
import { dayFile } from "@/lib/paths";

export default async function DayDocPage({ params }: PageProps<"/day/[date]/doc">) {
  const { date } = await params;
  if (date !== "baseline" && !/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();
  const file = dayFile(date);
  if (!fs.existsSync(file)) notFound();
  const source = fs.readFileSync(file, "utf8");
  return (
    <DocReader
      source={source}
      header={
        <div className="no-print mb-6 flex items-center gap-2 text-xs text-ink-3">
          <Link href={`/day/${date}`} className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-medium text-ink-2 transition hover:text-ink">
            <LayoutGrid className="size-3.5" /> Card view
          </Link>
          <span className="font-mono">content/daily/{date}.md</span>
        </div>
      }
    />
  );
}
