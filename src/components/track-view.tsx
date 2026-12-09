"use client";

import { useEffect } from "react";

/** Counts one view per event per browser visit. */
export function TrackView({ eventId }: { eventId: number }) {
  useEffect(() => {
    const key = `viewed-${eventId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    const body = JSON.stringify({ kind: "event", id: eventId });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
  }, [eventId]);
  return null;
}
