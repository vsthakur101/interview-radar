import type { NextConfig } from "next";

// Local-only app backed by SQLite: every page reads the DB at request time,
// so Cache Components is off and the root layout opts into dynamic rendering.
const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
