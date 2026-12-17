import { WidgetCard, WidgetEmpty, WidgetLink } from "./widget-card";
import { formatTanggal } from "@/lib/perawatan-format";
import type { PerawatanSummary } from "@/lib/perawatan-types";

/**
 * Ringkasan jatuh tempo perawatan: jumlah terlambat / segera untuk
 * Maintenance (ambang 7 hari) dan Kalibrasi (ambang 30 hari / H-30),
 * plus 5 barang dengan jatuh tempo terdekat.
 */
export function JatuhTempoPerawatan({ summary }: { summary: PerawatanSummary }) {
  const kosong =
    summary.mendatang.length === 0 &&
    summary.maintenanceTerlambat === 0 &&
    summary.maintenanceSegera === 0 &&
    summary.kalibrasiTerlambat === 0 &&
    summary.kalibrasiSegera === 0;

  return (
    <WidgetCard
      title="Jatuh Tempo Perawatan"
      action={<WidgetLink href="/maintenance" label="Maintenance" />}
    >
      {kosong ? (
        <WidgetEmpty message="Belum ada barang yang dijadwalkan maintenance atau ditandai untuk kalibrasi." />
      ) : (
        <div className="flex flex-1 flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-sm border border-border bg-surface-subtle px-3 py-2">
              <p className="m-0 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-text-3">
                Maintenance
              </p>
              <p className="m-0 mt-1 text-[11.5px] leading-snug text-text-2">
                <span className="font-mono text-[15px] font-semibold text-danger">
                  {summary.maintenanceTerlambat}
                </span>{" "}
                terlambat ·{" "}
                <span className="font-mono text-[15px] font-semibold text-warning">
                  {summary.maintenanceSegera}
                </span>{" "}
                ≤ 7 hari
              </p>
            </div>
            <div className="rounded-sm border border-border bg-surface-subtle px-3 py-2">
              <p className="m-0 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-text-3">
                Kalibrasi
              </p>
              <p className="m-0 mt-1 text-[11.5px] leading-snug text-text-2">
                <span className="font-mono text-[15px] font-semibold text-danger">
                  {summary.kalibrasiTerlambat}
                </span>{" "}
                terlambat ·{" "}
                <span className="font-mono text-[15px] font-semibold text-warning">
                  {summary.kalibrasiSegera}
                </span>{" "}
                ≤ 30 hari
              </p>
            </div>
          </div>

          {summary.mendatang.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {summary.mendatang.map((m) => (
                <li
                  key={`${m.jenis}-${m.item_id}`}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-medium text-foreground">
                      {m.nama}
                    </span>
                    <span className="block truncate text-[11px] text-text-3">
                      {m.room_name} · {m.jenis === "kalibrasi" ? "Kalibrasi" : "Maintenance"}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap text-[11.5px] font-semibold ${
                      m.sisa_hari < 0 ? "text-danger" : "text-text-2"
                    }`}
                  >
                    {formatTanggal(m.next_due)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-auto flex justify-end">
            <WidgetLink href="/kalibrasi" label="Buka kalibrasi" />
          </div>
        </div>
      )}
    </WidgetCard>
  );
}
