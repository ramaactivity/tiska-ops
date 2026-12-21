"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Salin teks ke clipboard untuk dikirim ke grup WA (brief tim D-050, daftar ulang tahun D-109). */
export function SalinTeks({ teks, label = "Salin", pesan = "Tersalin — tempel di grup WA tim.", className }: { teks: string; label?: string; pesan?: string; className?: string }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn("rounded-full", className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(teks);
          toast.success(pesan);
        } catch {
          toast.error("Browser menolak menyalin. Blok teksnya lalu salin manual.");
        }
      }}
    >
      <Copy className="size-4" />
      {label}
    </Button>
  );
}
