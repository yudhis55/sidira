"use client";

import { cn } from "@/lib/utils";
import type { IntervalUnit } from "@/types/database";

export interface IntervalValue {
  n: number;
  unit: IntervalUnit;
}

export interface IntervalPreset extends IntervalValue {
  label: string;
}

/** Pintasan interval umum; input angka + satuan tetap bebas di bawahnya. */
export const INTERVAL_PRESETS: IntervalPreset[] = [
  { label: "Harian", n: 1, unit: "hari" },
  { label: "Mingguan", n: 1, unit: "minggu" },
  { label: "Bulanan", n: 1, unit: "bulan" },
  { label: "Triwulan", n: 3, unit: "bulan" },
  { label: "Semesteran", n: 6, unit: "bulan" },
  { label: "Tahunan", n: 1, unit: "tahun" },
];

const UNITS: { value: IntervalUnit; label: string }[] = [
  { value: "hari", label: "Hari" },
  { value: "minggu", label: "Minggu" },
  { value: "bulan", label: "Bulan" },
  { value: "tahun", label: "Tahun" },
];

export function IntervalInput({
  value,
  onChange,
  presets = INTERVAL_PRESETS,
}: {
  value: IntervalValue;
  onChange: (v: IntervalValue) => void;
  presets?: IntervalPreset[];
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => {
          const active = p.n === value.n && p.unit === value.unit;
          return (
            <button
              key={p.label}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ n: p.n, unit: p.unit })}
              className={cn(
                "h-7 rounded-full border px-2.5 text-[11.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35",
                active
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-border bg-surface text-text-2 hover:bg-surface-muted"
              )}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={1000}
          aria-label="Angka interval"
          value={value.n === 0 ? "" : value.n}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "") {
              onChange({ ...value, n: 0 });
              return;
            }
            const n = Number(raw);
            onChange({ ...value, n: Number.isFinite(n) ? Math.trunc(n) : 0 });
          }}
          onBlur={(e) => {
            const n = Number(e.target.value);
            if (!Number.isFinite(n) || n < 1) onChange({ ...value, n: 1 });
          }}
          className="h-9 w-24 rounded-sm border border-border bg-surface px-3 text-[13px] font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-ring/35"
        />
        <select
          aria-label="Satuan interval"
          value={value.unit}
          onChange={(e) => onChange({ ...value, unit: e.target.value as IntervalUnit })}
          className="h-9 rounded-sm border border-border bg-surface px-2.5 text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-ring/35"
        >
          {UNITS.map((u) => (
            <option key={u.value} value={u.value}>
              {u.label}
            </option>
          ))}
        </select>
        <span className="text-[12px] text-text-3">sekali</span>
      </div>
    </div>
  );
}
