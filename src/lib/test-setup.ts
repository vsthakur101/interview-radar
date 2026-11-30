import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Tests must never read or write the real content/ folder or data/radar.db.
const root = fs.mkdtempSync(path.join(os.tmpdir(), "radar-test-"));
process.env.RADAR_ROOT = root;
process.env.RADAR_DB = path.join(root, "test.db");
