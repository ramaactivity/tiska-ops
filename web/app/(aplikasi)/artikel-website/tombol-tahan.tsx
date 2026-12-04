"use client";

import { Pause, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { aksiTahanArtikel } from "./aksi";

export function TombolTahan({ slug, judul, ditahan }: { slug: string; judul: string; ditahan: boolean }) {
  const router = useRouter();
  const [sibuk, mulai] = useTransition();

  function ubah(tahan: boolean) {
    mulai(async () => {
      const h = await aksiTahanArtikel(slug, tahan);
      if (!h.ok) return void toast.error(h.pesan);
      router.refresh();
      toast.success(tahan ? `"${judul}" ditahan — tidak tampil di website.` : `"${judul}" dilanjutkan sesuai jadwal.`, {
        action: { label: "Batalkan", onClick: () => ubah(!tahan) },
      });
    });
  }

  return (
    <Button type="button" variant="outline" size="sm" className="rounded-full" disabled={sibuk} onClick={() => ubah(!ditahan)}>
      {ditahan ? <Play className="size-4" /> : <Pause className="size-4" />}
      {ditahan ? "Lanjutkan" : "Tahan"}
    </Button>
  );
}
