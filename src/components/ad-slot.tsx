"use client";

import { useEffect, useRef, useState } from "react";
import type { Ad, Lang } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

type Props = { ads: Ad[]; lang: Lang; label: string; emptyTitle: string; emptySub: string; className?: string; compact?: boolean };

function track(kind: "adView" | "adClick", id: number) {
  const body = JSON.stringify({ kind, id });
  if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
  else fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
}

/** Shows one ad at a time and rotates every 6 seconds. Each ad counts one view per page, only when it is on screen. */
export function AdSlot({ ads, lang, label, emptyTitle, emptySub, className, compact }: Props) {
  const [i, setI] = useState(0);
  const [visible, setVisible] = useState(false);
  const seen = useRef(new Set<number>());
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(([en]) => setVisible(en.isIntersecting), { threshold: 0.5 });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (ads.length < 2) return;
    const id = setInterval(() => setI((x) => (x + 1) % ads.length), 6000);
    return () => clearInterval(id);
  }, [ads.length]);

  const ad = ads.length ? ads[i % ads.length] : null;

  useEffect(() => {
    if (ad && visible && !seen.current.has(ad.id)) {
      seen.current.add(ad.id);
      track("adView", ad.id);
    }
  }, [ad, visible]);

  if (!ad) {
    return (
      <div ref={box} className={cn("rounded-lg border border-dashed bg-card p-4 text-center", className)}>
        <p className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">{label}</p>
        <p className="mt-1 font-bold">{emptyTitle}</p>
        <p className="text-sm text-muted-foreground">{emptySub}</p>
      </div>
    );
  }

  const href = ad.link || (ad.phone ? `tel:${ad.phone}` : undefined);
  return (
    <div ref={box} className={cn("relative", className)}>
      <a
        href={href}
        target={ad.link ? "_blank" : undefined}
        rel="noopener sponsored"
        onClick={() => track("adClick", ad.id)}
        className={cn("flex items-center gap-4 overflow-hidden rounded-lg p-4 text-white transition hover:brightness-110", compact ? "flex-col items-start" : "md:p-5")}
        style={{ background: `linear-gradient(120deg, ${ad.color}, ${ad.color}d9)` }}
      >
        <span className="absolute top-2 right-3 text-[10px] font-bold tracking-widest text-white/70 uppercase">{label}</span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-extrabold leading-tight">{ad.biz[lang] || ad.biz.ne}</p>
          <p className="mt-0.5 text-sm text-white/90">{ad.tag[lang] || ad.tag.ne}</p>
        </div>
        {ad.phone ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-white/15 px-3 py-2 text-sm font-bold">
            <Icon name="phone" />
            {ad.phone}
          </span>
        ) : null}
      </a>
      {ads.length > 1 ? (
        <div className="mt-2 flex justify-center gap-1.5">
          {ads.map((a, k) => (
            <button
              key={a.id}
              type="button"
              aria-label={`${k + 1}`}
              onClick={() => setI(k)}
              className={cn("h-1.5 rounded-full transition-all", k === i % ads.length ? "w-5 bg-secondary" : "w-1.5 bg-input")}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
