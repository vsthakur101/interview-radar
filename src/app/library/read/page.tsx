import fs from "node:fs";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DocReader } from "@/components/DocReader";
import { PdfViewerLoader } from "@/components/PdfViewerLoader";
import { getReadingState, libraryFile } from "@/lib/queries";

export default async function ReadPage({ searchParams }: PageProps<"/library/read">) {
  const sp = await searchParams;
  const rel = typeof sp.path === "string" ? sp.path : "";
  const file = libraryFile(rel);
  if (!file) notFound();
  const name = rel.split("/").pop()!.replace(/\.(pdf|md|markdown)$/i, "");
  const back = (
    <Link href="/library" className="no-print mb-6 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink">
      <ArrowLeft className="size-4" /> Library
    </Link>
  );

  if (/\.pdf$/i.test(file)) {
    const state = getReadingState(rel);
    return <PdfViewerLoader rel={rel} name={name} initialPage={state.page ?? 1} />;
  }
  return <DocReader source={fs.readFileSync(file, "utf8")} header={back} />;
}
