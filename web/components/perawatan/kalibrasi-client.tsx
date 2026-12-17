"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  MagnifyingGlass,
  PencilSimple,
  Plus,
  SealCheck,
  Trash,
} from "@phosphor-icons/react";
import { Modal } from "@/components/gas/modal";
import { formatInterval, hitungJatuhTempo } from "@/lib/business-logic";
import {
  KATEGORI_LABEL,
  KONDISI_LABEL,
  formatTanggal,
  statusJadwal,
} from "@/lib/perawatan-format";
import {
  catatKalibrasi,
  hapusKalibrasi,
  hapusKalibrasiLog,
  tandaiKalibrasi,
  ubahKalibrasiJadwal,
} from "@/lib/auth/perawatan";
import type {
  ItemRingkas,
  KalibrasiLogRow,
  KalibrasiRow,
} from "@/lib/perawatan-types";
import type { KalibrasiHasil } from "@/types/database";
import { ConfirmDialog } from "./confirm-dialog";
import {
  IntervalInput,
  type IntervalPreset,
  type IntervalValue,
} from "./interval-input";
import { ItemPicker } from "./item-picker";
import {
  EmptyState,
  Field,
  IconButton,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  SelectInput,
  StatCard,
  StatusPill,
  TableShell,
  Td,
  TextArea,
  TextInput,
  Th,
} from "./ui";

/** Kalibrasi umumnya tahunan; pintasan disesuaikan (input bebas tetap ada). */
const PRESET_KALIBRASI: IntervalPreset[] = [
  { label: "Bulanan", n: 1, unit: "bulan" },
  { label: "Triwulan", n: 3, unit: "bulan" },
  { label: "Semesteran", n: 6, unit: "bulan" },
  { label: "Tahunan", n: 1, unit: "tahun" },
  { label: "2 Tahun", n: 2, unit: "tahun" },
];

/** Kalibrasi diingatkan lebih awal: H-30, lalu H-7, lalu harian saat lewat. */
const AMBANG_SEGERA = 30;

type DialogState =
  | { kind: "jadwal"; itemId: number | null }
  | { kind: "log"; itemId: number | null }
  | { kind: "hapus-jadwal"; itemId: number; nama: string }
  | { kind: "hapus-log"; id: number; nama: string };

export interface KalibrasiClientProps {
  rows: KalibrasiRow[];
  logs: KalibrasiLogRow[];
  items: ItemRingkas[];
  canEdit: boolean;
  today: string;
  petugasDefault: string;
}

export function KalibrasiClient({
  rows,
  logs,
  items,
  canEdit,
  today,
  petugasDefault,
}: KalibrasiClientProps) {
  const router = useRouter();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [q, setQ] = useState("");

  const markedIds = useMemo(() => rows.map((r) => r.id), [rows]);
  const rowsById = useMemo(
    () => new Map(rows.map((r) => [r.id, r])),
    [rows]
  );

  const stats = useMemo(() => {
    let terlambat = 0;
    let segera = 0;
    for (const r of rows) {
      const st = statusJadwal(r.next_due, today, AMBANG_SEGERA);
      if (st.tone === "danger") terlambat++;
      else if (st.tone === "warning") segera++;
    }
    return { total: rows.length, terlambat, segera, catatan: logs.length };
  }, [rows, logs, today]);

  const filteredRows = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((r) =>
      `${r.name} ${r.room_name} ${r.merk ?? ""} ${r.type ?? ""}`
        .toLowerCase()
        .includes(query)
    );
  }, [rows, q]);

  const visibleLogs = logs.slice(0, 50);

  return (
    <div>
      {/* ── Kepala halaman ── */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Kalibrasi
          </h1>
          <p className="m-0 mt-1 text-[13px] text-text-2">
            Barang yang ditandai untuk kalibrasi berkala beserta riwayatnya.
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <SecondaryButton onClick={() => setDialog({ kind: "log", itemId: null })}>
              <SealCheck size={15} aria-hidden /> Catat Kalibrasi
            </SecondaryButton>
            <PrimaryButton onClick={() => setDialog({ kind: "jadwal", itemId: null })}>
              <Plus size={15} aria-hidden /> Tandai Barang
            </PrimaryButton>
          </div>
        )}
      </div>

      {/* ── Ringkasan ── */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Ditandai" value={stats.total} />
        <StatCard
          label="Terlambat"
          value={stats.terlambat}
          tone={stats.terlambat > 0 ? "danger" : "default"}
        />
        <StatCard
          label="Jatuh tempo ≤ 30 hari"
          value={stats.segera}
          tone={stats.segera > 0 ? "warning" : "default"}
        />
        <StatCard label="Catatan" value={stats.catatan} />
      </div>

      {/* ── Daftar barang ditandai ── */}
      <SectionCard
        title="Barang Ditandai untuk Kalibrasi"
        subtitle={`${rows.length} barang · urut kedaluwarsa terdekat`}
        action={
          rows.length > 0 ? (
            <div className="relative">
              <MagnifyingGlass
                size={13}
                aria-hidden
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-3"
              />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari barang…"
                aria-label="Cari jadwal kalibrasi"
                className="h-8 w-44 rounded-sm border border-border bg-surface pl-7 pr-2 text-[12px] text-foreground placeholder:text-text-3 focus:outline-none focus:ring-2 focus:ring-ring/35"
              />
            </div>
          ) : undefined
        }
      >
        {filteredRows.length === 0 ? (
          <EmptyState>
            {rows.length === 0
              ? canEdit
                ? 'Belum ada barang yang ditandai untuk kalibrasi. Klik "Tandai Barang" untuk menambahkan.'
                : "Belum ada barang yang ditandai untuk kalibrasi."
              : "Tidak ada barang yang cocok dengan pencarian."}
          </EmptyState>
        ) : (
          <TableShell>
            <thead>
              <tr>
                <Th>Barang</Th>
                <Th>Ruangan</Th>
                <Th>Masa berlaku</Th>
                <Th>Terakhir</Th>
                <Th>Kedaluwarsa</Th>
                {canEdit && <Th className="text-right">Aksi</Th>}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => {
                const st = statusJadwal(r.next_due, today, AMBANG_SEGERA);
                return (
                  <tr key={r.id}>
                    <Td>
                      <div className="min-w-0">
                        <p
                          className="m-0 max-w-[260px] truncate text-[12.5px] font-semibold text-foreground"
                          title={r.name}
                        >
                          {r.name}
                        </p>
                        <p className="m-0 mt-0.5 truncate text-[11px] text-text-3">
                          {[r.merk, r.type, KATEGORI_LABEL[r.category] ?? r.category]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-text-2">{r.room_name}</Td>
                    <Td className="whitespace-nowrap">
                      Setiap {formatInterval(r.interval_n, r.interval_unit)}
                    </Td>
                    <Td className="whitespace-nowrap text-text-2">
                      {r.terakhir_kalibrasi ? (
                        formatTanggal(r.terakhir_kalibrasi)
                      ) : (
                        <span className="text-text-3">Belum pernah</span>
                      )}
                    </Td>
                    <Td>
                      <div className="flex flex-col items-start gap-1">
                        <span className="whitespace-nowrap font-medium text-foreground">
                          {formatTanggal(r.next_due)}
                        </span>
                        <StatusPill className={st.className}>{st.label}</StatusPill>
                      </div>
                    </Td>
                    {canEdit && (
                      <Td>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDialog({ kind: "log", itemId: r.id })}
                            className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-sm border border-border bg-surface px-2 text-[11.5px] font-semibold text-text-2 transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
                            title="Catat hasil kalibrasi untuk barang ini"
                          >
                            <SealCheck size={12} aria-hidden /> Catat
                          </button>
                          <IconButton
                            label={`Ubah jadwal kalibrasi ${r.name}`}
                            onClick={() => setDialog({ kind: "jadwal", itemId: r.id })}
                          >
                            <PencilSimple size={15} aria-hidden />
                          </IconButton>
                          <IconButton
                            label={`Hapus tanda kalibrasi ${r.name}`}
                            tone="danger"
                            onClick={() =>
                              setDialog({ kind: "hapus-jadwal", itemId: r.id, nama: r.name })
                            }
                          >
                            <Trash size={15} aria-hidden />
                          </IconButton>
                        </div>
                      </Td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}
      </SectionCard>

      {/* ── Riwayat kalibrasi ── */}
      <div className="mt-5">
        <SectionCard
          title="Riwayat Kalibrasi"
          subtitle={
            logs.length > visibleLogs.length
              ? `Menampilkan ${visibleLogs.length} catatan terbaru dari ${logs.length}`
              : `${logs.length} catatan`
          }
        >
          {visibleLogs.length === 0 ? (
            <EmptyState>Belum ada catatan kalibrasi.</EmptyState>
          ) : (
            <TableShell>
              <thead>
                <tr>
                  <Th>Tanggal</Th>
                  <Th>Barang</Th>
                  <Th>Lembaga</Th>
                  <Th>No. Sertifikat</Th>
                  <Th>Hasil</Th>
                  <Th>Keterangan</Th>
                  <Th>Petugas</Th>
                  {canEdit && <Th className="text-right">Aksi</Th>}
                </tr>
              </thead>
              <tbody>
                {visibleLogs.map((l) => (
                  <tr key={l.id}>
                    <Td className="whitespace-nowrap">{formatTanggal(l.tanggal)}</Td>
                    <Td>
                      <p
                        className="m-0 max-w-[220px] truncate text-[12.5px] font-semibold text-foreground"
                        title={l.nama}
                      >
                        {l.nama}
                      </p>
                      <p className="m-0 mt-0.5 text-[11px] text-text-3">{l.room_name}</p>
                    </Td>
                    <Td className="text-text-2">
                      {l.lembaga || <span className="text-text-3">—</span>}
                    </Td>
                    <Td className="whitespace-nowrap font-mono text-[11.5px] text-text-2">
                      {l.no_sertifikat || <span className="text-text-3">—</span>}
                    </Td>
                    <Td>
                      <StatusPill
                        className={
                          l.hasil === "lulus"
                            ? "bg-success-soft text-success"
                            : "bg-danger-soft text-danger"
                        }
                      >
                        {l.hasil === "lulus" ? "Lulus" : "Tidak lulus"}
                      </StatusPill>
                    </Td>
                    <Td className="min-w-[160px] max-w-[280px] text-text-2">
                      {l.keterangan || <span className="text-text-3">—</span>}
                    </Td>
                    <Td className="whitespace-nowrap text-text-2">
                      {l.petugas || <span className="text-text-3">—</span>}
                    </Td>
                    {canEdit && (
                      <Td>
                        <div className="flex justify-end">
                          <IconButton
                            label={`Hapus catatan kalibrasi ${l.nama}`}
                            tone="danger"
                            onClick={() =>
                              setDialog({ kind: "hapus-log", id: l.id, nama: l.nama })
                            }
                          >
                            <Trash size={15} aria-hidden />
                          </IconButton>
                        </div>
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </TableShell>
          )}
        </SectionCard>
      </div>

      {/* ── Dialog ── */}
      {dialog?.kind === "jadwal" && (
        <KalibrasiJadwalDialog
          row={dialog.itemId != null ? rowsById.get(dialog.itemId) ?? null : null}
          items={items}
          markedIds={markedIds}
          logs={logs}
          today={today}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            router.refresh();
          }}
        />
      )}

      {dialog?.kind === "log" && (
        <CatatKalibrasiDialog
          row={dialog.itemId != null ? rowsById.get(dialog.itemId) ?? null : null}
          items={items}
          today={today}
          petugasDefault={petugasDefault}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            router.refresh();
          }}
        />
      )}

      {dialog?.kind === "hapus-jadwal" && (
        <ConfirmDialog
          title="Hapus Tanda Kalibrasi"
          message={`"${dialog.nama}" tidak akan ditandai untuk kalibrasi lagi. Riwayat catatan kalibrasi tetap tersimpan.`}
          confirmLabel="Hapus Tanda"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const res = await hapusKalibrasi(dialog.itemId);
            if ("error" in res) return res.error;
            toast.success("Tanda kalibrasi dihapus");
            router.refresh();
            return null;
          }}
        />
      )}

      {dialog?.kind === "hapus-log" && (
        <ConfirmDialog
          title="Hapus Catatan Kalibrasi"
          message={`Catatan kalibrasi "${dialog.nama}" akan dihapus. Tanggal kalibrasi terakhir & kedaluwarsa dihitung ulang dari catatan yang tersisa.`}
          confirmLabel="Hapus Catatan"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const res = await hapusKalibrasiLog(dialog.id);
            if ("error" in res) return res.error;
            toast.success("Catatan kalibrasi dihapus");
            router.refresh();
            return null;
          }}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
//  Dialog: tandai barang / ubah jadwal kalibrasi
// ═══════════════════════════════════════════════════════════════════════

function KalibrasiJadwalDialog({
  row,
  items,
  markedIds,
  logs,
  today,
  onClose,
  onSaved,
}: {
  row: KalibrasiRow | null;
  items: ItemRingkas[];
  markedIds: number[];
  logs: KalibrasiLogRow[];
  today: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [itemId, setItemId] = useState<number | null>(row?.id ?? null);
  const [nilaiInterval, setNilaiInterval] = useState<IntervalValue>({
    n: row?.interval_n ?? 1,
    unit: row?.interval_unit ?? "tahun",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastLog = itemId != null ? logs.find((l) => l.item_id === itemId) : undefined;
  const preview =
    itemId != null && Number.isInteger(nilaiInterval.n) && nilaiInterval.n >= 1
      ? hitungJatuhTempo(
          lastLog?.tanggal ?? today,
          nilaiInterval.n,
          nilaiInterval.unit
        )
      : null;

  async function save() {
    if (itemId == null) {
      setError("Pilih barang terlebih dahulu");
      return;
    }
    if (!Number.isInteger(nilaiInterval.n) || nilaiInterval.n < 1 || nilaiInterval.n > 1000) {
      setError("Interval harus bilangan bulat antara 1 dan 1000");
      return;
    }
    setSaving(true);
    setError(null);
    const res = row
      ? await ubahKalibrasiJadwal(itemId, nilaiInterval.n, nilaiInterval.unit)
      : await tandaiKalibrasi(itemId, nilaiInterval.n, nilaiInterval.unit);
    setSaving(false);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    toast.success(
      row ? "Jadwal kalibrasi diperbarui" : "Barang ditandai untuk kalibrasi"
    );
    onSaved();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={row ? "Ubah Jadwal Kalibrasi" : "Tandai Barang untuk Kalibrasi"}
      subtitle={row ? row.name : "Pilih barang lalu atur masa berlaku kalibrasinya"}
      size="md"
      footer={
        <>
          <SecondaryButton onClick={onClose} disabled={saving}>
            Batal
          </SecondaryButton>
          <PrimaryButton onClick={save} disabled={saving}>
            {saving ? "Menyimpan…" : "Simpan"}
          </PrimaryButton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Barang">
          <ItemPicker
            items={items}
            value={itemId}
            onChange={(id) => {
              setItemId(id);
              setError(null);
            }}
            excludeIds={row ? [] : markedIds}
            disabled={row != null}
          />
        </Field>
        <Field label="Masa berlaku kalibrasi">
          <IntervalInput
            value={nilaiInterval}
            onChange={setNilaiInterval}
            presets={PRESET_KALIBRASI}
          />
        </Field>
        {preview && (
          <p className="m-0 rounded-sm border border-border bg-surface-subtle px-3 py-2 text-[12px] leading-relaxed text-text-2">
            Kalibrasi berikutnya paling lambat:{" "}
            <span className="font-semibold text-foreground">{formatTanggal(preview)}</span> —
            dihitung dari {lastLog ? `kalibrasi terakhir (${formatTanggal(lastLog.tanggal)})` : "hari ini"}.
          </p>
        )}
        {error && (
          <p role="alert" className="m-0 text-[12.5px] text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

// ═══════════════════════════════════════════════════════════════════════
//  Dialog: catat kalibrasi
// ═══════════════════════════════════════════════════════════════════════

function CatatKalibrasiDialog({
  row,
  items,
  today,
  petugasDefault,
  onClose,
  onSaved,
}: {
  row: KalibrasiRow | null;
  items: ItemRingkas[];
  today: string;
  petugasDefault: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [itemId, setItemId] = useState<number | null>(row?.id ?? null);
  const [tanggal, setTanggal] = useState(today);
  const [lembaga, setLembaga] = useState("");
  const [noSertifikat, setNoSertifikat] = useState("");
  const [hasil, setHasil] = useState<KalibrasiHasil>("lulus");
  const [keterangan, setKeterangan] = useState("");
  const [petugas, setPetugas] = useState(petugasDefault);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const item = itemId != null ? items.find((i) => i.id === itemId) ?? null : null;

  async function save() {
    if (itemId == null) {
      setError("Pilih barang terlebih dahulu");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      setError("Tanggal wajib diisi");
      return;
    }
    setSaving(true);
    setError(null);
    const res = await catatKalibrasi({
      itemId,
      tanggal,
      lembaga,
      noSertifikat,
      hasil,
      keterangan,
      petugas,
    });
    setSaving(false);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    toast.success("Catatan kalibrasi disimpan");
    onSaved();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Catat Kalibrasi"
      subtitle={row ? row.name : "Catat hasil kalibrasi mandiri"}
      size="lg"
      footer={
        <>
          <SecondaryButton onClick={onClose} disabled={saving}>
            Batal
          </SecondaryButton>
          <PrimaryButton onClick={save} disabled={saving}>
            {saving ? "Menyimpan…" : "Simpan Catatan"}
          </PrimaryButton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field
          label="Barang"
          hint={
            item
              ? `Kondisi saat ini: ${KONDISI_LABEL[item.condition]}. ${item.room_name}.`
              : undefined
          }
        >
          <ItemPicker
            items={items}
            value={itemId}
            onChange={(id) => {
              setItemId(id);
              setError(null);
            }}
            disabled={row != null}
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tanggal kalibrasi">
            <TextInput
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
            />
          </Field>
          <Field label="Hasil">
            <SelectInput
              value={hasil}
              onChange={(e) => setHasil(e.target.value as KalibrasiHasil)}
            >
              <option value="lulus">Lulus</option>
              <option value="tidak_lulus">Tidak lulus</option>
            </SelectInput>
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Lembaga kalibrasi">
            <TextInput
              value={lembaga}
              onChange={(e) => setLembaga(e.target.value)}
              placeholder="Mis. tim kalibrasi internal / instansi"
            />
          </Field>
          <Field label="No. sertifikat (opsional)">
            <TextInput
              value={noSertifikat}
              onChange={(e) => setNoSertifikat(e.target.value)}
              placeholder="Nomor surat / sertifikat bila ada"
            />
          </Field>
        </div>

        <Field label="Keterangan">
          <TextArea
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            placeholder="Hasil pengujian akurasi, catatan temuan, tindak lanjut…"
          />
        </Field>

        <Field label="Petugas">
          <TextInput
            value={petugas}
            onChange={(e) => setPetugas(e.target.value)}
            placeholder="Nama petugas"
          />
        </Field>

        {error && (
          <p role="alert" className="m-0 text-[12.5px] text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
