"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "@/lib/actions";
import { num } from "@/lib/dates";
import { t, type DictKey } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Field } from "./ui/label";
import { keepValues } from "@/lib/form";

export function LoginForm({ lang, demo }: { lang: Lang; demo: { phone: string; name: string }[] }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, { step: "phone" });
  const err = state.error ? <p className="text-sm font-semibold text-destructive">{t(lang, state.error as DictKey)}</p> : null;

  return (
    <>
      <Card>
        {state.step === "phone" ? (
          <form onSubmit={keepValues(action)}>
            <input type="hidden" name="step" value="phone" />
            <CardContent className="grid gap-4 pt-5">
              <Field label={t(lang, "phone")}>
                <Input name="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="98XXXXXXXX" required defaultValue={state.phone} />
              </Field>
              {err}
              <Button disabled={pending}>{t(lang, "sendCode")}</Button>
            </CardContent>
          </form>
        ) : null}

        {state.step === "code" ? (
          <form onSubmit={keepValues(action)}>
            <input type="hidden" name="phone" value={state.phone} />
            <CardContent className="grid gap-4 pt-5">
              <p className="text-sm">{t(lang, "codeSent", { p: num(state.phone ?? "", lang) })}</p>
              {state.demoCode ? (
                <p className="rounded-md bg-accent/20 p-3 text-sm font-semibold">{t(lang, "demoCode", { c: state.demoCode })}</p>
              ) : null}
              <Field label={t(lang, "code")}>
                <Input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus />
              </Field>
              {err}
              <Button name="step" value="code" disabled={pending}>
                {t(lang, "verifyBtn")}
              </Button>
              <Button type="submit" name="step" value="reset" variant="link" formNoValidate>
                {t(lang, "changeNumber")}
              </Button>
            </CardContent>
          </form>
        ) : null}

        {state.step === "register" ? (
          <form onSubmit={keepValues(action)}>
            <input type="hidden" name="step" value="register" />
            <CardHeader>
              <CardTitle>{t(lang, "newOrgTitle")}</CardTitle>
              <CardDescription>{t(lang, "newOrgSub")}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Field label={t(lang, "orgNameNe")}>
                <Input name="nameNe" required />
              </Field>
              <Field label={t(lang, "orgNameEn")}>
                <Input name="nameEn" />
              </Field>
              {err}
              <Button disabled={pending}>{t(lang, "newOrgBtn")}</Button>
            </CardContent>
          </form>
        ) : null}
      </Card>

      {demo.length && state.step === "phone" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{lang === "ne" ? "परीक्षण खाताहरू" : "Test accounts"}</CardTitle>
            <CardDescription>
              {lang === "ne" ? "परीक्षण मोडमा मात्र देखिन्छ। छानेर ड्यासबोर्ड हेर्नुहोस्।" : "Shown only in test mode. Pick one to try its dashboard."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-1">
            {demo.map((d) => (
              <form key={d.phone + d.name} onSubmit={keepValues(action)}>
                <input type="hidden" name="step" value="phone" />
                <input type="hidden" name="phone" value={d.phone} />
                <button className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-muted">
                  <span className="font-semibold">{d.name}</span>
                  <span className="font-en text-xs text-muted-foreground">{d.phone}</span>
                </button>
              </form>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}
