-- ══════════════════════════════════════════════════════════════════════
-- Migrasi: BHP per ruangan (stok barang habis pakai)
-- ══════════════════════════════════════════════════════════════════════
-- CARA PAKAI: Supabase Dashboard → SQL Editor → tempel → Run.
--
-- EFEK:
--   - Tabel `room_bhp`: jumlah & terpakai per (ruangan, barang katalog).
--   - Stok bertambah OTOMATIS saat pengajuan berstatus `diserahkan`
--     (sebesar `jumlah_disetujui`), lewat fungsi `serahkan_pengajuan`.
--   - `terpakai` diubah manual oleh admin/editor; `terpakai_diubah_at`
--     mencatat kapan terakhir diubah.
--   - Tidak ada policy INSERT/DELETE untuk user: penambahan stok hanya
--     lewat RPC `serahkan_pengajuan` (SECURITY DEFINER).
--
-- IDEMPOTEN: aman dijalankan berulang.
-- ══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.room_bhp (
  id BIGSERIAL PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  barang_id BIGINT NOT NULL REFERENCES public.barang(id) ON DELETE CASCADE,
  jumlah INTEGER NOT NULL DEFAULT 0 CHECK (jumlah >= 0),
  terpakai INTEGER NOT NULL DEFAULT 0 CHECK (terpakai >= 0),
  terpakai_diubah_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (room_id, barang_id)
);

CREATE INDEX IF NOT EXISTS idx_room_bhp_room ON public.room_bhp(room_id);
CREATE INDEX IF NOT EXISTS idx_room_bhp_barang ON public.room_bhp(barang_id);

ALTER TABLE public.room_bhp ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS room_bhp_select ON public.room_bhp;
CREATE POLICY room_bhp_select ON public.room_bhp
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS room_bhp_update ON public.room_bhp;
CREATE POLICY room_bhp_update ON public.room_bhp
  FOR UPDATE TO authenticated
  USING (public.user_role() IN ('admin', 'editor'))
  WITH CHECK (public.user_role() IN ('admin', 'editor'));

-- ── Perbarui RPC serahkan_pengajuan: tambah stok BHP ruangan ──────────
CREATE OR REPLACE FUNCTION public.serahkan_pengajuan(p_id BIGINT, p_diterima_oleh TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_status   TEXT;
  v_actor    TEXT := public.marketplace_actor();
  v_penerima TEXT := btrim(coalesce(p_diterima_oleh, ''));
BEGIN
  IF coalesce(public.user_role(), '') <> 'admin' THEN
    RAISE EXCEPTION 'Hanya admin yang boleh menyerahkan barang' USING ERRCODE = '42501';
  END IF;
  IF v_penerima = '' THEN
    RAISE EXCEPTION 'Nama penerima wajib diisi' USING ERRCODE = '22023';
  END IF;

  SELECT status INTO v_status FROM public.pengajuan WHERE id = p_id FOR UPDATE;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Pengajuan tidak ditemukan' USING ERRCODE = '22023';
  END IF;
  IF v_status NOT IN ('disetujui', 'disetujui_sebagian') THEN
    RAISE EXCEPTION 'Pengajuan belum disetujui' USING ERRCODE = '22023';
  END IF;

  UPDATE public.pengajuan
     SET status = 'diserahkan',
         diserahkan_at = NOW(),
         diterima_oleh = v_penerima
   WHERE id = p_id;

  INSERT INTO public.log_status_pengajuan (pengajuan_id, status_lama, status_baru, catatan, user_nama)
  VALUES (p_id, v_status, 'diserahkan', 'Diterima oleh ' || v_penerima, v_actor);

  -- Tambahkan barang ke stok BHP ruangan sebesar jumlah yang disetujui.
  INSERT INTO public.room_bhp (room_id, barang_id, jumlah)
  SELECT pg.room_id, pi.barang_id, pi.jumlah_disetujui
    FROM public.pengajuan_item pi
    JOIN public.pengajuan pg ON pg.id = pi.pengajuan_id
   WHERE pi.pengajuan_id = p_id
     AND pi.barang_id IS NOT NULL
     AND pi.jumlah_disetujui > 0
  ON CONFLICT (room_id, barang_id) DO UPDATE
     SET jumlah = room_bhp.jumlah + EXCLUDED.jumlah,
         updated_at = NOW();

  RETURN jsonb_build_object('status', 'diserahkan');
END;
$$;

-- Verifikasi:
--   SELECT * FROM public.room_bhp;
--   SELECT proname FROM pg_proc WHERE proname = 'serahkan_pengajuan';
--
-- BACKFILL SATU KALI (hanya untuk data lama yang sudah berstatus
-- `diserahkan` SEBELUM migrasi ini; jangan dijalankan berulang karena
-- akan menambah jumlah dua kali):
--   INSERT INTO public.room_bhp (room_id, barang_id, jumlah)
--   SELECT p.room_id, pi.barang_id, SUM(pi.jumlah_disetujui)
--     FROM public.pengajuan p
--     JOIN public.pengajuan_item pi ON pi.pengajuan_id = p.id
--    WHERE p.status = 'diserahkan'
--      AND pi.barang_id IS NOT NULL
--      AND pi.jumlah_disetujui > 0
--    GROUP BY p.room_id, pi.barang_id
--   ON CONFLICT (room_id, barang_id) DO UPDATE
--      SET jumlah = room_bhp.jumlah + EXCLUDED.jumlah,
--          updated_at = NOW();
