"use client";

import { type FotoSetup, GaleriFotoSetup } from "@/components/foto-setup";

import { hapusFotoSetup, mintaUnggahFotoSetup, simpanFotoSetup } from "./aksi-dekor";
import { JUDUL, KARTU } from "./gaya";

/** Foto hasil setup di tab Dekor (docs/29 M4, D-281) — kapten biasanya mengunggah dari link checklist. */
export function FotoSetupEvent({ idEvent, bolehUbah, area, foto }: { idEvent: string; bolehUbah: boolean; area: string[]; foto: FotoSetup[] }) {
  return (
    <section className={KARTU}>
      <h2 className={JUDUL}>Foto hasil setup</h2>
      <p className="pt-1 pb-5 text-sm text-muted-foreground">
        Buffet, stall, dan area VIP setelah selesai ditata. Kapten memotretnya dari link checklist. Foto ini jadi contoh saat memakai dekor event ini untuk event lain.
      </p>
      <GaleriFotoSetup
        area={area}
        foto={foto}
        bolehUbah={bolehUbah}
        minta={(n) => mintaUnggahFotoSetup(idEvent, n)}
        simpan={(kunci, a) => simpanFotoSetup(idEvent, { kunci, area: a })}
        hapus={(id) => hapusFotoSetup(idEvent, id)}
      />
    </section>
  );
}
