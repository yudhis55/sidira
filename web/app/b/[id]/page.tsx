import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface CeklistTerakhir {
  tanggal: string | null;
  kondisi: string | null;
  jenis_kerusakan: string | null;
  uraian_kerusakan: string | null;
  jenis_tindakan: string | null;
  uraian_tindakan: string | null;
}

interface ItemPublik {
  id: number;
  nama: string;
  kategori: string;
  kondisi: string;
  jumlah: number;
  satuan: string;
  merk: string | null;
  tipe: string | null;
  tahun: number | null;
  noreg: string | null;
  kode_barang: string | null;
  no_seri: string | null;
  bahan: string | null;
  spesifikasi: string | null;
  catatan: string | null;
  ruangan: { id: string; name: string; icon: string | null } | null;
  ceklist_terakhir: CeklistTerakhir | null;
}

async function getItemPublik(id: number): Promise<ItemPublik | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("item_publik", { p_id: id });
  if (error || !data) return null;
  return data as ItemPublik;
}

const KATEGORI_LABEL: Record<string, string> = {
  alkes: "Alat Kesehatan",
  meubelair: "Meubelair",
  elektronik: "Elektronik",
  lainnya: "Lainnya",
};

const KONDISI_LABEL: Record<string, string> = {
  baik: "Baik",
  rr: "Rusak ringan",
  rb: "Rusak berat",
  ta: "Tidak aktif",
};

const KONDISI_PILL: Record<string, string> = {
  baik: "bg-success-soft text-success",
  rr: "bg-warning-soft text-warning",
  rb: "bg-danger-soft text-danger",
  ta: "bg-surface-muted text-text-2",
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) return { title: "Barang tidak ditemukan" };

  const item = await getItemPublik(numericId).catch(() => null);
  if (!item) return { title: "Barang tidak ditemukan" };
  return { title: item.nama };
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex flex-col gap-0.5 border-b border-border py-2 last:border-b-0 sm:flex-row sm:items-baseline sm:gap-4">
      <dt className="shrink-0 text-[11.5px] font-medium text-text-3 sm:w-[140px]">
        {label}
      </dt>
      <dd className="min-w-0 text-[13px] text-foreground">{value}</dd>
    </div>
  );
}

/** "2026-10-01" → "1 Oktober 2026" (tanggal ceklist). */
function fmtTanggal(key: string | null): string {
  if (!key) return "—";
  const d = new Date(`${key}T00:00:00`);
  if (Number.isNaN(d.getTime())) return key;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function PublicItemPage({ params }: PageProps) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) notFound();

  const item = await getItemPublik(numericId).catch(() => null);
  if (!item) notFound();

  const ceklist = item.ceklist_terakhir;
  const kondisi = item.kondisi || "baik";

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6">
        {/* Identitas barang */}
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <div className="bg-gradient-to-br from-primary to-teal px-5 pb-5 pt-5 text-primary-foreground">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] opacity-75">
              UPTD Puskesmas Baruharjo · SIDIRA
            </p>
            <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-tight">
              {item.nama}
            </h1>
            <p className="mt-1 text-[12px] font-medium opacity-80">
              {KATEGORI_LABEL[item.kategori] ?? item.kategori}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px]">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                  KONDISI_PILL[kondisi] ?? KONDISI_PILL.baik
                }`}
              >
                {KONDISI_LABEL[kondisi] ?? kondisi}
              </span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-medium">
                {item.jumlah} {item.satuan}
              </span>
              {item.ruangan ? (
                <Link
                  href={`/r/${item.ruangan.id}`}
                  className="rounded-full bg-white/15 px-2.5 py-0.5 font-medium underline-offset-2 hover:underline"
                >
                  {item.ruangan.icon || "🏥"} {item.ruangan.name}
                </Link>
              ) : null}
            </div>
          </div>

          <dl className="px-5 py-3">
            <InfoRow
              label="Kode / No. Register"
              value={item.noreg || item.kode_barang || null}
            />
            <InfoRow label="Merk" value={item.merk} />
            <InfoRow label="Tipe" value={item.tipe} />
            <InfoRow label="Tahun" value={item.tahun ?? null} />
            <InfoRow label="No. Seri" value={item.no_seri} />
            <InfoRow label="Bahan" value={item.bahan} />
            <InfoRow label="Spesifikasi" value={item.spesifikasi} />
            <InfoRow label="Catatan" value={item.catatan} />
          </dl>
        </div>

        {/* Ceklist terakhir */}
        <div className="mt-4 overflow-hidden rounded-lg border border-border bg-surface">
          <div className="border-b border-border bg-surface-subtle px-5 py-2.5">
            <h2 className="text-[13px] font-semibold text-foreground">
              Ceklist Terakhir
            </h2>
          </div>

          {ceklist ? (
            <div className="space-y-3 px-5 py-4 text-[13px]">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                    KONDISI_PILL[ceklist.kondisi ?? "baik"] ?? KONDISI_PILL.baik
                  }`}
                >
                  {KONDISI_LABEL[ceklist.kondisi ?? "baik"] ?? ceklist.kondisi}
                </span>
                <span className="text-[12px] text-text-3">
                  {fmtTanggal(ceklist.tanggal)}
                </span>
              </div>

              {ceklist.jenis_kerusakan || ceklist.uraian_kerusakan ? (
                <div>
                  <p className="text-[11.5px] font-medium text-text-3">Kerusakan</p>
                  <p className="text-foreground">
                    {[ceklist.jenis_kerusakan, ceklist.uraian_kerusakan]
                      .filter(Boolean)
                      .join(" — ")}
                  </p>
                </div>
              ) : null}

              {ceklist.jenis_tindakan || ceklist.uraian_tindakan ? (
                <div>
                  <p className="text-[11.5px] font-medium text-text-3">Tindakan</p>
                  <p className="text-foreground">
                    {[ceklist.jenis_tindakan, ceklist.uraian_tindakan]
                      .filter(Boolean)
                      .join(" — ")}
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="px-5 py-4 text-[13px] text-text-3">
              Belum ada catatan ceklist untuk barang ini.
            </p>
          )}
        </div>

        <p className="mt-6 text-center text-[11px] text-text-3">
          Dipindai dari label QR barang · Tampilan publik hanya-baca
        </p>
      </div>
    </div>
  );
}
