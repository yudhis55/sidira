"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/auth/utils";
import { hariMenuju, statusPerawatan, todayString } from "@/lib/business-logic";
import type {
  ActionResult,
  CatatKalibrasiInput,
  CatatMaintenanceInput,
  ItemRingkas,
  KalibrasiLogRow,
  KalibrasiRow,
  MaintenanceLogRow,
  MaintenanceRow,
  PerawatanMendatang,
  PerawatanSummary,
} from "@/lib/perawatan-types";
import type {
  IntervalUnit,
  ItemCategory,
  ItemCondition,
  KalibrasiJadwal,
  KalibrasiLog,
  MaintenanceJadwal,
  MaintenanceLog,
} from "@/types/database";

// ═══════════════════════════════════════════════════════════════════════
//  Perawatan (Maintenance & Kalibrasi) — server actions
//
//  Semua penulisan lewat RPC SECURITY DEFINER (role admin/editor dicek di
//  database juga); pembacaan memakai sesi user (RLS: semua user login).
// ═══════════════════════════════════════════════════════════════════════

const UNIT_VALID: IntervalUnit[] = ["hari", "minggu", "bulan", "tahun"];
const KONDISI_VALID: ItemCondition[] = ["baik", "rr", "rb", "ta"];

function formatTanggalValid(iso: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(Date.parse(`${iso}T00:00:00Z`));
}

function validasiInterval(n: number, unit: IntervalUnit): string | null {
  if (!Number.isInteger(n) || n < 1 || n > 1000) {
    return "Interval harus bilangan bulat antara 1 dan 1000";
  }
  if (!UNIT_VALID.includes(unit)) return "Satuan interval tidak dikenal";
  return null;
}

async function pastikanBolehUbah(): Promise<string | null> {
  const user = await getUser();
  if (!user) return "Sesi berakhir. Silakan login ulang.";
  if (user.role !== "admin" && user.role !== "editor") {
    return "Hanya admin atau editor yang dapat mengubah data perawatan.";
  }
  return null;
}

function pesanError(
  error: { message?: string } | null | undefined,
  fallback: string
): string {
  const msg = error?.message?.trim();
  return msg || fallback;
}

function revalidatePerawatan() {
  revalidatePath("/maintenance");
  revalidatePath("/kalibrasi");
  revalidatePath("/dashboard");
}

// ── Pembaca data ──────────────────────────────────────────────────────

async function muatItemRingkas(): Promise<ItemRingkas[]> {
  const supabase = await createClient();
  const [{ data: items, error: itemsError }, { data: rooms, error: roomsError }] =
    await Promise.all([
      supabase
        .from("items")
        .select("id, name, room_id, category, condition, merk, type")
        .order("name")
        .limit(2000),
      supabase.from("rooms").select("id, name"),
    ]);

  if (itemsError) throw itemsError;
  if (roomsError) throw roomsError;

  const roomName = new Map<string, string>(
    ((rooms ?? []) as Array<{ id: string; name: string }>).map((r) => [r.id, r.name])
  );

  return (
    (items ?? []) as Array<{
      id: number;
      name: string;
      room_id: string;
      category: ItemCategory;
      condition: ItemCondition;
      merk: string | null;
      type: string | null;
    }>
  ).map((it) => ({
    id: it.id,
    name: it.name,
    room_id: it.room_id,
    room_name: roomName.get(it.room_id) ?? it.room_id,
    category: it.category,
    condition: it.condition,
    merk: it.merk,
    type: it.type,
  }));
}

export async function getMaintenanceData(): Promise<{
  rows: MaintenanceRow[];
  logs: MaintenanceLogRow[];
  items: ItemRingkas[];
}> {
  const supabase = await createClient();
  const [items, jadwalRes, logRes] = await Promise.all([
    muatItemRingkas(),
    supabase.from("maintenance_jadwal").select("*"),
    supabase
      .from("maintenance_log")
      .select("*")
      .order("tanggal", { ascending: false })
      .order("id", { ascending: false })
      .limit(500),
  ]);

  if (jadwalRes.error) throw jadwalRes.error;
  if (logRes.error) throw logRes.error;

  const jadwal = (jadwalRes.data ?? []) as MaintenanceJadwal[];
  const logsRaw = (logRes.data ?? []) as MaintenanceLog[];
  const byId = new Map(items.map((i) => [i.id, i]));

  const lastByItem = new Map<number, MaintenanceLog>();
  const countByItem = new Map<number, number>();
  for (const log of logsRaw) {
    countByItem.set(log.item_id, (countByItem.get(log.item_id) ?? 0) + 1);
    if (!lastByItem.has(log.item_id)) lastByItem.set(log.item_id, log);
  }

  const rows: MaintenanceRow[] = jadwal
    .flatMap((j) => {
      const it = byId.get(j.item_id);
      if (!it) return [];
      const last = lastByItem.get(j.item_id) ?? null;
      return [
        {
          ...it,
          interval_n: j.interval_n,
          interval_unit: j.interval_unit,
          next_due: j.next_due,
          last_tanggal: last?.tanggal ?? null,
          last_petugas: last?.petugas ?? null,
          log_count: countByItem.get(j.item_id) ?? 0,
        },
      ];
    })
    .sort((a, b) => a.next_due.localeCompare(b.next_due));

  const logs: MaintenanceLogRow[] = logsRaw.map((log) => {
    const it = byId.get(log.item_id);
    return {
      id: log.id,
      item_id: log.item_id,
      nama: it?.name ?? `Barang #${log.item_id}`,
      room_name: it?.room_name ?? "—",
      tanggal: log.tanggal,
      jenis: log.jenis,
      uraian: log.uraian,
      petugas: log.petugas,
      kondisi_sebelum: log.kondisi_sebelum,
      kondisi_sesudah: log.kondisi_sesudah,
      created_at: log.created_at,
    };
  });

  return { rows, logs, items };
}

export async function getKalibrasiData(): Promise<{
  rows: KalibrasiRow[];
  logs: KalibrasiLogRow[];
  items: ItemRingkas[];
}> {
  const supabase = await createClient();
  const [items, jadwalRes, logRes] = await Promise.all([
    muatItemRingkas(),
    supabase.from("kalibrasi_jadwal").select("*"),
    supabase
      .from("kalibrasi_log")
      .select("*")
      .order("tanggal", { ascending: false })
      .order("id", { ascending: false })
      .limit(500),
  ]);

  if (jadwalRes.error) throw jadwalRes.error;
  if (logRes.error) throw logRes.error;

  const jadwal = (jadwalRes.data ?? []) as KalibrasiJadwal[];
  const logsRaw = (logRes.data ?? []) as KalibrasiLog[];
  const byId = new Map(items.map((i) => [i.id, i]));

  const countByItem = new Map<number, number>();
  for (const log of logsRaw) {
    countByItem.set(log.item_id, (countByItem.get(log.item_id) ?? 0) + 1);
  }

  const rows: KalibrasiRow[] = jadwal
    .flatMap((j) => {
      const it = byId.get(j.item_id);
      if (!it) return [];
      return [
        {
          ...it,
          interval_n: j.interval_n,
          interval_unit: j.interval_unit,
          terakhir_kalibrasi: j.terakhir_kalibrasi,
          next_due: j.next_due,
          log_count: countByItem.get(j.item_id) ?? 0,
        },
      ];
    })
    .sort((a, b) => a.next_due.localeCompare(b.next_due));

  const logs: KalibrasiLogRow[] = logsRaw.map((log) => {
    const it = byId.get(log.item_id);
    return {
      id: log.id,
      item_id: log.item_id,
      nama: it?.name ?? `Barang #${log.item_id}`,
      room_name: it?.room_name ?? "—",
      tanggal: log.tanggal,
      lembaga: log.lembaga,
      no_sertifikat: log.no_sertifikat,
      hasil: log.hasil,
      keterangan: log.keterangan,
      petugas: log.petugas,
      created_at: log.created_at,
    };
  });

  return { rows, logs, items };
}

/** Ringkasan untuk widget dashboard. */
export async function getPerawatanSummary(): Promise<PerawatanSummary> {
  const supabase = await createClient();
  const [items, mRes, kRes] = await Promise.all([
    muatItemRingkas(),
    supabase.from("maintenance_jadwal").select("item_id, next_due"),
    supabase.from("kalibrasi_jadwal").select("item_id, next_due"),
  ]);

  if (mRes.error) throw mRes.error;
  if (kRes.error) throw kRes.error;

  const today = todayString();
  const byId = new Map(items.map((i) => [i.id, i]));
  const mendatang: PerawatanMendatang[] = [];

  let maintenanceTerlambat = 0;
  let maintenanceSegera = 0;
  let kalibrasiTerlambat = 0;
  let kalibrasiSegera = 0;

  for (const j of (mRes.data ?? []) as Array<{ item_id: number; next_due: string }>) {
    const st = statusPerawatan(j.next_due, today, 7);
    if (st === "terlambat") maintenanceTerlambat++;
    else if (st === "segera") maintenanceSegera++;
    const it = byId.get(j.item_id);
    if (it) {
      mendatang.push({
        jenis: "maintenance",
        item_id: it.id,
        nama: it.name,
        room_name: it.room_name,
        next_due: j.next_due,
        sisa_hari: hariMenuju(j.next_due, today),
      });
    }
  }

  for (const j of (kRes.data ?? []) as Array<{ item_id: number; next_due: string }>) {
    const st = statusPerawatan(j.next_due, today, 30);
    if (st === "terlambat") kalibrasiTerlambat++;
    else if (st === "segera") kalibrasiSegera++;
    const it = byId.get(j.item_id);
    if (it) {
      mendatang.push({
        jenis: "kalibrasi",
        item_id: it.id,
        nama: it.name,
        room_name: it.room_name,
        next_due: j.next_due,
        sisa_hari: hariMenuju(j.next_due, today),
      });
    }
  }

  mendatang.sort((a, b) => a.sisa_hari - b.sisa_hari);

  return {
    maintenanceTerlambat,
    maintenanceSegera,
    kalibrasiTerlambat,
    kalibrasiSegera,
    mendatang: mendatang.slice(0, 5),
  };
}

// ── Mutasi: Maintenance ────────────────────────────────────────────────

export async function simpanJadwalMaintenance(
  itemId: number,
  intervalN: number,
  intervalUnit: IntervalUnit
): Promise<ActionResult> {
  const err = await pastikanBolehUbah();
  if (err) return { error: err };
  if (!Number.isInteger(itemId) || itemId <= 0) return { error: "Barang tidak valid" };
  const intervalErr = validasiInterval(intervalN, intervalUnit);
  if (intervalErr) return { error: intervalErr };

  const supabase = await createClient();
  const { error } = await supabase.rpc("simpan_jadwal_maintenance", {
    p_item_id: itemId,
    p_interval_n: intervalN,
    p_interval_unit: intervalUnit,
  });
  if (error) return { error: pesanError(error, "Gagal menyimpan jadwal maintenance") };

  revalidatePerawatan();
  return { success: true };
}

export async function hapusJadwalMaintenance(itemId: number): Promise<ActionResult> {
  const err = await pastikanBolehUbah();
  if (err) return { error: err };
  if (!Number.isInteger(itemId) || itemId <= 0) return { error: "Barang tidak valid" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("hapus_jadwal_maintenance", {
    p_item_id: itemId,
  });
  if (error) return { error: pesanError(error, "Gagal menghapus jadwal maintenance") };

  revalidatePerawatan();
  return { success: true };
}

export async function catatMaintenance(input: CatatMaintenanceInput): Promise<ActionResult> {
  const err = await pastikanBolehUbah();
  if (err) return { error: err };
  if (!Number.isInteger(input.itemId) || input.itemId <= 0) {
    return { error: "Barang wajib dipilih" };
  }
  if (!formatTanggalValid(input.tanggal)) return { error: "Tanggal tidak valid" };
  if (input.jenis !== "rutin" && input.jenis !== "perbaikan") {
    return { error: "Jenis maintenance tidak dikenal" };
  }
  if (input.kondisiSebelum && !KONDISI_VALID.includes(input.kondisiSebelum)) {
    return { error: "Kondisi sebelum tidak dikenal" };
  }
  if (input.kondisiSesudah && !KONDISI_VALID.includes(input.kondisiSesudah)) {
    return { error: "Kondisi sesudah tidak dikenal" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("catat_maintenance", {
    p_item_id: input.itemId,
    p_tanggal: input.tanggal,
    p_jenis: input.jenis,
    p_uraian: input.uraian ?? "",
    p_petugas: input.petugas ?? "",
    p_kondisi_sebelum: input.kondisiSebelum || null,
    p_kondisi_sesudah: input.kondisiSesudah || null,
  });
  if (error) return { error: pesanError(error, "Gagal mencatat maintenance") };

  revalidatePerawatan();
  return { success: true };
}

export async function hapusMaintenanceLog(id: number): Promise<ActionResult> {
  const err = await pastikanBolehUbah();
  if (err) return { error: err };
  if (!Number.isInteger(id) || id <= 0) return { error: "Catatan tidak valid" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("hapus_maintenance_log", { p_id: id });
  if (error) return { error: pesanError(error, "Gagal menghapus catatan maintenance") };

  revalidatePerawatan();
  return { success: true };
}

// ── Mutasi: Kalibrasi ──────────────────────────────────────────────────

export async function tandaiKalibrasi(
  itemId: number,
  intervalN: number,
  intervalUnit: IntervalUnit
): Promise<ActionResult> {
  const err = await pastikanBolehUbah();
  if (err) return { error: err };
  if (!Number.isInteger(itemId) || itemId <= 0) return { error: "Barang tidak valid" };
  const intervalErr = validasiInterval(intervalN, intervalUnit);
  if (intervalErr) return { error: intervalErr };

  const supabase = await createClient();
  const { error } = await supabase.rpc("tandai_kalibrasi", {
    p_item_id: itemId,
    p_interval_n: intervalN,
    p_interval_unit: intervalUnit,
  });
  if (error) return { error: pesanError(error, "Gagal menandai barang untuk kalibrasi") };

  revalidatePerawatan();
  return { success: true };
}

export async function ubahKalibrasiJadwal(
  itemId: number,
  intervalN: number,
  intervalUnit: IntervalUnit
): Promise<ActionResult> {
  const err = await pastikanBolehUbah();
  if (err) return { error: err };
  if (!Number.isInteger(itemId) || itemId <= 0) return { error: "Barang tidak valid" };
  const intervalErr = validasiInterval(intervalN, intervalUnit);
  if (intervalErr) return { error: intervalErr };

  const supabase = await createClient();
  const { error } = await supabase.rpc("ubah_kalibrasi_jadwal", {
    p_item_id: itemId,
    p_interval_n: intervalN,
    p_interval_unit: intervalUnit,
  });
  if (error) return { error: pesanError(error, "Gagal mengubah jadwal kalibrasi") };

  revalidatePerawatan();
  return { success: true };
}

export async function hapusKalibrasi(itemId: number): Promise<ActionResult> {
  const err = await pastikanBolehUbah();
  if (err) return { error: err };
  if (!Number.isInteger(itemId) || itemId <= 0) return { error: "Barang tidak valid" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("hapus_kalibrasi", { p_item_id: itemId });
  if (error) return { error: pesanError(error, "Gagal menghapus tanda kalibrasi") };

  revalidatePerawatan();
  return { success: true };
}

export async function catatKalibrasi(input: CatatKalibrasiInput): Promise<ActionResult> {
  const err = await pastikanBolehUbah();
  if (err) return { error: err };
  if (!Number.isInteger(input.itemId) || input.itemId <= 0) {
    return { error: "Barang wajib dipilih" };
  }
  if (!formatTanggalValid(input.tanggal)) return { error: "Tanggal tidak valid" };
  if (input.hasil !== "lulus" && input.hasil !== "tidak_lulus") {
    return { error: "Hasil kalibrasi tidak dikenal" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("catat_kalibrasi", {
    p_item_id: input.itemId,
    p_tanggal: input.tanggal,
    p_lembaga: input.lembaga ?? "",
    p_no_sertifikat: input.noSertifikat ?? "",
    p_hasil: input.hasil,
    p_keterangan: input.keterangan ?? "",
    p_petugas: input.petugas ?? "",
  });
  if (error) return { error: pesanError(error, "Gagal mencatat kalibrasi") };

  revalidatePerawatan();
  return { success: true };
}

export async function hapusKalibrasiLog(id: number): Promise<ActionResult> {
  const err = await pastikanBolehUbah();
  if (err) return { error: err };
  if (!Number.isInteger(id) || id <= 0) return { error: "Catatan tidak valid" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("hapus_kalibrasi_log", { p_id: id });
  if (error) return { error: pesanError(error, "Gagal menghapus catatan kalibrasi") };

  revalidatePerawatan();
  return { success: true };
}
