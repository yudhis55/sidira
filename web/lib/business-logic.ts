/**
 * Business logic utilities untuk SIDIRA
 * Fungsi-fungsi murni yang bisa di-test tanpa dependency ke database
 */

import type { IntervalUnit } from "../types/database";

/**
 * Generate nomor SBBK otomatis berdasarkan tanggal
 * Format: SBBK/YYYY/MM/NNNN
 */
export function generateSbbkNumber(date: Date, sequenceNumber: number): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const sequence = String(sequenceNumber).padStart(4, "0");
  return `SBBK/${year}/${month}/${sequence}`;
}

/**
 * Validasi format nomor SBBK
 */
export function isValidSbbkNumber(sbbkNumber: string): boolean {
  const pattern = /^SBBK\/\d{4}\/\d{2}\/\d{4}$/;
  return pattern.test(sbbkNumber);
}

/**
 * Hitung total nilai barang berdasarkan jumlah dan harga
 */
export function calculateTotalValue(quantity: number, unitPrice: number): number {
  if (quantity < 0 || unitPrice < 0) {
    throw new Error("Quantity dan unit price harus positif");
  }
  return quantity * unitPrice;
}

/**
 * Kategorisasi kondisi barang berdasarkan status
 * baik -> good, rr/rb -> damaged, ta -> missing
 */
export function getConditionCategory(condition: string): "good" | "damaged" | "missing" {
  switch (condition) {
    case "baik":
      return "good";
    case "rr":
    case "rb":
      return "damaged";
    case "ta":
      return "missing";
    default:
      return "missing";
  }
}

/**
 * Format tanggal ke format Indonesia
 */
export function formatDateIndonesian(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("id-ID", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Hitung persentase kondisi barang
 */
export function calculateConditionPercentage(
  totalItems: number,
  conditionCounts: { baik: number; rr: number; rb: number; ta: number }
): { baik: number; rr: number; rb: number; ta: number } {
  if (totalItems === 0) {
    return { baik: 0, rr: 0, rb: 0, ta: 0 };
  }

  return {
    baik: Math.round((conditionCounts.baik / totalItems) * 100),
    rr: Math.round((conditionCounts.rr / totalItems) * 100),
    rb: Math.round((conditionCounts.rb / totalItems) * 100),
    ta: Math.round((conditionCounts.ta / totalItems) * 100),
  };
}

/**
 * Validasi email format
 */
export function isValidEmail(email: string): boolean {
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return pattern.test(email);
}

/**
 * Generate slug dari nama ruangan untuk ID
 */
export function generateRoomId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Cek apakah user memiliki role yang cukup
 */
export function hasPermission(
  userRole: string,
  requiredRoles: string[]
): boolean {
  return requiredRoles.includes(userRole);
}

/**
 * Format harga ke format Rupiah
 */
export function formatRupiah(amount: number): string {
  // Gunakan narrow no-break space untuk konsistensi
  const formatted = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
  // Normalize unicode spaces
  return formatted.replace(/ /g, " ");
}

/**
 * Hitung umur barang dalam tahun
 */
export function calculateItemAge(purchaseDate: Date | string, currentDate?: Date): number {
  const purchase = typeof purchaseDate === "string" ? new Date(purchaseDate) : purchaseDate;
  const current = currentDate || new Date();

  // Gunakan perhitungan berdasarkan tahun untuk akurasi
  let age = current.getFullYear() - purchase.getFullYear();

  // Adjust jika belum anniversary
  const monthDiff = current.getMonth() - purchase.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && current.getDate() < purchase.getDate())) {
    age--;
  }

  return Math.max(0, age);
}

/**
 * Hitung total items dari SBBK items array
 */
export function calculateSbbkTotalItems(
  items: Array<{ quantity: number }>
): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

/**
 * Validasi data room sebelum save
 */
export function validateRoom(data: {
  name?: string;
  icon?: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!data.name || data.name.trim().length === 0) {
    errors.push("Nama ruangan harus diisi");
  }
  if (data.name && data.name.length > 100) {
    errors.push("Nama ruangan maksimal 100 karakter");
  }
  if (data.icon && data.icon.length > 5) {
    errors.push("Icon tidak valid");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validasi data item sebelum save
 */
export function validateItem(data: {
  name?: string;
  category?: string;
  quantity?: number;
  unit?: string;
  condition?: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const validCategories = ["alkes", "meubelair", "elektronik", "lainnya"];
  const validConditions = ["baik", "rr", "rb", "ta"];

  if (!data.name || data.name.trim().length === 0) {
    errors.push("Nama barang harus diisi");
  }
  if (!data.category || !validCategories.includes(data.category)) {
    errors.push("Kategori harus dipilih");
  }
  if (!data.quantity || data.quantity < 1) {
    errors.push("Jumlah minimal 1");
  }
  if (!data.unit || data.unit.trim().length === 0) {
    errors.push("Satuan harus diisi");
  }
  if (!data.condition || !validConditions.includes(data.condition)) {
    errors.push("Kondisi harus dipilih");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Generate tanggal hari ini dalam format YYYY-MM-DD
 */
export function todayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Hitung jumlah hari dalam bulan tertentu
 */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

// ═══════════════════════════════════════════════════════════════════════
//  Perawatan: jadwal maintenance & kalibrasi (fungsi murni)
// ═══════════════════════════════════════════════════════════════════════

export type PerawatanStatus = "terlambat" | "segera" | "aman";

const SATUAN_HARI: Record<IntervalUnit, number> = {
  hari: 1,
  minggu: 7,
  bulan: 0,
  tahun: 0,
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseIntTanggal(iso: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(`Tanggal tidak valid: ${iso}`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    throw new Error(`Tanggal tidak valid: ${iso}`);
  }
  return { y, m, d };
}

/**
 * Tanggal `tanggal` (YYYY-MM-DD) ditambah `n` satuan interval.
 * Bulan/tahun memakai tanggal yang sama dan jatuh ke akhir bulan bila
 * tanggal tersebut tidak ada (31 Jan + 1 bulan → 28/29 Feb).
 */
export function hitungJatuhTempo(
  tanggal: string,
  n: number,
  unit: IntervalUnit
): string {
  if (!Number.isInteger(n) || n < 1) {
    throw new Error("Interval harus bilangan bulat minimal 1");
  }
  const { y, m, d } = parseIntTanggal(tanggal);

  if (unit === "hari" || unit === "minggu") {
    const base = new Date(Date.UTC(y, m - 1, d));
    const hasil = new Date(
      base.getTime() + n * SATUAN_HARI[unit] * 86400000
    );
    return `${hasil.getUTCFullYear()}-${pad2(hasil.getUTCMonth() + 1)}-${pad2(
      hasil.getUTCDate()
    )}`;
  }

  if (unit === "bulan") {
    const totalBulan = m - 1 + n;
    const tahun = y + Math.floor(totalBulan / 12);
    const bulan0 = ((totalBulan % 12) + 12) % 12;
    const hari = Math.min(d, daysInMonth(tahun, bulan0));
    return `${tahun}-${pad2(bulan0 + 1)}-${pad2(hari)}`;
  }

  if (unit === "tahun") {
    const tahun = y + n;
    const hari = Math.min(d, daysInMonth(tahun, m - 1));
    return `${tahun}-${pad2(m)}-${pad2(hari)}`;
  }

  throw new Error(`Satuan interval tidak dikenal: ${unit}`);
}

/** Label interval ringkas, mis. "3 bulan". */
export function formatInterval(n: number, unit: IntervalUnit): string {
  return `${n} ${unit}`;
}

/** Selisih hari dari `acuan` ke `tanggal` (negatif = sudah lewat). */
export function hariMenuju(tanggal: string, acuan: string): number {
  const a = parseIntTanggal(tanggal);
  const b = parseIntTanggal(acuan);
  const ms =
    Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d);
  return Math.round(ms / 86400000);
}

/**
 * Status jadwal relatif terhadap hari ini.
 * `ambangHari` = berapa hari sebelum jatuh tempo mulai dianggap "segera"
 * (maintenance 7 hari; kalibrasi 30 hari / H-30).
 */
export function statusPerawatan(
  nextDue: string,
  today: string,
  ambangHari = 7
): PerawatanStatus {
  const sisa = hariMenuju(nextDue, today);
  if (sisa < 0) return "terlambat";
  if (sisa <= ambangHari) return "segera";
  return "aman";
}
