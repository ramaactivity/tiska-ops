import type { ReactNode } from "react";

/** Format WhatsApp: *tebal*, _miring_, ~coret~ (tidak melintasi baris, seperti di WA). */
function baris(teks: string): ReactNode[] {
  return teks.split(/(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~)/g).map((x, k) => {
    if (x.length > 2 && x[0] === x.at(-1)) {
      const isi = x.slice(1, -1);
      if (x[0] === "*") return <strong key={k}>{isi}</strong>;
      if (x[0] === "_") return <em key={k}>{isi}</em>;
      if (x[0] === "~") return <s key={k}>{isi}</s>;
    }
    return x;
  });
}

/** Teks WA seperti tampil di chat — untuk pratinjau pesan grup (Pesan Grup, Jadwal Masak). */
export function TeksWa({ teks }: { teks: string }) {
  return (
    <div className="text-[0.9375rem] leading-relaxed break-words whitespace-pre-wrap">
      {teks.split("\n").map((b, n) => (
        <p key={n} className="min-h-[1lh]">
          {baris(b)}
        </p>
      ))}
    </div>
  );
}
