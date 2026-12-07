"use client";

import { BellRing } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

import { type DataPanel, PanelTagih } from "../../laporan/piutang/panel-tagih";

/**
 * "Kirim pengingat" dari detail invoice (audit I2): DP/pelunasan sebelum acara tidak muncul di Kartu Piutang, jadi
 * panel tagihnya dibuka di sini — draf WA yang sama, tercatat di riwayat penagihan customer.
 */
export function TombolPengingat({ d }: { d: DataPanel }) {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="outline" size="sm" />}>
        <BellRing className="size-4" />
        Kirim pengingat
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto p-5 sm:max-w-md">
        <SheetHeader className="p-0">
          <SheetTitle>Kirim pengingat bayar</SheetTitle>
          <SheetDescription>Draf WhatsApp bisa diubah dulu. Dikirim sendiri lewat WhatsApp, lalu tercatat.</SheetDescription>
        </SheetHeader>
        <PanelTagih d={d} />
      </SheetContent>
    </Sheet>
  );
}
