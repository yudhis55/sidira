import { redirect } from "next/navigation";

/**
 * Full-page /riwayat is deprecated.
 * Soft-open the dashboard modal via PageActionsHost (?modal=riwayat).
 * Catatan: dashboard berada di /dashboard sejak pemisahan etalase publik.
 */
export default function RiwayatPage() {
  redirect("/dashboard?modal=riwayat");
}
