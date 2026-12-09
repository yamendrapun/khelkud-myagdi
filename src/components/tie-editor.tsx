"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { createBracket, saveMatch, saveSheet, setBestOf, type FormState } from "@/lib/actions";
import { applyDraw, resolveBracket, roundKey, usesSets, type ResolvedMatch } from "@/lib/bracket";
import { num } from "@/lib/dates";
import { L, t, type DictKey } from "@/lib/i18n";
import type { Bracket, EventItem, Lang } from "@/lib/types";
import { cn } from "@/lib/utils";
import { isTeamSport } from "@/lib/squad";
import { BracketView } from "./bracket-view";
import { Icon } from "./icon";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { NativeSelect } from "./ui/select";
import { Textarea } from "./ui/textarea";
import { keepValues } from "@/lib/form";

const Msg = ({ state, lang }: { state: FormState; lang: Lang }) =>
  state.error ? (
    <span className="text-xs font-semibold text-destructive">{t(lang, state.error as DictKey, state.errorVars)}</span>
  ) : state.ok ? (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700">
      <Icon name="check" />
      {t(lang, "saved")}
    </span>
  ) : null;

export function CreateBracketForm({ eventId, total, lang }: { eventId: number; total: number; lang: Lang }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createBracket.bind(null, eventId), {});
  const [named, setNamed] = useState(0);
  const fromTotal = total >= 2;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t(lang, "tieTitle")}</CardTitle>
        <CardDescription>{t(lang, "tsHelp")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={keepValues(action)} className="grid gap-3">
          {fromTotal ? (
            <p className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-sm font-semibold">
              <Icon name="users" />
              {t(lang, "tsTotal", { n: total })}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">{t(lang, "tsSetTotal")}</p>
          )}
          <label htmlFor="ts-names" className="text-sm font-semibold">{t(lang, fromTotal ? "tsNamesOpt" : "tsTeams")}</label>
          <Textarea
            id="ts-names"
            name="teams"
            rows={fromTotal ? Math.min(Math.max(total, 4), 12) : 10}
            required={!fromTotal}
            onChange={(x) => setNamed(x.target.value.split("\n").filter((l) => l.trim() && !/^(bye|बाई|-|—)$/i.test(l.trim())).length)}
            placeholder={"बेनी युनाइटेड\nदरबाङ एफसी\nराखु टाइगर्स\nतातोपानी स्टार"}
          />
          {fromTotal ? (
            <p className={cn("text-xs", named > total ? "font-semibold text-destructive" : "text-muted-foreground")}>
              {t(lang, "tsNamedOf", { n: named, total })} · {t(lang, "tsNamesHint")}
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">{t(lang, "tsByeHint")}</p>
          <div className="flex flex-wrap gap-2">
            <Button name="mode" value="draw" disabled={pending}>
              <Icon name="dice" />
              {t(lang, "tsDraw")}
            </Button>
            <Button name="mode" value="order" variant="outline" disabled={pending}>
              {t(lang, "tsOrder")}
            </Button>
          </div>
          <Msg state={state} lang={lang} />
        </form>
      </CardContent>
    </Card>
  );
}

function MatchRow({ e, b, mt, round, lang }: { e: EventItem; b: Bracket; mt: ResolvedMatch; round: string; lang: Lang }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveMatch.bind(null, e.id, mt.r, mt.m), {});
  const known = (i: number | null) => i !== null && i >= 0;
  const ready = known(mt.a) && known(mt.b);
  const name = (i: number | null, feed: number | null) => (known(i) ? L(b.teams[i!], lang) : t(lang, "winnerOf", { n: feed ?? 0 }));
  const sets = usesSets(e.cat);
  const bo = b.bestOf ?? 3;
  const r = mt.res;
  const done = mt.winner >= 0;

  return (
    <form onSubmit={keepValues(action)} className={cn("grid gap-3 border-b p-4 last:border-0", done && "bg-muted/30")}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-semibold">
          {round} · {t(lang, "matchNo", { n: mt.no ?? 0 })}
        </span>
        <Msg state={state} lang={lang} />
      </div>
      <p className="font-semibold">
        <span className={cn(mt.winner === mt.a && done && "text-primary")}>{name(mt.a, mt.fa)}</span>
        <span className="mx-2 text-muted-foreground">v</span>
        <span className={cn(mt.winner === mt.b && done && "text-primary")}>{name(mt.b, mt.fb)}</span>
      </p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[150px_120px_1fr]">
        <Input type="date" name="date" defaultValue={r.date} aria-label={t(lang, "thDate")} />
        <Input type="time" name="time" defaultValue={r.time} aria-label={t(lang, "fTime")} />
        {!ready ? <p className="col-span-2 self-center text-xs text-muted-foreground sm:col-span-1">{t(lang, "tsWait")}</p> : null}
      </div>

      {ready && sets ? (
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: bo }, (_, i) => (
            <div key={i} className="grid gap-1">
              <span className="text-[11px] font-semibold text-muted-foreground">{t(lang, "setN", { n: num(i + 1, lang) })}</span>
              <div className="flex items-center gap-1">
                <Input name={`s${i}a`} type="number" min={0} max={99} inputMode="numeric" defaultValue={r.sets?.[i]?.[0]} className="h-9 w-16 px-1 text-center" />
                <span>–</span>
                <Input name={`s${i}b`} type="number" min={0} max={99} inputMode="numeric" defaultValue={r.sets?.[i]?.[1]} className="h-9 w-16 px-1 text-center" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {ready && !sets ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input name="sa" type="number" min={0} inputMode="numeric" defaultValue={r.sa} className="h-9 w-16 px-1 text-center" aria-label="A" />
          <span>–</span>
          <Input name="sb" type="number" min={0} inputMode="numeric" defaultValue={r.sb} className="h-9 w-16 px-1 text-center" aria-label="B" />
          <NativeSelect name="w" defaultValue={r.w === undefined ? "" : String(r.w)} className="h-9 w-auto">
            <option value="">{t(lang, "tsWinner")}</option>
            <option value="0">{name(mt.a, mt.fa)}</option>
            <option value="1">{name(mt.b, mt.fb)}</option>
          </NativeSelect>
        </div>
      ) : null}

      {ready ? <Input name="note" placeholder={t(lang, "tsNotePh")} defaultValue={r.note ? L(r.note, lang) : ""} /> : null}
      {ready && isTeamSport(e.cat) ? (
        <Input name="motm" placeholder={t(lang, "motmPh")} aria-label={t(lang, "motmShort")} defaultValue={r.motm ? L(r.motm, lang) : ""} />
      ) : null}

      <div>
        <Button size="sm" disabled={pending}>
          {t(lang, "save")}
        </Button>
      </div>
    </form>
  );
}

export function TieEditor({ e, lang }: { e: EventItem; lang: Lang }) {
  const b = e.bracket!;
  const R = resolveBracket(b);
  const [pending, start] = useTransition();
  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b">
        <CardTitle>{t(lang, "tsResults")}</CardTitle>
        {usesSets(e.cat) ? (
          <>
            <CardDescription>{t(lang, "setsHint")}</CardDescription>
            <label className="mt-2 flex items-center gap-2 text-sm font-semibold">
              {t(lang, "bestOf")}
              <NativeSelect
                className="h-9 w-auto"
                defaultValue={String(b.bestOf ?? 3)}
                disabled={pending}
                onChange={(x) => {
                  const v = Number(x.target.value) as 3 | 5;
                  start(() => setBestOf(e.id, v));
                }}
              >
                <option value="3">{t(lang, "bo3")}</option>
                <option value="5">{t(lang, "bo5")}</option>
              </NativeSelect>
            </label>
          </>
        ) : null}
      </CardHeader>
      {R.rounds.map((round, r) => (
        <div key={`${r}-${b.bestOf}`}>
          <p className="bg-muted px-4 py-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">{t(lang, roundKey(round.length) as DictKey)}</p>
          {round
            .filter((mt) => !mt.bye)
            .map((mt) => (
              <MatchRow
                // Re-mount when the teams change so the inputs show fresh values.
                key={`${mt.m}-${mt.a}-${mt.b}-${b.bestOf}`}
                e={e}
                b={b}
                mt={mt}
                round={t(lang, roundKey(round.length) as DictKey)}
                lang={lang}
              />
            ))}
        </div>
      ))}
    </Card>
  );
}

type Spot = { slot: number } | { tray: number };

/**
 * One card to edit teams and the first-round draw.
 * Mouse: drag a team onto another spot. Touch (or mouse): tap a team, then tap where it should go.
 * Dropping onto a taken spot swaps the two teams. Everything is saved together with one button.
 */
export function SheetEditor({ e, lang }: { e: EventItem; lang: Lang }) {
  const b = e.bracket!;
  const [state, action, pending] = useActionState<FormState, FormData>(saveSheet.bind(null, e.id), {});
  // Re-mount after a save so the editor starts from the saved tie sheet.
  return <SheetForm key={`${b.slots.join(",")}|${b.teams.map((x) => x.ne).join("|")}`} b={b} lang={lang} state={state} action={action} pending={pending} />;
}

type SheetFormProps = { b: Bracket; lang: Lang; state: FormState; action: (f: FormData) => void; pending: boolean };

function SheetForm({ b, lang, state, action, pending }: SheetFormProps) {
  const [names, setNames] = useState(() => b.teams.map((x) => x.ne));
  const [slots, setSlots] = useState(b.slots);
  const [picked, setPicked] = useState<Spot | null>(null);
  const [dragOver, setDragOver] = useState<number | "tray" | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [newName, setNewName] = useState("");

  const label = (ti: number) => (ti < b.teams.length && names[ti] === b.teams[ti].ne ? L(b.teams[ti], lang) : names[ti]);
  const tray = names.map((_, ti) => ti).filter((ti) => !slots.includes(ti));
  const free = slots.filter((x) => x === null).length;
  const doubleBye = (m: number) => slots[2 * m] === null && slots[2 * m + 1] === null;
  const anyDoubleBye = Array.from({ length: slots.length / 2 }, (_, m) => doubleBye(m)).some(Boolean);
  const changed = slots.some((x, i) => x !== b.slots[i]) || names.length !== b.teams.length || names.some((n, i) => n !== b.teams[i]?.ne);
  // What the tie sheet will look like after saving (null while the draw is invalid).
  const draft = useMemo(() => {
    if (!changed) return null;
    const d = structuredClone(b);
    d.teams = names.map((n, i) => (b.teams[i]?.ne === n ? b.teams[i] : { ne: n.trim() || "—", en: n.trim() || "—" }));
    return applyDraw(d, slots) ? null : d;
  }, [b, names, slots, changed]);
  const results = (x: Bracket) => x.res.flat().filter((r) => r && (r.w !== undefined || r.sets?.length)).length;
  const cleared = draft ? results(b) - results(draft) : 0;
  const teamAt = (s: Spot) => ("slot" in s ? slots[s.slot] : s.tray);
  const same = (x: Spot | null, y: Spot) => !!x && JSON.stringify(x) === JSON.stringify(y);

  /** Move a team to a slot (swapping with whoever is there) or back to the tray. */
  const move = (from: Spot, to: number | "tray") => {
    const ti = teamAt(from);
    if (ti === null) return;
    setSlots((cur) => {
      const next = [...cur];
      if (to === "tray") {
        if ("slot" in from) next[from.slot] = null;
      } else if ("slot" in from) {
        [next[from.slot], next[to]] = [next[to], next[from.slot]];
      } else {
        next[to] = ti; // whoever was there goes to the tray
      }
      return next;
    });
    setPicked(null);
  };

  const tapSlot = (i: number) => {
    if (picked && !same(picked, { slot: i })) move(picked, i);
    else if (slots[i] !== null) setPicked(same(picked, { slot: i }) ? null : { slot: i });
  };

  const addTeam = () => {
    const n = newName.trim();
    const spot = slots.indexOf(null);
    if (!n || spot < 0) return;
    setNames((cur) => [...cur, n]);
    setSlots((cur) => cur.map((x, i) => (i === spot ? names.length : x)));
    setNewName("");
  };

  const chip = (ti: number, from: Spot) => {
    const isPicked = same(picked, from);
    return (
      <div
        draggable={editing !== ti}
        onDragStart={(ev) => {
          ev.dataTransfer.setData("text/plain", JSON.stringify(from));
          ev.dataTransfer.effectAllowed = "move";
          setPicked(null);
        }}
        onDragEnd={() => setDragOver(null)}
        onClick={(ev) => {
          ev.stopPropagation();
          if ("slot" in from) tapSlot(from.slot);
          else setPicked(isPicked ? null : from);
        }}
        className={cn(
          "flex h-9 min-w-0 flex-1 cursor-grab touch-manipulation items-center gap-1 rounded-md border bg-card pl-2 text-sm font-semibold select-none active:cursor-grabbing",
          isPicked && "border-primary ring-2 ring-primary/40",
          ti >= b.teams.length && "border-dashed border-primary/60",
        )}
      >
        <Icon name="grip" className="size-3.5 text-muted-foreground" />
        {editing === ti ? (
          <Input
            autoFocus
            value={names[ti]}
            onClick={(ev) => ev.stopPropagation()}
            onChange={(ev) => setNames((cur) => cur.map((n, j) => (j === ti ? ev.target.value : n)))}
            onBlur={() => setEditing(null)}
            onKeyDown={(ev) => {
              if (ev.key === "Enter" || ev.key === "Escape") {
                ev.preventDefault();
                setEditing(null);
              }
            }}
            className="h-7 min-w-0 flex-1 px-1.5"
          />
        ) : (
          <span className={cn("min-w-0 flex-1 truncate", !names[ti].trim() && "text-destructive")}>{label(ti) || "—"}</span>
        )}
        <button
          type="button"
          title={t(lang, "tsRename")}
          aria-label={`${t(lang, "tsRename")}: ${label(ti)}`}
          onClick={(ev) => {
            ev.stopPropagation();
            setPicked(null);
            setEditing(ti);
          }}
          className="grid size-7 shrink-0 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Icon name="pencil" className="size-3.5" />
        </button>
        {"slot" in from ? (
          <button
            type="button"
            title={t(lang, "tsRemove")}
            aria-label={`${t(lang, "tsRemove")}: ${label(ti)}`}
            onClick={(ev) => {
              ev.stopPropagation();
              move(from, "tray");
            }}
            className="mr-0.5 grid size-7 shrink-0 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-destructive"
          >
            <Icon name="x" className="size-3.5" />
          </button>
        ) : (
          <span className="w-1" />
        )}
      </div>
    );
  };

  const dropProps = (target: number | "tray") => ({
    onDragOver: (ev: React.DragEvent) => {
      ev.preventDefault();
      setDragOver(target);
    },
    onDragLeave: () => setDragOver((cur) => (cur === target ? null : cur)),
    onDrop: (ev: React.DragEvent) => {
      ev.preventDefault();
      setDragOver(null);
      try {
        move(JSON.parse(ev.dataTransfer.getData("text/plain")) as Spot, target);
      } catch {}
    },
  });

  const slot = (i: number) => {
    const ti = slots[i];
    return (
      <div {...dropProps(i)} className={cn("flex min-w-0 flex-1 rounded-md", dragOver === i && "ring-2 ring-primary")}>
        {ti !== null ? (
          chip(ti, { slot: i })
        ) : (
          <button
            type="button"
            onClick={() => tapSlot(i)}
            className={cn(
              "h-9 flex-1 rounded-md border border-dashed text-sm text-muted-foreground",
              picked && "border-primary bg-primary/5 text-primary",
            )}
          >
            {t(lang, "tsBye")}
          </button>
        )}
      </div>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t(lang, "tsDrawTitle")}</CardTitle>
        <CardDescription>{t(lang, "tsDrawHint")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="grid grid-cols-1 gap-4">
          <input type="hidden" name="sheet" value={JSON.stringify({ names, slots })} />
          <ol className="grid gap-2 md:grid-cols-2">
            {Array.from({ length: slots.length / 2 }, (_, m) => (
              <li
                key={m}
                className={cn(
                  "grid gap-1 rounded-lg border p-2",
                  (slots[2 * m] !== b.slots[2 * m] || slots[2 * m + 1] !== b.slots[2 * m + 1]) && "bg-accent/10",
                  doubleBye(m) && "border-destructive bg-destructive/5",
                )}
              >
                <span className="text-[11px] font-semibold text-muted-foreground">{t(lang, "matchNo", { n: m + 1 })}</span>
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-1.5">
                  {slot(2 * m)}
                  <span className="hidden text-xs text-muted-foreground sm:inline">v</span>
                  {slot(2 * m + 1)}
                </div>
                {doubleBye(m) ? <span className="text-xs font-semibold text-destructive">{t(lang, "tDoubleBye")}</span> : null}
              </li>
            ))}
          </ol>

          {tray.length || picked || dragOver === "tray" ? (
            <div
              {...dropProps("tray")}
              onClick={() => picked && "slot" in picked && move(picked, "tray")}
              className={cn("grid gap-2 rounded-lg border border-dashed p-3", dragOver === "tray" && "border-primary bg-primary/5", tray.length && "border-destructive/50")}
            >
              <span className="text-xs font-semibold text-muted-foreground">{t(lang, "tsTray")}</span>
              <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">{tray.map((ti) => <div key={ti} className="flex">{chip(ti, { tray: ti })}</div>)}</div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-end gap-2">
            <label className="grid flex-1 gap-1.5 sm:max-w-xs">
              <span className="text-sm font-semibold">{t(lang, "tsAdd")}</span>
              <Input
                value={newName}
                placeholder={t(lang, "tsAddPh")}
                disabled={!free}
                onChange={(ev) => setNewName(ev.target.value)}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter") {
                    ev.preventDefault();
                    addTeam();
                  }
                }}
              />
            </label>
            <Button type="button" size="sm" variant="outline" className="h-10" disabled={!free || !newName.trim()} onClick={addTeam}>
              <Icon name="plus" />
              {t(lang, "tsAdd")}
            </Button>
            <span className="pb-2.5 text-xs text-muted-foreground">{free ? t(lang, "tsFree", { n: free }) : t(lang, "tsNoSpot")}</span>
          </div>

          {changed ? (
            <section className="grid min-w-0 grid-cols-1 gap-2 rounded-lg border-2 border-dashed border-accent bg-accent/5 p-3" aria-label={t(lang, "tsPreview")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <Icon name="eye" />
                  {t(lang, "tsPreview")}
                </span>
                <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">{t(lang, "tsUnsaved")}</span>
              </div>
              {cleared > 0 ? (
                <p className="text-sm font-semibold text-destructive">{t(lang, "tsWillClear", { n: cleared })}</p>
              ) : null}
              {draft ? <BracketView b={draft} lang={lang} /> : <p className="text-sm text-muted-foreground">{t(lang, "tsFixFirst")}</p>}
            </section>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 border-t pt-4">
            <Button size="sm" disabled={pending || !changed || anyDoubleBye || names.some((n) => !n.trim())}>
              {t(lang, "save")}
            </Button>
            {changed ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSlots(b.slots);
                    setNames(b.teams.map((x) => x.ne));
                    setPicked(null);
                  }}
                >
                  {t(lang, "cancel")}
                </Button>
              </>
            ) : null}
            <Msg state={state} lang={lang} />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
