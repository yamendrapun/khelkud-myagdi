"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { saveEvent, type FormState } from "@/lib/actions";
import { awardKeys, isPlace } from "@/lib/awards";
import { isTeamSport } from "@/lib/squad";
import { bsStr, toMs } from "@/lib/dates";
import { CAT_INFO, t, type DictKey } from "@/lib/i18n";
import { CATEGORIES, type Category, type EventItem, type Lang, type Organizer, type Text } from "@/lib/types";
import { draftFromForm, EventPreview } from "./event-preview";
import { Icon } from "./icon";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Field } from "./ui/label";
import { NativeSelect } from "./ui/select";
import { Textarea } from "./ui/textarea";
import { keepValues } from "@/lib/form";

type Props = {
  lang: Lang;
  event?: EventItem;
  places: Record<string, Text>;
  /** Only for admins: choose which organizer owns the event. */
  organizers?: { id: string; name: string }[];
  /** Organizers the preview may show: all of them for admins, the organizer's own account otherwise. */
  previewOrgs?: Organizer[];
  /** The logged-in organizer's id (not set for admins). */
  ownOrgId?: string;
};

export function EventForm({ lang, event: e, places, organizers, previewOrgs, ownOrgId }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveEvent, {});
  const [start, setStart] = useState(e?.start ?? "");
  const [end, setEnd] = useState(e?.end ?? "");
  const [cat, setCat] = useState<Category>(e?.cat ?? "football");
  const [regBy, setRegBy] = useState(e?.regDeadline ?? "");
  const award = (k: string) => e?.awards?.find((a) => a.key === k);
  // The Nepali view shows the BS date under each (AD) date picker; the English view shows none.
  const bs = (iso: string) => (lang === "ne" && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? bsStr(toMs(iso), lang) : "");
  const lines = (x?: Text[]) => (x ?? []).map((s) => s.ne).join("\n");

  // Live preview: re-read the form whenever anything in it changes.
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<EventItem | null>(null);
  const refresh = () => formRef.current && setDraft(draftFromForm(formRef.current, e, ownOrgId));
  useEffect(() => {
    refresh();
    // Fields that appear or disappear (award rows, team registration) change the form after a render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, regBy]);
  const previewOrg = previewOrgs?.find((o) => o.id === draft?.organizerId);

  return (
    <form ref={formRef} onSubmit={keepValues(action)} onInput={refresh} onChange={refresh} className="grid gap-6">
      {e ? <input type="hidden" name="id" value={e.id} /> : null}
      <Card>
        <CardHeader>
          <CardTitle>{e ? t(lang, "fEdit") : t(lang, "fNew")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Field label={t(lang, "fNameNe")} className="md:col-span-2">
            <Input name="titleNe" required defaultValue={e?.title.ne} placeholder="जस्तै: राखु भलिबल कप" />
          </Field>
          {organizers ? (
            <Field label={t(lang, "dOrg")} className="md:col-span-2">
              <NativeSelect name="organizerId" defaultValue={e?.organizerId ?? organizers[0]?.id} required>
                {organizers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          ) : null}
          <Field label={t(lang, "fType")}>
            <NativeSelect name="cat" value={cat} onChange={(x) => setCat(x.target.value as Category)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CAT_INFO[c][lang]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t(lang, "fPlace")}>
            <NativeSelect name="place" defaultValue={e?.place ?? "beni"}>
              {Object.entries(places).map(([k, v]) => (
                <option key={k} value={k}>
                  {v[lang] || v.ne}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t(lang, "fStart")} hint={bs(start) ? t(lang, "bsEq", { d: bs(start) }) : undefined}>
            <Input type="date" name="start" required value={start} onChange={(x) => setStart(x.target.value)} />
          </Field>
          <Field label={t(lang, "fEnd")} hint={bs(end) ? t(lang, "bsEq", { d: bs(end) }) : undefined}>
            <Input type="date" name="end" value={end} min={start} onChange={(x) => setEnd(x.target.value)} />
          </Field>
          {cat !== "mela" ? (
            <Field label={t(lang, isTeamSport(cat) ? "fRegByTeam" : "fRegBy")} hint={bs(regBy) ? t(lang, "bsEq", { d: bs(regBy) }) : undefined}>
              <Input type="date" name="regDeadline" value={regBy} max={start || undefined} onChange={(x) => setRegBy(x.target.value)} />
            </Field>
          ) : null}
          {cat !== "mela" && regBy ? (
            <Field label={t(lang, "fRegTime")}>
              <Input type="time" name="regDeadlineTime" defaultValue={e?.regDeadlineTime} />
            </Field>
          ) : null}
          <Field label={t(lang, "fTime")}>
            <Input type="time" name="time" defaultValue={e?.time ?? "10:00"} />
          </Field>
          <Field label={t(lang, "fContact")}>
            <Input type="tel" name="contact" defaultValue={e?.contact} />
          </Field>
          <Field label={t(lang, "fEntry")}>
            <Input name="entryFee" defaultValue={e?.entryFee.ne} placeholder={t(lang, "fEntryPh")} />
          </Field>
          <Field label={t(lang, isTeamSport(cat) ? "fTeams" : "fEntrants")} hint={isTeamSport(cat) ? t(lang, "fTeamsHint") : undefined}>
            <Input type="number" min={0} max={999} inputMode="numeric" name="teams" defaultValue={e?.teams ?? 0} />
          </Field>
          {isTeamSport(cat) ? (
            <fieldset className="grid gap-3 rounded-lg border p-4 md:col-span-2">
              <legend className="px-1 text-sm font-semibold">{t(lang, "fSquadTitle")}</legend>
              <p className="-mt-1 text-xs text-muted-foreground">{t(lang, "fSquadHint")}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label={t(lang, "fSide")}>
                  <Input type="number" min={1} max={30} inputMode="numeric" name="side" placeholder={t(lang, "fSidePh")} defaultValue={e?.squad?.side} />
                </Field>
                <Field label={t(lang, "fPlayers")}>
                  <Input type="number" min={1} max={99} inputMode="numeric" name="players" placeholder={t(lang, "fPlayersPh")} defaultValue={e?.squad?.players || undefined} />
                </Field>
                <Field label={t(lang, "fManagers")}>
                  <Input type="number" min={0} max={9} inputMode="numeric" name="managers" defaultValue={e?.squad?.managers ?? 1} />
                </Field>
              </div>
            </fieldset>
          ) : null}
          <Field label={t(lang, "fDesc")} className="md:col-span-2">
            <Textarea name="desc" rows={4} defaultValue={e?.desc.ne} />
          </Field>
          <Field label={t(lang, "fSched")}>
            <Textarea name="sched" rows={4} defaultValue={lines(e?.sched)} />
          </Field>
          <Field label={t(lang, "fContacts")}>
            <Textarea name="contacts" rows={3} placeholder={t(lang, "fContactsPh")} defaultValue={(e?.contacts ?? []).map((c) => `${c.role.ne}: ${c.phone}`).join("\n")} />
          </Field>
          <Field label={t(lang, "fRules")} className="md:col-span-2">
            <Textarea name="rules" rows={6} defaultValue={lines(e?.rules)} />
          </Field>
          <Field label={t(lang, "fSponsors")} hint={t(lang, "fSponsorsHint")}>
            <Textarea name="sponsors" rows={4} defaultValue={lines(e?.sponsors)} />
          </Field>
          <Field label={t(lang, "fBanner")} hint={t(lang, "fBannerHint")} className="md:col-span-2">
            <Input name="bannerUrl" placeholder="https://… /banners/…jpg" defaultValue={e?.bannerUrl} />
          </Field>
        </CardContent>
      </Card>

      {awardKeys(cat).length ? (
        <Card>
          <CardHeader>
            <CardTitle>{t(lang, "awTitle")}</CardTitle>
            <CardDescription>{t(lang, "awFormHint")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {awardKeys(cat).map((k) => (
              <div key={k} role="group" aria-label={t(lang, `aw_${k}`)} className="grid gap-2 border-t pt-4 first:border-t-0 first:pt-0 sm:grid-cols-[9rem_1fr_1fr] sm:items-center">
                <span className="flex items-center gap-2 font-semibold">
                  <Icon name={isPlace(k) ? "trophy" : "award"} className="size-4 text-primary" />
                  {t(lang, `aw_${k}`)}
                </span>
                <Input name={`aw_prize_${k}`} aria-label={`${t(lang, `aw_${k}`)} — ${t(lang, "awPrize")}`} placeholder={t(lang, "awPrizePh")} defaultValue={award(k)?.prize?.ne} />
                <Input name={`aw_who_${k}`} aria-label={`${t(lang, `aw_${k}`)} — ${t(lang, "awWho")}`} placeholder={t(lang, "awWhoPh")} defaultValue={award(k)?.who?.ne} />
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <details className="rounded-lg border bg-card p-5">
        <summary className="cursor-pointer font-semibold">English (optional)</summary>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field label={t(lang, "fNameEn")} className="md:col-span-2">
            <Input name="titleEn" defaultValue={e && e.title.en !== e.title.ne ? e.title.en : ""} />
          </Field>
          <Field label="Entry fee (English)">
            <Input name="entryFeeEn" defaultValue={e && e.entryFee.en !== e.entryFee.ne ? e.entryFee.en : ""} />
          </Field>
          <Field label="Description (English)" className="md:col-span-2">
            <Textarea name="descEn" rows={3} defaultValue={e && e.desc.en !== e.desc.ne ? e.desc.en : ""} />
          </Field>
        </div>
      </details>

      <EventPreview e={draft} lang={lang} places={places} org={previewOrg} />

      {state.error ? <p className="font-semibold text-destructive">{t(lang, state.error as DictKey)}</p> : null}
      <div>
        <Button size="lg" disabled={pending}>
          {e ? t(lang, "save") : t(lang, "fPublish")}
        </Button>
      </div>
    </form>
  );
}
