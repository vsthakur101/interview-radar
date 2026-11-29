// Copies the PDF.js worker into /public so the PDF reader can load it as a static file.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const src = require.resolve("pdfjs-dist/build/pdf.worker.min.mjs");
fs.mkdirSync("public", { recursive: true });
fs.copyFileSync(src, "public/pdf.worker.min.mjs");
console.log("Copied PDF.js worker to public/pdf.worker.min.mjs");
