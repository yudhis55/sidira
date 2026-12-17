"use client";

import { useState } from "react";
import { Modal } from "@/components/gas/modal";
import { DangerButton, SecondaryButton } from "./ui";

/**
 * Dialog konfirmasi destruktif. `onConfirm` mengembalikan pesan error
 * (string) bila gagal, atau `null` bila sukses — dialog lalu menutup.
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Hapus",
  onClose,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  onClose: () => void;
  onConfirm: () => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setBusy(true);
    setError(null);
    const err = await onConfirm();
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    onClose();
  }

  return (
    <Modal
      open
      onClose={busy ? () => undefined : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <SecondaryButton onClick={onClose} disabled={busy}>
            Batal
          </SecondaryButton>
          <DangerButton onClick={handleConfirm} disabled={busy}>
            {busy ? "Memproses…" : confirmLabel}
          </DangerButton>
        </>
      }
    >
      <p className="m-0 text-[13px] leading-relaxed text-text-2">{message}</p>
      {error && (
        <p role="alert" className="m-0 mt-2 text-[12.5px] text-danger">
          {error}
        </p>
      )}
    </Modal>
  );
}
