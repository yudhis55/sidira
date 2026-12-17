import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/utils";
import { getAllItems } from "@/lib/auth/items";
import { getRooms } from "@/lib/auth/rooms";
import { QrBarangPrint } from "@/components/inventaris/qr-barang-print";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cetak QR Barang",
};

/**
 * Cetak label QR per barang (semua ruangan, atau satu ruangan lewat `?room=`).
 * Di root app agar lepas dari layout dashboard; gerbang admin + editor.
 */
export default async function QrBarangPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string }>;
}) {
  try {
    await requireRole(["admin", "editor"]);
  } catch {
    redirect("/dashboard");
  }

  const sp = await searchParams;
  const roomId = sp.room || null;

  const [allItems, rooms] = await Promise.all([
    getAllItems().catch(() => []),
    getRooms().catch(() => []),
  ]);

  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const filtered = roomId
    ? allItems.filter((it) => it.room_id === roomId)
    : allItems;

  const items = [...filtered]
    .sort((a, b) => {
      const ra = roomMap.get(a.room_id)?.name ?? "";
      const rb = roomMap.get(b.room_id)?.name ?? "";
      return ra.localeCompare(rb) || a.name.localeCompare(b.name);
    })
    .map((it) => ({
      id: it.id,
      nama: it.name,
      kategori: it.category,
      kode: it.noreg || it.kode_barang || `#${it.id}`,
      roomName: roomMap.get(it.room_id)?.name ?? "—",
    }));

  const scopeLabel = roomId
    ? roomMap.get(roomId)?.name ?? "Ruangan"
    : "Semua Ruangan";

  return <QrBarangPrint items={items} scopeLabel={scopeLabel} />;
}
