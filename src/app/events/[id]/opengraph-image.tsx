import { ImageResponse } from "next/og";
import { adStr, toMs } from "@/lib/dates";
import { getData } from "@/lib/db";
import { CAT_INFO } from "@/lib/i18n";

// Share preview for Facebook, Viber, WhatsApp and Messenger.
// Uses the English text, because the built-in image font has no Devanagari.
// To show Nepali here, load a Mukta .ttf file and pass it in `fonts`.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Khelkud Myagdi event";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getData();
  const e = d.events.find((x) => x.id === Number(id));
  const c = e ? CAT_INFO[e.cat] : CAT_INFO.mela;
  const date = e ? (e.start === e.end ? adStr(toMs(e.start)) : `${adStr(toMs(e.start))} – ${adStr(toMs(e.end))}`) : "";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, color: "white", background: `linear-gradient(135deg, ${c.color}, #13204a)` }}>
        <div style={{ display: "flex", fontSize: 30, fontWeight: 700, opacity: 0.9 }}>{`KHELKUD MYAGDI · ${c.en.toUpperCase()}`}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.05 }}>{e?.title.en ?? "Event"}</div>
          <div style={{ fontSize: 36, opacity: 0.9 }}>{e ? `${date} · ${d.places[e.place]?.en ?? e.place}` : ""}</div>
        </div>
        <div style={{ display: "flex", height: 10, width: 220, background: "#F2B33D", borderRadius: 5 }} />
      </div>
    ),
    size,
  );
}
