import Link from "next/link";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { Icon } from "./icon";
import { LangToggle } from "./lang-toggle";
import { NavLinks } from "./nav-links";

export function Logo({ lang }: { lang: Lang }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label={t(lang, "brand")}>
      <span className="grid size-9 place-items-center rounded-md bg-primary text-white">
        <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
          <path d="M2 20 9 8l3.5 5.5L15 10l7 10H2z" />
          <circle cx="17.5" cy="5.5" r="2" fill="#F2B33D" />
        </svg>
      </span>
      <span className="leading-none">
        <span className="block text-lg font-extrabold text-secondary">{t(lang, "brand")}</span>
        <span className="block font-en text-[11px] font-medium text-muted-foreground">{t(lang, "brandSub")}</span>
      </span>
    </Link>
  );
}

export function SiteHeader({ lang, loggedIn }: { lang: Lang; loggedIn: boolean }) {
  const nav = [
    { href: "/", label: t(lang, "navHome") },
    { href: "/events", label: t(lang, "navEvents") },
    { href: "/calendar", label: t(lang, "navCal") },
    { href: "/tiesheet", label: t(lang, "navTie") },
    { href: "/results", label: t(lang, "navResults") },
  ];
  return (
    <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-4">
        <Logo lang={lang} />
        <NavLinks items={nav} className="ml-6 hidden lg:flex" />
        <div className="ml-auto flex items-center gap-2">
          <LangToggle lang={lang} />
          <Link
            href={loggedIn ? "/dashboard" : "/login"}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-secondary px-3 text-sm font-semibold text-white hover:bg-secondary/90"
          >
            <Icon name={loggedIn ? "grid" : "login"} />
            <span className="sr-only sm:not-sr-only">{t(lang, loggedIn ? "navDash" : "navLogin")}</span>
          </Link>
        </div>
      </div>
      <NavLinks items={nav} className="container-page flex overflow-x-auto pb-2 scrollbar-none lg:hidden" />
    </header>
  );
}
