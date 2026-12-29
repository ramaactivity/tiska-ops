/** Versi aplikasi yang sedang tayang (D-287). Statis: dilayani CDN, tidak memakai jatah fungsi. */
export const dynamic = "force-static";

export function GET() {
  return Response.json({ versi: process.env.VERSI_APLIKASI ?? "lokal" });
}
