import Link from "next/link";
import { notFound } from "next/navigation";
import { BracketView } from "@/components/bracket-view";
import { DeleteBracketButton } from "@/components/dash-buttons";
import { Icon } from "@/components/icon";
import { CreateBracketForm, SheetEditor, TieEditor } from "@/components/tie-editor";
import { getLang, requireSession } from "@/lib/auth";
import { getData } from "@/lib/db";
import { L, t } from "@/lib/i18n";
import { can } from "@/lib/permissions";
import { publicBracket } from "@/lib/queries";
import { dateMain } from "@/lib/dates";

export default async function TieSheetEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireSession();
  const lang = await getLang();
  const d = await getData();
  const e = d.events.find((x) => x.id === Number(id)) ?? null;
  if (!e || !can(s, "event:edit", e)) notFound();

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/dashboard/events" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <Icon name="arrowL" />
            {t(lang, "tabEvents")}
          </Link>
          <h2 className="text-xl font-extrabold">{L(e.title, lang)}</h2>
        </div>
        {e.bracket ? (
          <div className="flex gap-2">
            {publicBracket(e) ? (
              <Link href={`/tiesheet?e=${e.id}`} className="text-sm font-semibold text-primary hover:underline">
                {t(lang, "viewTie")} →
              </Link>
            ) : null}
            <DeleteBracketButton id={e.id} label={t(lang, "tsReset")} confirmText={t(lang, "tsResetQ")} />
          </div>
        ) : null}
      </div>

      {e.bracket ? (
        <>
          <div className="rounded-xl border bg-card p-4">
            <BracketView b={e.bracket} lang={lang} />
          </div>
          {!publicBracket(e) && e.regDeadline ? (
            <p className="flex items-center gap-2 rounded-md border bg-muted px-4 py-3 text-sm font-semibold">
              <Icon name="eye" />
              {t(lang, "tsHiddenDash", { d: dateMain({ start: e.regDeadline, end: e.regDeadline }, lang) })}
            </p>
          ) : null}
          {e.teams && e.teams !== e.bracket.teams.length ? (
            <p className="rounded-md border border-accent bg-accent/10 px-4 py-3 text-sm font-semibold">{t(lang, "tsMismatch", { n: e.teams, m: e.bracket.teams.length })}</p>
          ) : null}
          <SheetEditor e={e} lang={lang} />
          <TieEditor e={e} lang={lang} />
        </>
      ) : (
        <CreateBracketForm eventId={e.id} total={e.teams} lang={lang} />
      )}
    </div>
  );
}
