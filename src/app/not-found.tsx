import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getLang } from "@/lib/auth";
import { t } from "@/lib/i18n";

export default async function NotFound() {
  const lang = await getLang();
  return (
    <div className="container-page grid place-items-center gap-4 py-24 text-center">
      <p className="text-6xl font-extrabold text-primary">404</p>
      <p className="text-lg">{t(lang, "notFound")}</p>
      <Link href="/events" className={buttonVariants()}>
        {t(lang, "navEvents")}
      </Link>
    </div>
  );
}
