// pnpm reindex — rebuild the content tables from content/**/*.md.
// Your progress, notes and bookmarks are kept (they're keyed by question id).

import { getDb } from "../src/lib/db";
import { reindex } from "../src/lib/ingest";

const r = reindex(getDb());
console.log(`Reindexed ${r.questions} questions from ${r.days} file(s).`);
