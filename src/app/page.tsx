import Link from "next/link";
import { DayView } from "@/components/DayView";
import { getDayQuestions, getDays } from "@/lib/queries";
import { today } from "@/lib/paths";
import { prettyDate } from "@/lib/daymd";

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const run = typeof sp.run === "string" ? Number(sp.run) || undefined : undefined;
  const day = today();
  const qs = getDayQuestions(day);
  if (qs.length > 0) return <DayView day={day} questions={qs} isToday run={run} />;

  const latest = getDays().find((d) => d.day !== "baseline");
  if (!latest) return <DayView day={day} questions={[]} isToday />;

  return (
    <>
      <div className="no-print mx-auto max-w-[1180px] px-5 pt-6 sm:px-8">
        <div className="rounded-xl border border-line bg-accent-soft/50 px-4 py-2.5 text-sm text-ink-2">
          No set collected for today yet — ask Claude for <span className="font-medium text-ink">“today&apos;s questions”</span>. Showing the latest set from{" "}
          <Link href={`/day/${latest.day}`} className="font-medium text-ink underline underline-offset-4">
            {prettyDate(latest.day)}
          </Link>
          .
        </div>
      </div>
      <DayView day={latest.day} questions={getDayQuestions(latest.day)} />
    </>
  );
}
