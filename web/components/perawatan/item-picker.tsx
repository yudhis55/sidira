"use client";

import { useMemo, useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { KATEGORI_LABEL } from "@/lib/perawatan-format";
import type { ItemRingkas } from "@/lib/perawatan-types";

/**
 * Pemilih barang lintas ruangan: kotak cari + daftar hasil (maks. 40).
 * Setelah dipilih, tampil kartu barang terpilih dengan tombol "Ganti".
 */
export function ItemPicker({
  items,
  value,
  onChange,
  excludeIds,
  placeholder = "Cari nama barang, ruangan, atau merek…",
  disabled = false,
  lockMessage,
}: {
  items: ItemRingkas[];
  value: number | null;
  onChange: (id: number | null) => void;
  excludeIds?: number[];
  placeholder?: string;
  disabled?: boolean;
  lockMessage?: string;
}) {
  const [query, setQuery] = useState("");
  const excluded = useMemo(() => new Set(excludeIds ?? []), [excludeIds]);
  const selected = value != null ? items.find((i) => i.id === value) ?? null : null;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = items.filter((i) => !excluded.has(i.id));
    if (!q) return pool.slice(0, 40);
    return pool
      .filter((i) =>
        `${i.name} ${i.room_name} ${i.merk ?? ""} ${i.type ?? ""}`.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [items, query, excluded]);

  if (selected) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-sm border border-border bg-surface-subtle px-3 py-2">
        <div className="min-w-0">
          <p className="m-0 truncate text-[13px] font-semibold text-foreground">{selected.name}</p>
          <p className="m-0 mt-0.5 truncate text-[11.5px] text-text-3">
            {selected.room_name} · {KATEGORI_LABEL[selected.category] ?? selected.category}
          </p>
          {lockMessage && (
            <p className="m-0 mt-1 text-[11px] text-text-3">{lockMessage}</p>
          )}
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="shrink-0 rounded-sm border border-border bg-surface px-2 py-1 text-[11.5px] font-semibold text-text-2 transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
          >
            Ganti
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <MagnifyingGlass
          size={14}
          aria-hidden
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-3"
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          aria-label="Cari barang"
          className="h-9 w-full rounded-sm border border-border bg-surface pl-8 pr-3 text-[13px] text-foreground placeholder:text-text-3 focus:outline-none focus:ring-2 focus:ring-ring/35 disabled:bg-surface-subtle"
        />
      </div>
      <div
        role="listbox"
        aria-label="Daftar barang"
        className="max-h-52 overflow-y-auto rounded-sm border border-border bg-surface"
      >
        {results.length === 0 ? (
          <p className="m-0 px-3 py-4 text-center text-[12.5px] text-text-3">
            Tidak ada barang yang cocok.
          </p>
        ) : (
          results.map((it) => (
            <button
              key={it.id}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => {
                onChange(it.id);
                setQuery("");
              }}
              className="flex w-full items-center justify-between gap-3 border-b border-border px-3 py-2 text-left transition-colors last:border-b-0 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
            >
              <span className="min-w-0">
                <span className="block truncate text-[12.5px] font-medium text-foreground">
                  {it.name}
                </span>
                <span className="block truncate text-[11px] text-text-3">
                  {it.room_name} · {KATEGORI_LABEL[it.category] ?? it.category}
                </span>
              </span>
              {it.merk && (
                <span className="shrink-0 text-[11px] text-text-3">{it.merk}</span>
              )}
            </button>
          ))
        )}
      </div>
      <p className="m-0 text-[11px] text-text-3">
        {query.trim()
          ? `${results.length} barang cocok dengan pencarian.`
          : `Menampilkan ${results.length} dari ${Math.max(0, items.length - excluded.size)} barang. Ketik untuk mencari.`}
      </p>
    </div>
  );
}
