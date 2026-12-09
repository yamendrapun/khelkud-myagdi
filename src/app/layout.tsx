import type { Metadata, Viewport } from "next";
import { Inter, Mukta } from "next/font/google";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getLang, getSession } from "@/lib/auth";
import { t } from "@/lib/i18n";
import "./globals.css";

const mukta = Mukta({ subsets: ["devanagari", "latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-mukta", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${t(lang, "brand")} — ${t(lang, "navEvents")}`, template: `%s · ${t(lang, "brand")}` },
    description: t(lang, "heroText"),
    openGraph: { siteName: t(lang, "brand"), type: "website" },
  };
}

export const viewport: Viewport = { themeColor: "#13204a" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const session = await getSession();
  return (
    <html lang={lang} className={`${mukta.variable} ${inter.variable}`}>
      {/* Browser extensions (e.g. ColorZilla) add attributes to <body>; don't treat that as a hydration error. */}
      <body className="min-h-dvh flex flex-col" suppressHydrationWarning>
        <SiteHeader lang={lang} loggedIn={!!session} />
        <main className="flex-1">{children}</main>
        <SiteFooter lang={lang} />
      </body>
    </html>
  );
}
