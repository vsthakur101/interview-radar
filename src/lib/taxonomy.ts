// Controlled vocabulary so tags and sections don't drift day to day.

export const CATEGORIES = [
  { id: "hld", label: "Frontend System Design (HLD)", short: "HLD", hue: 262 },
  { id: "lld", label: "LLD & Machine Coding", short: "LLD", hue: 200 },
  { id: "javascript", label: "JavaScript", short: "JS", hue: 48 },
  { id: "typescript", label: "TypeScript", short: "TS", hue: 215 },
  { id: "react", label: "React & Next.js", short: "React", hue: 190 },
  { id: "css", label: "CSS & Layout", short: "CSS", hue: 320 },
  { id: "browser", label: "Browser, Networking & Web APIs", short: "Browser", hue: 160 },
  { id: "performance", label: "Performance & Web Vitals", short: "Perf", hue: 25 },
  { id: "a11y", label: "Accessibility", short: "A11y", hue: 140 },
  { id: "security", label: "Security", short: "Security", hue: 0 },
  { id: "testing", label: "Testing & Quality", short: "Testing", hue: 100 },
  { id: "tooling", label: "Build, Tooling & Infra", short: "Tooling", hue: 30 },
  { id: "architecture", label: "Architecture & Design Systems", short: "Arch", hue: 240 },
  { id: "ai", label: "AI-Assisted Development", short: "AI", hue: 280 },
  { id: "behavioral", label: "Behavioral & Leadership", short: "Behavioral", hue: 345 },
  { id: "dsa", label: "DSA", short: "DSA", hue: 60 },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

export const QUESTION_TYPES = [
  "conceptual",
  "coding",
  "hld",
  "lld",
  "debugging",
  "scenario",
  "behavioral",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const TAGS = [
  // language & framework
  "javascript", "typescript", "react", "nextjs", "react-server-components", "hooks",
  "closures", "event-loop", "async", "promises", "prototypes", "this", "generics",
  "type-system", "polyfills",
  // ui & platform
  "css", "layout", "animations", "responsive", "dom", "events", "browser",
  "rendering", "networking", "http", "caching", "web-apis", "web-workers",
  "service-workers", "storage", "websockets", "real-time",
  // quality
  "performance", "web-vitals", "bundle-size", "memory", "a11y", "security",
  "auth", "testing", "e2e", "observability", "error-handling", "i18n",
  // architecture
  "state-management", "data-fetching", "forms", "design-system", "component-api",
  "micro-frontends", "monorepo", "build-tooling", "ci-cd", "ssr", "offline",
  "virtualization", "pagination", "search", "media", "seo", "api-design",
  "system-design-hld", "lld-machine-coding",
  // people
  "behavioral", "leadership", "mentoring", "conflict", "ownership",
  "stakeholders", "estimation",
  // misc
  "ai-assisted-dev", "dsa", "trivia",
] as const;
export type Tag = (typeof TAGS)[number];

export function categoryOf(id: string) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export function categoryOrder(id: string) {
  const i = CATEGORIES.findIndex((c) => c.id === id);
  return i === -1 ? 999 : i;
}
