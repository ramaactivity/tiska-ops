"use client";

import { FileText, MoreHorizontal, PencilLine, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { DialogHapus } from "@/components/dialog-hapus";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { hapusPembayaran } from "./actions";

export function AksiBaris({ id, nomor, nominal, invoice }: { id: string; nomor: string; nominal: string; invoice: string[] }) {
  const router = useRouter();
  const [bukaHapus, setBukaHapus] = useState(false);

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-8 pointer-coarse:size-11"
            aria-label={`Tindakan untuk ${nomor}`}
          />
        }
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={() => router.push(`/pembayaran/${id}`)}>
          <FileText className="size-4" />
          Lihat detail
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push(`/pembayaran/${id}/ubah`)}>
          <PencilLine className="size-4" />
          Ubah pembayaran
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => setBukaHapus(true)}>
          <Trash2 className="size-4" />
          Hapus pembayaran
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>

    <DialogHapus
      terbuka={bukaHapus}
      onTerbukaChange={setBukaHapus}
      judul={`Hapus ${nomor}?`}
      labelTombol="Hapus pembayaran"
      onHapus={async () => {
        await hapusPembayaran(id);
        toast.success(`${nomor} dihapus. Status invoice terkait sudah diperbarui.`);
      }}
    >
      Uang masuk <strong className="uang text-foreground">{nominal}</strong> dihapus dari catatan
      {invoice.length ? (
        <>
          , dan <strong className="text-foreground">{invoice.join(", ")}</strong> kembali dihitung belum lunas
          sebesar nominal itu
        </>
      ) : null}
      . Kalau hanya salah isi, pilih <strong className="text-foreground">Ubah pembayaran</strong>.
    </DialogHapus>
    </>
  );
}
