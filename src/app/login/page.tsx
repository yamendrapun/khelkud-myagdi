import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { demoOtp, getLang, getSession, ownerPhones } from "@/lib/auth";
import { getData } from "@/lib/db";
import { L, t } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await getLang(), "loginTitle"), robots: { index: false } };
}

export default async function LoginPage() {
  if (await getSession()) redirect("/dashboard");
  const lang = await getLang();
  // In test mode, list the sample accounts so anyone can try the dashboards.
  const demo = demoOtp()
    ? [
        { phone: ownerPhones()[0] ?? "9800000000", name: lang === "ne" ? "प्रशासक (साइट सञ्चालक)" : "Admin (site owner)" },
        ...((await getData()).staff ?? []).map((m) => ({ phone: m.phone, name: `${L(m.name, lang)} (${t(lang, m.role === "admin" ? "roleAdmin" : "roleEditor")})` })),
        ...(await getData()).organizers.map((o) => ({ phone: o.phone, name: L(o.name, lang) })),
      ]
    : [];
  return (
    <div className="container-page grid max-w-md gap-6 py-12">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold text-secondary">{t(lang, "loginTitle")}</h1>
        <p className="mt-2 text-muted-foreground">{t(lang, "loginSub")}</p>
      </div>
      <LoginForm lang={lang} demo={demo} />
    </div>
  );
}
