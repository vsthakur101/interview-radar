import { notFound } from "next/navigation";
import { DayView } from "@/components/DayView";
import { getDayQuestions } from "@/lib/queries";
import { today } from "@/lib/paths";

export async function generateMetadata({ params }: PageProps<"/day/[date]">) {
  const { date } = await params;
  return { title: date };
}

export default async function DayPage({ params, searchParams }: PageProps<"/day/[date]">) {
  const { date } = await params;
  const sp = await searchParams;
  const run = typeof sp.run === "string" ? Number(sp.run) || undefined : undefined;
  if (date !== "baseline" && !/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();
  return <DayView day={date} questions={getDayQuestions(date)} isToday={date === today()} run={run} />;
}
