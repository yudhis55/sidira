import { redirect } from "next/navigation";

/**
 * Full-page /laporan is deprecated.
 * Soft-open the dashboard modal via PageActionsHost (?modal=laporan).
 * Catatan: dashboard berada di /dashboard sejak pemisahan etalase publik,
 * jadi redirect harus menunjuk /dashboard — bukan "/" (etalase).
 */
export default function LaporanPage() {
  redirect("/dashboard?modal=laporan");
}
