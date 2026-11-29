import type { Metadata } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import { Sidebar } from "@/components/Sidebar";
import { CommandPalette } from "@/components/CommandPalette";
import { getDays, getStats } from "@/lib/queries";
import "./globals.css";

// Every page reads the local SQLite DB at request time.
export const dynamic = "force-dynamic";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: { default: "Interview Radar", template: "%s · Interview Radar" },
  description: "Daily, de-duplicated senior frontend interview questions",
};

const themeScript = `(() => { try {
  const t = localStorage.getItem('theme');
  const dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle('dark', dark);
} catch {} })();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const stats = getStats();
  const days = getDays().filter((d) => d.day !== "baseline");
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        <div className="flex min-h-dvh">
          <Sidebar total={stats.total} done={stats.done} streak={stats.streak} latestDay={days[0]?.day ?? null} />
          <div className="min-w-0 flex-1">{children}</div>
        </div>
        <CommandPalette />
      </body>
    </html>
  );
}
