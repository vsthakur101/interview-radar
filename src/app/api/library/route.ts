import fs from "node:fs";
import { Readable } from "node:stream";
import { type NextRequest } from "next/server";
import { libraryFile } from "@/lib/queries";

export async function GET(req: NextRequest) {
  const rel = req.nextUrl.searchParams.get("path") ?? "";
  const file = libraryFile(rel);
  if (!file) return new Response("Not found", { status: 404 });
  const stat = fs.statSync(file);
  const type = file.toLowerCase().endsWith(".pdf") ? "application/pdf" : "text/markdown; charset=utf-8";
  const stream = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
  return new Response(stream, {
    headers: { "Content-Type": type, "Content-Length": String(stat.size), "Cache-Control": "private, max-age=60" },
  });
}
