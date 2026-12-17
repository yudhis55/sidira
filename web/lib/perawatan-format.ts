import { hariMenuju } from "@/lib/business-logic";
import type { ItemCondition } from "@/types/database";

export const KONDISI_LABEL: Record<ItemCondition, string> = {
  baik: "Baik",
  rr: "Rusak ringan",
  rb: "Rusak berat",
  ta: "Tidak aktif",
};

export const KONDISI_PILL: Record<ItemCondition, string> = {
  baik: "bg-success-soft text-success",
  rr: "bg-warning-soft text-warning",
  rb: "bg-danger-soft text-danger",
  ta: "bg-surface-muted text-text-2",
};

export const KATEGORI_LABEL: Record<string, string> = {
  alkes: "Alkes",
  meubelair: "Meubelair",
  elektronik: "Elektronik",
  lainnya: "Lainnya",
};

const BULAN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

/** Format tanggal ISO (YYYY-MM-DD atau timestamp) → "18 Des 2026". */
export function formatTanggal(iso: string | null | undefined): string {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return "—";
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return "—";
  return `${d} ${BULAN[mo - 1]} ${y}`;
}

export interface StatusJadwal {
  label: string;
  /** Tone semantik pill. */
  tone: "danger" | "warning" | "success";
  className: string;
  sisa: number;
}

/** Label & tone status jatuh tempo; `ambangHari` = mulai "segera". */
export function statusJadwal(
  nextDue: string,
  today: string,
  ambangHari: number
): StatusJadwal {
  const sisa = hariMenuju(nextDue, today);
  if (sisa < 0) {
    return {
      label: `Terlambat ${Math.abs(sisa)} hari`,
      tone: "danger",
      className: "bg-danger-soft text-danger",
      sisa,
    };
  }
  if (sisa === 0) {
    return {
      label: "Hari ini",
      tone: "warning",
      className: "bg-warning-soft text-warning",
      sisa,
    };
  }
  if (sisa <= ambangHari) {
    return {
      label: `${sisa} hari lagi`,
      tone: "warning",
      className: "bg-warning-soft text-warning",
      sisa,
    };
  }
  return {
    label: "Aman",
    tone: "success",
    className: "bg-success-soft text-success",
    sisa,
  };
}
