import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Clock, User } from "@phosphor-icons/react/ssr";
import type { Item, ItemCategory, Room } from "@/types/database";
import { RefreshButton } from "./refresh-button";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

async function getPublicRoom(
  id: string
): Promise<{ room: Room; items: Item[] } | null> {
  const supabase = await createClient();
  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("*")
    .eq("id", id)
    .single();

  if (roomError || !room) return null;

  const { data: items, error: itemsError } = await supabase
    .from("items")
    .select("*")
    .eq("room_id", id)
    .order("category")
    .order("name");

  if (itemsError) return { room: room as Room, items: [] };
  return { room: room as Room, items: (items ?? []) as Item[] };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const result = await getPublicRoom(id).catch(() => null);
  if (!result) return { title: "Ruangan tidak ditemukan" };
  return { title: result.room.name };
}

const CATEGORY_ORDER: ItemCategory[] = ["alkes", "meubelair", "elektronik", "lainnya"];

/** Petak & warna kategori — sama dengan ringkasan kategori di dashboard. */
const CATEGORY_STYLE: Record<
  ItemCategory,
  { label: string; tile: string }
> = {
  alkes: { label: "Alat Kesehatan", tile: "bg-primary-soft text-primary" },
  meubelair: { label: "Meubelair", tile: "bg-warning-soft text-warning" },
  elektronik: { label: "Elektronik", tile: "bg-info-soft text-info" },
  lainnya: { label: "Lainnya", tile: "bg-surface-muted text-text-2" },
};

const CONDITION_LABEL: Record<string, string> = {
  baik: "Baik",
  rr: "Rusak ringan",
  rb: "Rusak berat",
  ta: "Tidak aktif",
};

const CONDITION_PILL: Record<string, string> = {
  baik: "bg-success-soft text-success",
  rr: "bg-warning-soft text-warning",
  rb: "bg-danger-soft text-danger",
  ta: "bg-surface-muted text-text-2",
};

function StatTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "success" | "danger";
}) {
  return (
    <div className="rounded-md border border-border bg-surface-subtle px-3 py-2">
      <dt className="text-[10.5px] font-semibold uppercase leading-none tracking-[0.04em] text-text-3">
        {label}
      </dt>
      <dd
        className={`mt-1.5 font-mono text-[18px] font-semibold leading-none tabular-nums ${
          tone === "success"
            ? "text-success"
            : tone === "danger"
              ? "text-danger"
              : "text-foreground"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

export default async function PublicRoomPage({ params }: PageProps) {
  const { id } = await params;
  const result = await getPublicRoom(id).catch(() => null);

  if (!result) {
    notFound();
  }

  const { room, items } = result;

  const totalUnit = items.reduce((sum, item) => sum + (item.quantity ?? 0), 0);
  const countByCondition: Record<string, number> = {};
  for (const item of items) {
    const key = item.condition ?? "baik";
    countByCondition[key] = (countByCondition[key] ?? 0) + (item.quantity ?? 0);
  }

  const grouped = new Map<ItemCategory, Item[]>();
  for (const item of items) {
    const key = (item.category ?? "lainnya") as ItemCategory;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(item);
  }
  const orderedGroups = CATEGORY_ORDER.filter(
    (cat) => (grouped.get(cat)?.length ?? 0) > 0
  );

  // Waktu render halaman (server, WIB) — selalu segar karena force-dynamic.
  const updatedLabel = new Date().toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6">
        {/* Identitas ruangan */}
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <div className="bg-gradient-to-br from-primary to-teal px-5 pb-5 pt-5 text-primary-foreground">
            <div className="flex items-start gap-3">
              <span
                aria-hidden
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-white/15 text-3xl leading-none"
              >
                {room.icon || "🏥"}
              </span>
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] opacity-75">
                  UPTD Puskesmas Baruharjo · SIDIRA
                </p>
                <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-tight">
                  {room.name}
                </h1>
                {room.description ? (
                  <p className="mt-1 text-[13px] leading-relaxed opacity-85">
                    {room.description}
                  </p>
                ) : null}
                {room.pj ? (
                  <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-medium">
                      <User size={13} aria-hidden />
                      {room.pj}
                    </span>
                    {room.pj_nip ? (
                      <span className="font-mono text-[11.5px] opacity-75">
                        {room.pj_nip}
                      </span>
                    ) : null}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {/* Ringkasan */}
          <dl className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4">
            <StatTile label="Jenis barang" value={items.length} />
            <StatTile label="Total unit" value={totalUnit} />
            <StatTile
              label="Baik"
              value={countByCondition["baik"] ?? 0}
              tone="success"
            />
            <StatTile
              label="Rusak ringan/berat"
              value={(countByCondition["rr"] ?? 0) + (countByCondition["rb"] ?? 0)}
              tone="danger"
            />
          </dl>
        </div>

        {/* Daftar inventaris per kategori */}
        {items.length === 0 ? (
          <div className="mt-4 rounded-md border border-dashed border-border bg-surface px-6 py-10 text-center text-[13px] text-text-3">
            Belum ada data inventaris untuk ruangan ini.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {orderedGroups.map((cat) => {
              const style = CATEGORY_STYLE[cat];
              return (
                <section
                  key={cat}
                  className="overflow-hidden rounded-lg border border-border bg-surface"
                >
                  <h2 className="flex items-center gap-2 border-b border-border bg-surface-subtle px-4 py-2.5">
                    <span
                      className={`flex size-5 shrink-0 items-center justify-center rounded-sm ${style.tile}`}
                      aria-hidden
                    >
                      <span className="size-1.5 rounded-full bg-current" />
                    </span>
                    <span className="text-[13px] font-semibold text-foreground">
                      {style.label}
                    </span>
                    <span className="font-mono text-[12px] tabular-nums text-text-3">
                      ({grouped.get(cat)!.length})
                    </span>
                  </h2>

                  <ul className="divide-y divide-border">
                    {grouped.get(cat)!.map((item) => {
                      // Kolom merk & type hasil migrasi berisi nilai yang sama
                      // ("MERK / MODEL" diduplikasi ke keduanya): tampilkan satu
                      // baris "Merek / Tipe", kecuali keduanya terisi beda nilai.
                      const meta: { label: string; value: string }[] = [];
                      if (item.merk && item.type && item.merk !== item.type) {
                        meta.push({ label: "Merek", value: item.merk });
                        meta.push({ label: "Tipe", value: item.type });
                      } else if (item.merk || item.type) {
                        meta.push({
                          label: "Merek / Tipe",
                          value: item.merk ?? item.type ?? "",
                        });
                      }
                      if (item.year) meta.push({ label: "Tahun", value: String(item.year) });
                      // No. Register diisi lewat form SIDIRA ke kolom `noreg`
                      // (fallback ke `kode_barang` warisan migrasi Excel).
                      const noreg = item.noreg || item.kode_barang;
                      if (noreg) meta.push({ label: "No. Register", value: noreg });

                      return (
                        <li key={item.id} className="px-4 py-3">
                          <div className="flex items-start justify-between gap-3">
                            <p className="min-w-0 text-[13px] font-semibold text-foreground">
                              {item.name}
                            </p>
                            <p className="shrink-0 font-mono text-[13px] font-semibold tabular-nums text-foreground">
                              {item.quantity} {item.unit}
                            </p>
                          </div>

                          {meta.length > 0 ? (
                            <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">
                              {meta.map((m) => (
                                <div key={m.label} className="flex min-w-0 gap-1 text-[11.5px]">
                                  <dt className="shrink-0 text-text-3">{m.label}:</dt>
                                  <dd className="truncate font-medium text-text-2">
                                    {m.value}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          ) : null}

                          <p className="mt-1.5">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                CONDITION_PILL[item.condition] ?? CONDITION_PILL.ta
                              }`}
                            >
                              {CONDITION_LABEL[item.condition] ?? item.condition}
                            </span>
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}

        {/* Status segar + muat ulang */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 py-3">
          <p className="flex items-center gap-1.5 text-[12px] text-text-3">
            <Clock size={13} aria-hidden />
            Terakhir diperbarui:{" "}
            <span className="font-semibold text-foreground">{updatedLabel} WIB</span>
          </p>
          <RefreshButton />
        </div>

        {/* Penutup */}
        <p className="mt-6 text-center text-[11px] text-text-3">
          SIDIRA · UPTD Puskesmas Baruharjo
        </p>
      </div>
    </div>
  );
}
