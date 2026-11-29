import { NextResponse, type NextRequest } from "next/server";
import { getDays, getFacets, searchQuestions } from "@/lib/queries";
import { prettyDate } from "@/lib/daymd";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  const { items } = searchQuestions({ q: q || undefined, limit: 12 });
  const lower = q.toLowerCase();
  const tags = getFacets()
    .tags.filter((t) => !q || t.name.includes(lower))
    .slice(0, 6);
  const days = getDays()
    .filter((d) => !q || d.day.includes(q) || prettyDate(d.day).toLowerCase().includes(lower))
    .slice(0, 5);
  return NextResponse.json({
    questions: items.map((i) => ({ id: i.id, text: i.text, day: i.day, category: i.category })),
    tags,
    days: days.map((d) => ({ day: d.day, label: prettyDate(d.day), count: d.count })),
  });
}
