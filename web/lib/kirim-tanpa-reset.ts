import { type FormEvent, startTransition } from "react";

/**
 * React 19 mengosongkan isian form setiap kali `action={...}` selesai — juga saat server menolak isiannya,
 * sehingga ketikan orang hilang. Dipakai sebagai `onSubmit`: kirim lewat transition tanpa reset.
 * Form yang memang ingin dikosongkan sesudah berhasil memanggil `form.reset()` sendiri.
 */
export function kirimTanpaReset(kirim: (data: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => kirim(data));
  };
}
