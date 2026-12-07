"use client";

import { useTransition, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Konfirmasi sebelum menghapus permanen (audit Transaksi F: hapus payment &
 * invoice dulu satu klik). Menyebut apa yang hilang dan akibatnya, tombol
 * Hapus merah di kanan, Batal di kiri. Galat dari `onHapus` tampil sebagai
 * toast dan dialog tetap terbuka.
 */
export function DialogHapus({
  terbuka,
  onTerbukaChange,
  judul,
  children,
  labelTombol = "Hapus permanen",
  onHapus,
}: {
  terbuka: boolean;
  onTerbukaChange: (buka: boolean) => void;
  judul: string;
  children: ReactNode;
  labelTombol?: string;
  onHapus: () => Promise<void>;
}) {
  const [menunggu, mulai] = useTransition();

  return (
    <Dialog open={terbuka} onOpenChange={(b) => !menunggu && onTerbukaChange(b)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{judul}</DialogTitle>
          <DialogDescription>Dihapus permanen dan tidak bisa dikembalikan.</DialogDescription>
        </DialogHeader>
        <div className="rounded-xl border bg-muted/40 px-3.5 py-3 text-sm text-muted-foreground">{children}</div>
        <DialogFooter>
          <Button type="button" variant="ghost" disabled={menunggu} onClick={() => onTerbukaChange(false)}>
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={menunggu}
            onClick={() =>
              mulai(async () => {
                try {
                  await onHapus();
                  onTerbukaChange(false);
                } catch (galat) {
                  toast.error(galat instanceof Error ? galat.message : "Gagal menghapus.");
                }
              })
            }
          >
            {menunggu ? "Menghapus…" : labelTombol}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
