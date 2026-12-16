"use client";

/**
 * Tombol cetak manual untuk halaman print (SBBK & Pakta).
 *
 * Sengaja TIDAK memicu window.print() otomatis saat mount: dialog cetak yang
 * muncul sendiri memblokir halaman dan tidak memberi kesempatan meninjau
 * dokumen lebih dulu.
 */
export function PrintTrigger() {
  return (
    <div className="print:hidden flex justify-center pb-4">
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-2 border border-black px-4 py-2 text-sm hover:bg-neutral-100"
      >
        <span aria-hidden>🖨️</span>
        Cetak / Simpan PDF
      </button>
    </div>
  );
}
