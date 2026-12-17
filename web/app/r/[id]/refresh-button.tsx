"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowsClockwise } from "@phosphor-icons/react";

/**
 * Tombol muat-ulang data halaman publik. Server component di atasnya
 * di-render ulang (force-dynamic) sehingga angka + "terakhir diperbarui"
 * ikut segar. Khusus anon: tidak ada tulis ke DB, hanya baca ulang.
 */
export function RefreshButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        router.refresh();
        // refresh() async tanpa promise: lepas disable setelah jeda singkat.
        window.setTimeout(() => setBusy(false), 1500);
      }}
      className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border bg-surface px-3 text-[12px] font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35 disabled:opacity-60"
    >
      <ArrowsClockwise
        size={14}
        weight="bold"
        aria-hidden
        className={busy ? "animate-spin" : undefined}
      />
      {busy ? "Memperbarui…" : "Perbarui"}
    </button>
  );
}
