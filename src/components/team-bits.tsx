"use client";

import { useActionState, useTransition } from "react";
import { addStaff, removeStaff, setStaffRole, type FormState } from "@/lib/actions";
import { keepValues } from "@/lib/form";
import { t } from "@/lib/i18n";
import type { Lang, StaffMember } from "@/lib/types";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Field } from "./ui/label";
import { NativeSelect } from "./ui/select";

export function AddStaffForm({ lang }: { lang: Lang }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addStaff, {});
  return (
    <form onSubmit={keepValues(action)} className="grid gap-3 md:grid-cols-[1fr_1fr_160px_auto] md:items-end">
      <Field label={t(lang, "phone")}>
        <Input name="phone" type="tel" inputMode="numeric" placeholder="98XXXXXXXX" required />
      </Field>
      <Field label={t(lang, "teamName")}>
        <Input name="name" required />
      </Field>
      <Field label={t(lang, "teamRole")}>
        <NativeSelect name="role" defaultValue="editor">
          <option value="editor">{t(lang, "roleEditor")}</option>
          <option value="admin">{t(lang, "roleAdmin")}</option>
        </NativeSelect>
      </Field>
      <Button disabled={pending}>{t(lang, "teamAdd")}</Button>
      {state.error ? (
        <p role="alert" className="text-sm font-semibold text-destructive md:col-span-4">
          {t(lang, state.error as Parameters<typeof t>[1])}
        </p>
      ) : state.ok ? (
        <p className="text-sm font-semibold text-green-700 md:col-span-4">{t(lang, "saved")}</p>
      ) : null}
    </form>
  );
}

/** Role dropdown and remove button for one team member. Changes apply straight away. */
export function StaffControls({ lang, member }: { lang: Lang; member: StaffMember }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-2">
      <NativeSelect
        aria-label={t(lang, "teamRole")}
        defaultValue={member.role}
        disabled={pending}
        onChange={(e) => {
          const role = e.currentTarget.value as StaffMember["role"];
          start(() => setStaffRole(member.phone, role));
        }}
        className="w-36"
      >
        <option value="editor">{t(lang, "roleEditor")}</option>
        <option value="admin">{t(lang, "roleAdmin")}</option>
      </NativeSelect>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="text-destructive"
        disabled={pending}
        onClick={() => {
          if (window.confirm(t(lang, "teamRemoveQ"))) start(() => removeStaff(member.phone));
        }}
      >
        {t(lang, "teamRemove")}
      </Button>
    </div>
  );
}
