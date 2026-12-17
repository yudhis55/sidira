"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type {
  Usulan,
  UsulanItem,
  UsulanPayload,
} from "@/lib/usulan-types";


// ══════════════════════════════════════════════════════════════════════
//  Types & labels live in @/lib/usulan-types (not a "use server" file)
//  because "use server" modules can only export async functions.
//  Import types/labels from "@/lib/usulan-types" directly.
// ══════════════════════════════════════════════════════════════════════

export async function getUsulanList(): Promise<Usulan[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("usulan")
    .select(`
      *,
      rooms (
        name,
        icon
      )
    `)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data as Usulan[];
}

/**
 * Fetch all usulan for a room joined with the room's name & icon.
 * Used by the inventaris room detail page's per-room usulan section.
 */
export async function getUsulanByRoomWithRoomInfo(
  roomId: string
): Promise<Usulan[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("usulan")
    .select(`
      *,
      rooms (
        name,
        icon
      )
    `)
    .eq("room_id", roomId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data as Usulan[];
}

// ══════════════════════════════════════════════════════════════════════
//  Penyimpanan item usulan dari seksi ruangan (tanpa redirect).
//  Dipakai `room-usulan-section.tsx` — baris diratakan dari payload JSONB,
//  sehingga identitas baris = `${usulanId}-${itemIndex}`.
// ══════════════════════════════════════════════════════════════════════

function toUsulanItem(input: Partial<UsulanItem>): UsulanItem {
  const qty = Number(input.qty) || 1;
  const harga = Number(input.harga) || 0;
  return {
    nama: (input.nama ?? "").trim(),
    kategori: input.kategori ?? "lainnya",
    prioritas: input.prioritas ?? "rencana",
    qty,
    satuan: input.satuan ?? "Unit",
    harga,
    total: Number(input.total) || harga * qty,
    status: input.status ?? "diajukan",
    alasan: input.alasan ?? "",
    keterangan: input.keterangan ?? "",
  };
}

type UsulanRowData = { room_id: string | null; payload?: UsulanPayload };

/** Tambah satu item usulan baru untuk ruangan (dibuat sebagai usulan baru). */
export async function addUsulanItem(
  roomId: string,
  item: Partial<UsulanItem>
) {
  const supabase = await createClient();
  const payload: UsulanPayload = { items: [toUsulanItem(item)] };

  const { data, error } = await supabase
    .from("usulan")
    .insert({ room_id: roomId, payload })
    .select("id")
    .single();

  if (error) {
    console.error("Error menambah item usulan:", error);
    return { error: error.message };
  }

  revalidatePath(`/inventaris/${roomId}`);
  return { success: true as const, id: (data as { id: number }).id };
}

/** Ubah sebagian kolom satu item usulan. */
export async function updateUsulanItem(
  usulanId: number,
  itemIndex: number,
  patch: Partial<UsulanItem>
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("usulan")
    .select("room_id, payload")
    .eq("id", usulanId)
    .single();

  if (error) return { error: error.message };

  const row = data as UsulanRowData;
  const items = [...(row.payload?.items ?? [])];
  if (!items[itemIndex]) return { error: "Item usulan tidak ditemukan" };

  items[itemIndex] = toUsulanItem({ ...items[itemIndex], ...patch });

  const { error: updateError } = await supabase
    .from("usulan")
    .update({ payload: { items }, updated_at: new Date().toISOString() })
    .eq("id", usulanId);

  if (updateError) {
    console.error("Error mengubah item usulan:", updateError);
    return { error: updateError.message };
  }

  if (row.room_id) revalidatePath(`/inventaris/${row.room_id}`);
  return { success: true as const };
}

/**
 * Hapus satu item usulan. Bila item terakhir yang tersisa, baris `usulan`
 * ikut dihapus agar tidak menyisakan payload kosong.
 */
export async function deleteUsulanItem(usulanId: number, itemIndex: number) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("usulan")
    .select("room_id, payload")
    .eq("id", usulanId)
    .single();

  if (error) return { error: error.message };

  const row = data as UsulanRowData;
  const items = [...(row.payload?.items ?? [])];
  if (!items[itemIndex]) return { error: "Item usulan tidak ditemukan" };

  const next = items.filter((_, i) => i !== itemIndex);

  if (next.length === 0) {
    const { error: deleteError } = await supabase
      .from("usulan")
      .delete()
      .eq("id", usulanId);
    if (deleteError) return { error: deleteError.message };
  } else {
    const { error: updateError } = await supabase
      .from("usulan")
      .update({ payload: { items: next }, updated_at: new Date().toISOString() })
      .eq("id", usulanId);
    if (updateError) return { error: updateError.message };
  }

  if (row.room_id) revalidatePath(`/inventaris/${row.room_id}`);
  return { success: true as const };
}

// ══════════════════════════════════════════════════════════════════════
//  CSV export — one row per item, optionally filtered by room.
// ══════════════════════════════════════════════════════════════════════
/**
 * Build a CSV string of usulan (one row per item). Fields are properly
 * escaped (quoted when they contain commas, quotes, or newlines).
 * When `roomId` is provided, only usulan for that room are included.
 */
export async function exportUsulanCSV(roomId?: string): Promise<string> {
  const list = roomId
    ? await getUsulanByRoomWithRoomInfo(roomId)
    : await getUsulanList();

  // Kolom persis GAS `exportAllUsulanCSV` (index.html 22302):
  // No, Ruangan, Nama, Kategori, Jumlah, Satuan, Prioritas, Status,
  // Alasan, Keterangan, Tanggal. Label polos tanpa emoji.
  const header = [
    "No",
    "Ruangan",
    "Nama Barang/Sarana",
    "Kategori",
    "Jumlah",
    "Satuan",
    "Prioritas",
    "Status",
    "Alasan/Justifikasi",
    "Keterangan",
    "Tanggal Diajukan",
  ];
  const prioLabel: Record<string, string> = {
    mendesak: "Mendesak",
    penting: "Penting",
    rencana: "Rencana",
  };
  const statusLabel: Record<string, string> = {
    diajukan: "Diajukan",
    disetujui: "Disetujui",
    ditolak: "Ditolak",
    proses: "Diproses",
    selesai: "Selesai",
  };
  const katLabel: Record<string, string> = {
    alkes: "Alat Kesehatan",
    meubelair: "Meubelair",
    elektronik: "Elektronik",
    lainnya: "Lainnya",
  };

  const escape = (val: unknown): string => {
    const s = val == null ? "" : String(val);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  };

  const rows: string[] = [header.join(",")];

  let no = 1;
  for (const u of list) {
    const roomName = u.rooms?.name || u.room_id || "";
    const items = u.payload?.items || [];
    for (const it of items) {
      rows.push(
        [
          escape(no++),
          escape(roomName),
          escape(it.nama),
          escape(katLabel[it.kategori] ?? it.kategori ?? ""),
          escape(it.qty),
          escape(it.satuan),
          escape(prioLabel[it.prioritas] ?? it.prioritas ?? ""),
          escape(statusLabel[it.status] ?? it.status ?? ""),
          escape(it.alasan || ""),
          escape(it.keterangan || ""),
          escape((u.created_at || "").slice(0, 10)),
        ].join(",")
      );
    }
  }

  return rows.join("\r\n");
}
