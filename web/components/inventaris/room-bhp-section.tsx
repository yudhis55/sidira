"use client";

import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateBhpTerpakai } from "@/lib/auth/marketplace";
import type { RoomBhp } from "@/lib/marketplace-types";

const TH: CSSProperties = {
  padding: "8px 12px",
  fontSize: 11,
  fontWeight: 600,
  color: "var(--text-3)",
  textAlign: "left",
  whiteSpace: "nowrap",
  borderBottom: "1px solid var(--border)",
  background: "var(--surface-subtle)",
};

const TD: CSSProperties = {
  padding: "9px 12px",
  fontSize: 12.5,
  color: "var(--foreground)",
  borderBottom: "1px solid var(--border)",
  verticalAlign: "middle",
};

function fmtDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Seksi "Barang Habis Pakai (BHP)" di halaman ruangan.
 * Jumlah bertambah otomatis saat pengajuan diserahkan (lihat RPC
 * `serahkan_pengajuan`); `terpakai` diubah manual di sini.
 */
export function RoomBhpSection({ rows }: { rows: RoomBhp[] }) {
  const [collapsed, setCollapsed] = useState(false);
  const totalTerpakai = rows.reduce((sum, row) => sum + row.terpakai, 0);

  return (
    <div
      style={{
        borderRadius: "var(--radius-md)",
        border: "1px solid var(--border)",
        overflow: "hidden",
      }}
    >
      {/* ── Header ── */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          width: "100%",
          padding: "10px 16px",
          background: "var(--surface)",
          borderBottom: collapsed ? "none" : "1px solid var(--border)",
          border: "none",
          cursor: "pointer",
          textAlign: "left",
          fontFamily: "inherit",
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: "var(--teal)",
            flexShrink: 0,
          }}
          aria-hidden
        />
        <span
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: "var(--foreground)",
          }}
        >
          Barang Habis Pakai (BHP)
        </span>
        <span
          style={{
            fontSize: 11,
            color: "var(--text-3)",
            padding: "2px 8px",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--border)",
            background: "var(--surface)",
            fontWeight: 600,
            marginLeft: 4,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {rows.length} barang
        </span>
        <span
          style={{
            marginLeft: "auto",
            fontSize: 11,
            fontWeight: 600,
            padding: "2px 8px",
            borderRadius: "var(--radius-sm)",
            background: "var(--surface-muted)",
            color: "var(--text-3)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {totalTerpakai.toLocaleString("id-ID")} terpakai
        </span>
      </button>

      {/* ── Body ── */}
      {!collapsed && (
        rows.length === 0 ? (
          <div
            style={{
              padding: "26px 16px",
              textAlign: "center",
              fontSize: 12.5,
              color: "var(--text-3)",
              background: "var(--surface)",
            }}
          >
            Belum ada barang BHP di ruangan ini. Barang BHP bertambah otomatis
            setelah pengajuan dari katalog diserahkan ke ruangan.
          </div>
        ) : (
          <div style={{ overflowX: "auto", background: "var(--surface)" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}>
              <thead>
                <tr>
                  <th scope="col" style={TH}>Barang</th>
                  <th scope="col" style={{ ...TH, textAlign: "right" }}>Jumlah</th>
                  <th scope="col" style={{ ...TH, textAlign: "right" }}>Terpakai</th>
                  <th scope="col" style={{ ...TH, textAlign: "right" }}>Sisa</th>
                  <th scope="col" style={TH}>Terakhir diubah</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <BhpRow key={row.id} row={row} />
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}

function BhpRow({ row }: { row: RoomBhp }) {
  const router = useRouter();
  const [value, setValue] = useState(String(row.terpakai));
  const [lastServer, setLastServer] = useState(row.terpakai);
  const [busy, setBusy] = useState(false);

  // Sinkron ulang nilai input bila data server berubah (pola adjust during render).
  if (lastServer !== row.terpakai) {
    setLastServer(row.terpakai);
    setValue(String(row.terpakai));
  }

  const sisa = Math.max(0, row.jumlah - row.terpakai);

  async function commit() {
    if (value.trim() === String(row.terpakai)) return;
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || n > row.jumlah) {
      toast.error(`Terpakai harus antara 0 dan ${row.jumlah}`);
      setValue(String(row.terpakai));
      return;
    }

    setBusy(true);
    const result = await updateBhpTerpakai(row.id, Math.trunc(n));
    setBusy(false);
    if ("error" in result) {
      toast.error(result.error);
      setValue(String(row.terpakai));
      return;
    }
    toast.success("Pemakaian BHP diperbarui");
    router.refresh();
  }

  return (
    <tr>
      <td style={TD}>
        <div style={{ fontWeight: 600 }}>{row.nama}</div>
        {row.kode ? (
          <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
            {row.kode}
          </div>
        ) : null}
      </td>

      <td style={{ ...TD, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
        {row.jumlah.toLocaleString("id-ID")}
      </td>

      <td style={{ ...TD, textAlign: "right" }}>
        <input
          type="number"
          min={0}
          max={row.jumlah}
          value={value}
          disabled={busy}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          aria-label={`Terpakai ${row.nama}`}
          style={{
            width: 82,
            height: 30,
            padding: "0 8px",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--border)",
            background: "var(--surface)",
            color: "var(--foreground)",
            fontSize: 12.5,
            textAlign: "right",
            fontVariantNumeric: "tabular-nums",
            fontFamily: "inherit",
            outline: "none",
          }}
        />
      </td>

      <td
        style={{
          ...TD,
          textAlign: "right",
          fontVariantNumeric: "tabular-nums",
          fontWeight: 600,
          color: sisa === 0 ? "var(--danger)" : "var(--foreground)",
        }}
      >
        {sisa.toLocaleString("id-ID")}
      </td>

      <td style={{ ...TD, color: "var(--text-3)", fontSize: 11.5, whiteSpace: "nowrap" }}>
        {fmtDateTime(row.terpakai_diubah_at)}
      </td>
    </tr>
  );
}
