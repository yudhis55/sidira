"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
  Wrench,
} from "@phosphor-icons/react";
import { Modal } from "@/components/gas/modal";
import { formatInterval, hitungJatuhTempo } from "@/lib/business-logic";
import {
  KATEGORI_LABEL,
  KONDISI_LABEL,
  KONDISI_PILL,
  formatTanggal,
  statusJadwal,
} from "@/lib/perawatan-format";
import {
  catatMaintenance,
  hapusJadwalMaintenance,
  hapusMaintenanceLog,
  simpanJadwalMaintenance,
} from "@/lib/auth/perawatan";
import type {
  ItemRingkas,
  MaintenanceLogRow,
  MaintenanceRow,
} from "@/lib/perawatan-types";
import type {
  ItemCondition,
  MaintenanceJenis,
} from "@/types/database";
import { ConfirmDialog } from "./confirm-dialog";
import { IntervalInput, type IntervalValue } from "./interval-input";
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

const AMBANG_SEGERA = 7;

const OPSI_KONDISI: { value: ItemCondition; label: string }[] = [
  { value: "baik", label: KONDISI_LABEL.baik },
  { value: "rr", label: KONDISI_LABEL.rr },
  { value: "rb", label: KONDISI_LABEL.rb },
  { value: "ta", label: KONDISI_LABEL.ta },
];

type DialogState =
  | { kind: "jadwal"; itemId: number | null }
  | { kind: "log"; itemId: number | null }
  | { kind: "hapus-jadwal"; itemId: number; nama: string }
  | { kind: "hapus-log"; id: number; nama: string };

export interface MaintenanceClientProps {
  rows: MaintenanceRow[];
  logs: MaintenanceLogRow[];
  items: ItemRingkas[];
  canEdit: boolean;
  today: string;
  petugasDefault: string;
}

export function MaintenanceClient({
  rows,
  logs,
  items,
  canEdit,
  today,
  petugasDefault,
}: MaintenanceClientProps) {
  const router = useRouter();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [q, setQ] = useState("");

  const scheduledIds = useMemo(() => rows.map((r) => r.id), [rows]);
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
            Maintenance
          </h1>
          <p className="m-0 mt-1 text-[13px] text-text-2">
            Jadwal dan riwayat perawatan barang inventaris.
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <SecondaryButton onClick={() => setDialog({ kind: "log", itemId: null })}>
              <Wrench size={15} aria-hidden /> Catat Perawatan
            </SecondaryButton>
            <PrimaryButton onClick={() => setDialog({ kind: "jadwal", itemId: null })}>
              <Plus size={15} aria-hidden /> Atur Jadwal
            </PrimaryButton>
          </div>
        )}
      </div>

      {/* ── Ringkasan ── */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Terjadwal" value={stats.total} />
        <StatCard
          label="Terlambat"
          value={stats.terlambat}
          tone={stats.terlambat > 0 ? "danger" : "default"}
        />
        <StatCard
          label="Jatuh tempo ≤ 7 hari"
          value={stats.segera}
          tone={stats.segera > 0 ? "warning" : "default"}
        />
        <StatCard label="Catatan" value={stats.catatan} />
      </div>

      {/* ── Jadwal maintenance ── */}
      <SectionCard
        title="Jadwal Maintenance"
        subtitle={`${rows.length} barang dijadwalkan · urut jatuh tempo terdekat`}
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
                aria-label="Cari jadwal maintenance"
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
                ? 'Belum ada barang yang dijadwalkan. Klik "Atur Jadwal" untuk menambahkan.'
                : "Belum ada barang yang dijadwalkan untuk maintenance."
              : "Tidak ada jadwal yang cocok dengan pencarian."}
          </EmptyState>
        ) : (
          <TableShell>
            <thead>
              <tr>
                <Th>Barang</Th>
                <Th>Ruangan</Th>
                <Th>Interval</Th>
                <Th>Terakhir</Th>
                <Th>Jatuh Tempo</Th>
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
                      {r.last_tanggal ? (
                        formatTanggal(r.last_tanggal)
                      ) : (
                        <span className="text-text-3">Belum ada</span>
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
                            title="Catat perawatan untuk barang ini"
                          >
                            <Wrench size={12} aria-hidden /> Catat
                          </button>
                          <IconButton
                            label={`Ubah jadwal ${r.name}`}
                            onClick={() => setDialog({ kind: "jadwal", itemId: r.id })}
                          >
                            <PencilSimple size={15} aria-hidden />
                          </IconButton>
                          <IconButton
                            label={`Hapus jadwal ${r.name}`}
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

      {/* ── Riwayat maintenance ── */}
      <div className="mt-5">
        <SectionCard
          title="Riwayat Maintenance"
          subtitle={
            logs.length > visibleLogs.length
              ? `Menampilkan ${visibleLogs.length} catatan terbaru dari ${logs.length}`
              : `${logs.length} catatan`
          }
        >
          {visibleLogs.length === 0 ? (
            <EmptyState>Belum ada catatan perawatan.</EmptyState>
          ) : (
            <TableShell>
              <thead>
                <tr>
                  <Th>Tanggal</Th>
                  <Th>Barang</Th>
                  <Th>Jenis</Th>
                  <Th>Uraian</Th>
                  <Th>Petugas</Th>
                  <Th>Kondisi</Th>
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
                    <Td>
                      <StatusPill
                        className={
                          l.jenis === "perbaikan"
                            ? "bg-info-soft text-info"
                            : "bg-surface-muted text-text-2"
                        }
                      >
                        {l.jenis === "perbaikan" ? "Perbaikan" : "Rutin"}
                      </StatusPill>
                    </Td>
                    <Td className="min-w-[180px] max-w-[340px] text-text-2">
                      {l.uraian || <span className="text-text-3">—</span>}
                    </Td>
                    <Td className="whitespace-nowrap text-text-2">
                      {l.petugas || <span className="text-text-3">—</span>}
                    </Td>
                    <Td>
                      <div className="flex flex-wrap items-center gap-1">
                        {l.kondisi_sebelum && (
                          <StatusPill className={KONDISI_PILL[l.kondisi_sebelum]}>
                            {KONDISI_LABEL[l.kondisi_sebelum]}
                          </StatusPill>
                        )}
                        {l.kondisi_sebelum && l.kondisi_sesudah && (
                          <span className="text-[11px] text-text-3" aria-hidden>
                            →
                          </span>
                        )}
                        {l.kondisi_sesudah && (
                          <StatusPill className={KONDISI_PILL[l.kondisi_sesudah]}>
                            {KONDISI_LABEL[l.kondisi_sesudah]}
                          </StatusPill>
                        )}
                        {!l.kondisi_sebelum && !l.kondisi_sesudah && (
                          <span className="text-text-3">—</span>
                        )}
                      </div>
                    </Td>
                    {canEdit && (
                      <Td>
                        <div className="flex justify-end">
                          <IconButton
                            label={`Hapus catatan ${l.nama}`}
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
        <JadwalDialog
          row={dialog.itemId != null ? rowsById.get(dialog.itemId) ?? null : null}
          items={items}
          scheduledIds={scheduledIds}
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
        <CatatDialog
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
          title="Hapus Jadwal Maintenance"
          message={`Jadwal maintenance untuk "${dialog.nama}" akan dihapus. Riwayat catatan perawatan tetap tersimpan.`}
          confirmLabel="Hapus Jadwal"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const res = await hapusJadwalMaintenance(dialog.itemId);
            if ("error" in res) return res.error;
            toast.success("Jadwal maintenance dihapus");
            router.refresh();
            return null;
          }}
        />
      )}

      {dialog?.kind === "hapus-log" && (
        <ConfirmDialog
          title="Hapus Catatan Maintenance"
          message={`Catatan perawatan "${dialog.nama}" akan dihapus. Jadwal berikutnya dihitung ulang dari catatan yang tersisa.`}
          confirmLabel="Hapus Catatan"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const res = await hapusMaintenanceLog(dialog.id);
            if ("error" in res) return res.error;
            toast.success("Catatan maintenance dihapus");
            router.refresh();
            return null;
          }}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
//  Dialog: atur / ubah jadwal
// ═══════════════════════════════════════════════════════════════════════

function JadwalDialog({
  row,
  items,
  scheduledIds,
  logs,
  today,
  onClose,
  onSaved,
}: {
  row: MaintenanceRow | null;
  items: ItemRingkas[];
  scheduledIds: number[];
  logs: MaintenanceLogRow[];
  today: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [itemId, setItemId] = useState<number | null>(row?.id ?? null);
  const [nilaiInterval, setNilaiInterval] = useState<IntervalValue>({
    n: row?.interval_n ?? 1,
    unit: row?.interval_unit ?? "bulan",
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
    const res = await simpanJadwalMaintenance(itemId, nilaiInterval.n, nilaiInterval.unit);
    setSaving(false);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    toast.success(row ? "Jadwal maintenance diperbarui" : "Jadwal maintenance disimpan");
    onSaved();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={row ? "Ubah Jadwal Maintenance" : "Atur Jadwal Maintenance"}
      subtitle={row ? row.name : "Pilih barang lalu atur interval perawatannya"}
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
            excludeIds={row ? [] : scheduledIds}
            disabled={row != null}
          />
        </Field>
        <Field label="Interval perawatan">
          <IntervalInput value={nilaiInterval} onChange={setNilaiInterval} />
        </Field>
        {preview && (
          <p className="m-0 rounded-sm border border-border bg-surface-subtle px-3 py-2 text-[12px] leading-relaxed text-text-2">
            Jatuh tempo berikutnya:{" "}
            <span className="font-semibold text-foreground">{formatTanggal(preview)}</span> —
            dihitung dari {lastLog ? `catatan terakhir (${formatTanggal(lastLog.tanggal)})` : "hari ini"}.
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
//  Dialog: catat perawatan
// ═══════════════════════════════════════════════════════════════════════

function CatatDialog({
  row,
  items,
  today,
  petugasDefault,
  onClose,
  onSaved,
}: {
  row: MaintenanceRow | null;
  items: ItemRingkas[];
  today: string;
  petugasDefault: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [itemId, setItemId] = useState<number | null>(row?.id ?? null);
  const [tanggal, setTanggal] = useState(today);
  const [jenis, setJenis] = useState<MaintenanceJenis>("rutin");
  const [uraian, setUraian] = useState("");
  const [petugas, setPetugas] = useState(petugasDefault);
  const [kondisiSebelum, setKondisiSebelum] = useState<ItemCondition | "">(
    row?.condition ?? ""
  );
  const [kondisiSesudah, setKondisiSesudah] = useState<ItemCondition | "">("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const item = itemId != null ? items.find((i) => i.id === itemId) ?? null : null;

  function pilihItem(id: number | null) {
    setItemId(id);
    setError(null);
    if (id != null) {
      const it = items.find((i) => i.id === id);
      if (it) setKondisiSebelum(it.condition);
    }
  }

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
    const res = await catatMaintenance({
      itemId,
      tanggal,
      jenis,
      uraian,
      petugas,
      kondisiSebelum,
      kondisiSesudah,
    });
    setSaving(false);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    toast.success("Catatan maintenance disimpan");
    onSaved();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Catat Perawatan"
      subtitle={row ? row.name : "Catat pekerjaan perawatan yang sudah dilakukan"}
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
            onChange={pilihItem}
            disabled={row != null}
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tanggal">
            <TextInput
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
            />
          </Field>
          <Field label="Jenis">
            <SelectInput
              value={jenis}
              onChange={(e) => setJenis(e.target.value as MaintenanceJenis)}
            >
              <option value="rutin">Rutin</option>
              <option value="perbaikan">Perbaikan</option>
            </SelectInput>
          </Field>
        </div>

        <Field label="Uraian pekerjaan">
          <TextArea
            value={uraian}
            onChange={(e) => setUraian(e.target.value)}
            placeholder="Mis. pelumasan rantai, ganti fuse, pembersihan filter…"
          />
        </Field>

        <Field label="Petugas">
          <TextInput
            value={petugas}
            onChange={(e) => setPetugas(e.target.value)}
            placeholder="Nama petugas"
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Kondisi sebelum">
            <SelectInput
              value={kondisiSebelum}
              onChange={(e) => setKondisiSebelum(e.target.value as ItemCondition | "")}
            >
              <option value="">— Tidak dicatat —</option>
              {OPSI_KONDISI.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field
            label="Kondisi sesudah"
            hint="Bila diisi, kondisi barang di inventaris ikut diperbarui."
          >
            <SelectInput
              value={kondisiSesudah}
              onChange={(e) => setKondisiSesudah(e.target.value as ItemCondition | "")}
            >
              <option value="">— Tidak diubah —</option>
              {OPSI_KONDISI.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>

        {error && (
          <p role="alert" className="m-0 text-[12.5px] text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
