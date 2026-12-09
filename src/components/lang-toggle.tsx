"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setLang } from "@/lib/actions";
import type { Lang } from "@/lib/types";

export function LangToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const next: Lang = lang === "ne" ? "en" : "ne";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setLang(next);
          router.refresh();
        })
      }
      className="h-9 rounded-md border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"
    >
      {next === "en" ? "English" : "नेपाली"}
    </button>
  );
}
