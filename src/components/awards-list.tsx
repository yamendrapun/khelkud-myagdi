import { isPlace, type AwardRow } from "@/lib/awards";
import { L, t } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

const MEDAL: Record<string, string> = {
  first: "bg-accent text-accent-foreground",
  second: "bg-[#c9ccd3] text-secondary",
  third: "bg-[#d9a06b] text-secondary",
  semis: "bg-[#d9a06b] text-secondary",
};

/** Prize places as cards, then individual awards (best player, man of the match…) as a list. */
export function AwardsList({ rows, lang }: { rows: AwardRow[]; lang: Lang }) {
  const places = rows.filter((r) => isPlace(r.key));
  const others = rows.filter((r) => !isPlace(r.key));
  return (
    <div className="grid gap-3">
      {places.length ? (
        <div className={cn("grid gap-3", places.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3")}>
          {places.map((r) => (
            <div key={r.key} className={cn("flex gap-3 rounded-lg border bg-card p-4", r.key === "first" && "border-accent bg-accent/10")}>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", MEDAL[r.key])}>
                <Icon name="trophy" className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted-foreground">{t(lang, `aw_${r.key}`)}</p>
                {r.who ? <p className="font-extrabold break-words">{L(r.who, lang)}</p> : null}
                {r.prize ? <p className={cn("text-sm break-words", r.who ? "text-muted-foreground" : "font-bold")}>{L(r.prize, lang)}</p> : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {others.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((r) => (
            <li key={r.key} className="flex gap-3 rounded-lg border bg-card p-4">
              <Icon name="award" className="mt-0.5 size-5 text-primary" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted-foreground">{t(lang, `aw_${r.key}`)}</p>
                {r.who ? <p className="font-bold break-words">{L(r.who, lang)}</p> : null}
                {r.prize ? <p className={cn("break-words", r.who ? "text-sm text-muted-foreground" : "font-bold")}>{L(r.prize, lang)}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
