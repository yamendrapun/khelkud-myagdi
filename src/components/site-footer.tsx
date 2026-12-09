import Link from "next/link";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { Icon, type IconName } from "./icon";

/** The organization's social media pages. Set the real addresses in .env.local. */
const SOCIAL: { name: string; icon: IconName; href: string }[] = [
  { name: "Facebook", icon: "facebook", href: process.env.NEXT_PUBLIC_FACEBOOK_URL || "https://www.facebook.com/" },
  { name: "Instagram", icon: "instagram", href: process.env.NEXT_PUBLIC_INSTAGRAM_URL || "https://www.instagram.com/" },
  { name: "TikTok", icon: "tiktok", href: process.env.NEXT_PUBLIC_TIKTOK_URL || "https://www.tiktok.com/" },
];

export function SiteFooter({ lang }: { lang: Lang }) {
  return (
    <footer className="mt-16 bg-secondary text-white/80">
      <div className="container-page grid gap-8 py-10 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <p className="text-lg font-extrabold text-white">{t(lang, "brand")}</p>
          <p className="mt-2 max-w-sm text-sm">{t(lang, "footAbout")}</p>
          <p className="mt-3 text-sm">{t(lang, "footAddr")}</p>
          <div className="mt-4">
            <p className="text-xs font-semibold tracking-wide text-white/60 uppercase">{t(lang, "footFollow")}</p>
            <ul className="mt-2 flex gap-2">
              {SOCIAL.map((s) => (
                <li key={s.name}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.name}
                    title={s.name}
                    className="grid size-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white hover:text-secondary"
                  >
                    <Icon name={s.icon} className="size-5" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <nav className="grid content-start gap-2 text-sm">
          <Link href="/events" className="hover:text-white">{t(lang, "navEvents")}</Link>
          <Link href="/calendar" className="hover:text-white">{t(lang, "navCal")}</Link>
          <Link href="/tiesheet" className="hover:text-white">{t(lang, "navTie")}</Link>
          <Link href="/results" className="hover:text-white">{t(lang, "navResults")}</Link>
        </nav>
        <nav className="grid content-start gap-2 text-sm">
          <Link href="/login" className="hover:text-white">{t(lang, "navManage")}</Link>
          <Link href="/login" className="hover:text-white">{t(lang, "addEvent")}</Link>
          <a href="mailto:ads@example.com" className="hover:text-white">{t(lang, "footAdvertise")}</a>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <p className="container-page py-4 text-xs">{t(lang, "footCopy")}</p>
      </div>
    </footer>
  );
}
