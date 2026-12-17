import type {
  IntervalUnit,
  ItemCategory,
  ItemCondition,
  KalibrasiHasil,
  MaintenanceJenis,
} from "@/types/database";

/** Bentuk hasil aksi mutasi (selaras pola server action SIDIRA). */
export type ActionResult = { error: string } | { success: true };

export interface ItemRingkas {
  id: number;
  name: string;
  room_id: string;
  room_name: string;
  category: ItemCategory;
  condition: ItemCondition;
  merk: string | null;
  type: string | null;
}

/** Baris jadwal maintenance + ringkasan barang & log terakhir. */
export interface MaintenanceRow extends ItemRingkas {
  interval_n: number;
  interval_unit: IntervalUnit;
  next_due: string;
  last_tanggal: string | null;
  last_petugas: string | null;
  log_count: number;
}

export interface MaintenanceLogRow {
  id: number;
  item_id: number;
  nama: string;
  room_name: string;
  tanggal: string;
  jenis: MaintenanceJenis;
  uraian: string | null;
  petugas: string | null;
  kondisi_sebelum: ItemCondition | null;
  kondisi_sesudah: ItemCondition | null;
  created_at: string;
}

/** Baris barang yang ditandai untuk kalibrasi. */
export interface KalibrasiRow extends ItemRingkas {
  interval_n: number;
  interval_unit: IntervalUnit;
  terakhir_kalibrasi: string | null;
  next_due: string;
  log_count: number;
}

export interface KalibrasiLogRow {
  id: number;
  item_id: number;
  nama: string;
  room_name: string;
  tanggal: string;
  lembaga: string | null;
  no_sertifikat: string | null;
  hasil: KalibrasiHasil;
  keterangan: string | null;
  petugas: string | null;
  created_at: string;
}

export interface CatatMaintenanceInput {
  itemId: number;
  tanggal: string; // YYYY-MM-DD
  jenis: MaintenanceJenis;
  uraian: string;
  petugas: string;
  kondisiSebelum: ItemCondition | "";
  kondisiSesudah: ItemCondition | "";
}

export interface CatatKalibrasiInput {
  itemId: number;
  tanggal: string; // YYYY-MM-DD
  lembaga: string;
  noSertifikat: string;
  hasil: KalibrasiHasil;
  keterangan: string;
  petugas: string;
}

export interface PerawatanMendatang {
  jenis: "maintenance" | "kalibrasi";
  item_id: number;
  nama: string;
  room_name: string;
  next_due: string;
  sisa_hari: number;
}

export interface PerawatanSummary {
  maintenanceTerlambat: number;
  maintenanceSegera: number;
  kalibrasiTerlambat: number;
  kalibrasiSegera: number;
  mendatang: PerawatanMendatang[];
}
