"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "@phosphor-icons/react";
import { QRCodeSVG } from "qrcode.react";
import { useIsClient } from "@/lib/use-is-client";

export interface QrBarangItem {
  id: number;
  nama: string;
  kategori: string;
  kode: string;
  roomName: string;
}

const QR_SIZE = 116;

const KATEGORI_LABEL: Record<string, string> = {
  alkes: "Alkes",
  meubelair: "Meubelair",
  elektronik: "Elektronik",
  lainnya: "Lainnya",
};

export function QrBarangPrint({
  items,
  scopeLabel,
}: {
  items: QrBarangItem[];
  scopeLabel: string;
}) {
  const isClient = useIsClient();
  const baseUrl = isClient
    ? process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
    : "";

  return (
    <div className="min-h-screen bg-background">
      <style>{`@page { size: A4; margin: 10mm; }`}</style>

      {/* Toolbar layar — disembunyikan saat cetak */}
      <div className="sticky top-0 z-10 border-b border-border bg-surface print:hidden">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-2 px-4 py-3">
          <Link
            href="/inventaris"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-border bg-surface px-4 text-[13px] font-semibold text-foreground transition-colors duration-150 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
          >
            <ArrowLeft size={15} aria-hidden className="text-text-3" />
            Kembali
          </Link>
          <h1 className="ml-1 text-[15px] font-semibold text-foreground">
            Cetak QR Barang
            <span className="ml-1.5 font-mono text-[13px] tabular-nums text-text-3">
              ({items.length})
            </span>
          </h1>
          <span className="hidden text-[12px] text-text-3 sm:inline">
            · {scopeLabel}
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="ml-auto inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-4 text-[13px] font-semibold text-primary-foreground transition-colors duration-150 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
          >
            <Printer size={15} aria-hidden />
            Cetak Semua
          </button>
        </div>
      </div>

      <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 print:max-w-none print:p-0">
        <p className="mb-4 text-center text-[13px] text-text-3 print:hidden">
          Tempelkan label pada barangnya. Pindai QR untuk membuka detail barang
          (halaman publik).
        </p>

        {items.length === 0 ? (
          <div className="rounded-md border border-dashed border-border bg-surface px-6 py-14 text-center text-[13px] text-text-3">
            Tidak ada barang pada cakupan ini.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3 print:gap-2">
            {items.map((item) => {
              const qrValue = baseUrl ? `${baseUrl}/b/${item.id}` : "";
              return (
                <div
                  key={item.id}
                  className="break-inside-avoid flex flex-col items-center gap-1.5 rounded-md border border-neutral-900 bg-white p-3 text-center"
                >
                  {qrValue ? (
                    <QRCodeSVG
                      value={qrValue}
                      size={QR_SIZE}
                      level="Q"
                      bgColor="#ffffff"
                      fgColor="#000000"
                    />
                  ) : (
                    <div
                      aria-hidden
                      style={{ width: QR_SIZE, height: QR_SIZE }}
                      className="animate-pulse rounded bg-neutral-100"
                    />
                  )}

                  <p className="line-clamp-2 text-[10.5px] font-semibold leading-tight text-neutral-900">
                    {item.nama}
                  </p>
                  <p className="text-[9.5px] text-neutral-600">
                    {item.roomName}
                    {item.kode ? ` · ${item.kode}` : ""}
                  </p>
                  <p className="text-[8.5px] uppercase tracking-wider text-neutral-400">
                    {KATEGORI_LABEL[item.kategori] ?? item.kategori}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
