"use client";

import { useActionState } from "react";
import { saveAd, type FormState } from "@/lib/actions";
import { t, type DictKey } from "@/lib/i18n";
import { AD_PLACES, type Ad, type Lang } from "@/lib/types";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Field } from "./ui/label";
import { keepValues } from "@/lib/form";

const PL: Record<string, DictKey> = { home: "plHome", list: "plList", side: "plSide" };
const COLORS = ["#13204A", "#C1272D", "#1f7a4d", "#1d5fbf", "#c07a12", "#6a4fb3"];

export function AdForm({ lang, ad }: { lang: Lang; ad?: Ad }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveAd, {});
  return (
    <Card>
      <CardHeader>
        <CardTitle>{ad ? t(lang, "edit") : t(lang, "aNew")}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={keepValues(action)} className="grid gap-4 md:grid-cols-2">
          {ad ? <input type="hidden" name="id" value={ad.id} /> : null}
          <Field label={t(lang, "aBizNe")}>
            <Input name="bizNe" required defaultValue={ad?.biz.ne} />
          </Field>
          <Field label={t(lang, "aBizEn")}>
            <Input name="bizEn" defaultValue={ad?.biz.en} />
          </Field>
          <Field label={t(lang, "aTagNe")}>
            <Input name="tagNe" defaultValue={ad?.tag.ne} />
          </Field>
          <Field label={t(lang, "aTagEn")}>
            <Input name="tagEn" defaultValue={ad?.tag.en} />
          </Field>
          <Field label={t(lang, "aPhone")}>
            <Input name="phone" type="tel" defaultValue={ad?.phone} />
          </Field>
          <Field label={t(lang, "aLink")}>
            <Input name="link" type="url" placeholder="https://" defaultValue={ad?.link} />
          </Field>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-semibold">{t(lang, "aPlace")}</legend>
            {AD_PLACES.map((p) => (
              <label key={p} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="places" value={p} defaultChecked={ad ? ad.places.includes(p) : true} className="size-4 accent-primary" />
                {t(lang, PL[p])}
              </label>
            ))}
          </fieldset>
          <fieldset className="grid content-start gap-2">
            <legend className="mb-2 text-sm font-semibold">{t(lang, "aColor")}</legend>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <label key={c} className="cursor-pointer">
                  <input type="radio" name="color" value={c} defaultChecked={(ad?.color ?? COLORS[0]).toLowerCase() === c.toLowerCase()} className="peer sr-only" />
                  <span className="block size-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-foreground" style={{ background: c }} />
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex items-center gap-3 md:col-span-2">
            <Button disabled={pending}>{t(lang, "save")}</Button>
            {state.error ? <span className="text-sm font-semibold text-destructive">{t(lang, state.error as DictKey)}</span> : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
