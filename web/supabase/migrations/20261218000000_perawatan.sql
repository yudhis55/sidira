-- ══════════════════════════════════════════════════════════════════════
-- Migrasi: Perawatan barang (Maintenance & Kalibrasi)
-- ══════════════════════════════════════════════════════════════════════
-- CARA PAKAI: Supabase Dashboard → SQL Editor → tempel → Run.
--
-- EFEK:
--   - `maintenance_jadwal`: jadwal perawatan per barang (opsional — barang
--     tanpa baris di sini berarti "tidak berjadwal"). Interval fleksibel
--     dalam hari / minggu / bulan / tahun.
--   - `maintenance_log`: riwayat perawatan (rutin/perbaikan, uraian, petugas,
--     kondisi sebelum → sesudah). Bila `kondisi_sesudah` diisi, kolom
--     `items.condition` ikut diperbarui. Log baru menggeser `next_due`
--     berdasarkan tanggal log terbaru.
--   - `kalibrasi_jadwal`: barang yang DITANDAI untuk kalibrasi (adanya baris
--     = ditandai), masa berlaku + tanggal kedaluwarsa berikutnya.
--   - `kalibrasi_log`: riwayat kalibrasi mandiri (lembaga, no. sertifikat
--     opsional, hasil lulus/tidak lulus, keterangan, petugas). Log baru
--     memperbarui `terakhir_kalibrasi` & `next_due`.
--   - Semua penulisan lewat RPC SECURITY DEFINER (role admin/editor),
--     hanya SELECT langsung yang terbuka untuk user login.
--
-- Kalibrasi dan Maintenance dipisah tabelnya tetapi berbagi pola jadwal
-- yang sama (interval_n + interval_unit, next_due) agar mesin pengingat
-- WhatsApp nanti bisa membaca keduanya.
--
-- IDEMPOTEN: aman dijalankan berulang.
-- ══════════════════════════════════════════════════════════════════════

-- ── Helper: tanggal + N satuan (bulan/tahun jatuh ke akhir bulan) ─────
CREATE OR REPLACE FUNCTION public.tambah_interval(p_tgl DATE, p_n INTEGER, p_unit TEXT)
RETURNS DATE
LANGUAGE sql IMMUTABLE
AS $$
  SELECT (CASE p_unit
    WHEN 'hari'   THEN p_tgl + p_n
    WHEN 'minggu' THEN p_tgl + (p_n * 7)
    WHEN 'bulan'  THEN p_tgl + make_interval(months => p_n)
    WHEN 'tahun'  THEN p_tgl + make_interval(years => p_n)
    ELSE NULL
  END)::date
$$;

CREATE OR REPLACE FUNCTION public.validasi_interval(p_n INTEGER, p_unit TEXT)
RETURNS VOID
LANGUAGE plpgsql IMMUTABLE
AS $$
BEGIN
  IF p_n IS NULL OR p_n < 1 OR p_n > 1000 THEN
    RAISE EXCEPTION 'Interval harus antara 1 dan 1000' USING ERRCODE = '22023';
  END IF;
  IF p_unit NOT IN ('hari', 'minggu', 'bulan', 'tahun') THEN
    RAISE EXCEPTION 'Satuan interval tidak dikenal' USING ERRCODE = '22023';
  END IF;
END
$$;

-- ── Tabel ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.maintenance_jadwal (
  item_id BIGINT PRIMARY KEY REFERENCES public.items(id) ON DELETE CASCADE,
  interval_n INTEGER NOT NULL CHECK (interval_n >= 1),
  interval_unit TEXT NOT NULL CHECK (interval_unit IN ('hari', 'minggu', 'bulan', 'tahun')),
  next_due DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_maintenance_jadwal_next_due ON public.maintenance_jadwal(next_due);

CREATE TABLE IF NOT EXISTS public.maintenance_log (
  id BIGSERIAL PRIMARY KEY,
  item_id BIGINT NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  jenis TEXT NOT NULL DEFAULT 'rutin' CHECK (jenis IN ('rutin', 'perbaikan')),
  uraian TEXT,
  petugas TEXT,
  kondisi_sebelum TEXT CHECK (kondisi_sebelum IN ('baik', 'rr', 'rb', 'ta')),
  kondisi_sesudah TEXT CHECK (kondisi_sesudah IN ('baik', 'rr', 'rb', 'ta')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_maintenance_log_item ON public.maintenance_log(item_id, tanggal DESC);

CREATE TABLE IF NOT EXISTS public.kalibrasi_jadwal (
  item_id BIGINT PRIMARY KEY REFERENCES public.items(id) ON DELETE CASCADE,
  interval_n INTEGER NOT NULL CHECK (interval_n >= 1),
  interval_unit TEXT NOT NULL DEFAULT 'bulan' CHECK (interval_unit IN ('hari', 'minggu', 'bulan', 'tahun')),
  terakhir_kalibrasi DATE,
  next_due DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kalibrasi_jadwal_next_due ON public.kalibrasi_jadwal(next_due);

CREATE TABLE IF NOT EXISTS public.kalibrasi_log (
  id BIGSERIAL PRIMARY KEY,
  item_id BIGINT NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  lembaga TEXT,
  no_sertifikat TEXT,
  hasil TEXT NOT NULL DEFAULT 'lulus' CHECK (hasil IN ('lulus', 'tidak_lulus')),
  keterangan TEXT,
  petugas TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kalibrasi_log_item ON public.kalibrasi_log(item_id, tanggal DESC);

-- ── RLS: baca untuk user login, tulis hanya admin/editor ──────────────
ALTER TABLE public.maintenance_jadwal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kalibrasi_jadwal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kalibrasi_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS maintenance_jadwal_select ON public.maintenance_jadwal;
CREATE POLICY maintenance_jadwal_select ON public.maintenance_jadwal
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS maintenance_jadwal_write ON public.maintenance_jadwal;
CREATE POLICY maintenance_jadwal_write ON public.maintenance_jadwal
  FOR ALL TO authenticated
  USING (public.user_role() IN ('admin', 'editor'))
  WITH CHECK (public.user_role() IN ('admin', 'editor'));

DROP POLICY IF EXISTS maintenance_log_select ON public.maintenance_log;
CREATE POLICY maintenance_log_select ON public.maintenance_log
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS maintenance_log_write ON public.maintenance_log;
CREATE POLICY maintenance_log_write ON public.maintenance_log
  FOR ALL TO authenticated
  USING (public.user_role() IN ('admin', 'editor'))
  WITH CHECK (public.user_role() IN ('admin', 'editor'));

DROP POLICY IF EXISTS kalibrasi_jadwal_select ON public.kalibrasi_jadwal;
CREATE POLICY kalibrasi_jadwal_select ON public.kalibrasi_jadwal
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS kalibrasi_jadwal_write ON public.kalibrasi_jadwal;
CREATE POLICY kalibrasi_jadwal_write ON public.kalibrasi_jadwal
  FOR ALL TO authenticated
  USING (public.user_role() IN ('admin', 'editor'))
  WITH CHECK (public.user_role() IN ('admin', 'editor'));

DROP POLICY IF EXISTS kalibrasi_log_select ON public.kalibrasi_log;
CREATE POLICY kalibrasi_log_select ON public.kalibrasi_log
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS kalibrasi_log_write ON public.kalibrasi_log;
CREATE POLICY kalibrasi_log_write ON public.kalibrasi_log
  FOR ALL TO authenticated
  USING (public.user_role() IN ('admin', 'editor'))
  WITH CHECK (public.user_role() IN ('admin', 'editor'));

-- ── RPC Maintenance ────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.simpan_jadwal_maintenance(
  p_item_id BIGINT,
  p_interval_n INTEGER,
  p_interval_unit TEXT
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_last DATE;
  v_base DATE;
  v_next DATE;
BEGIN
  IF coalesce(public.user_role(), '') NOT IN ('admin', 'editor') THEN
    RAISE EXCEPTION 'Tidak punya akses untuk mengubah jadwal maintenance' USING ERRCODE = '42501';
  END IF;
  PERFORM public.validasi_interval(p_interval_n, p_interval_unit);

  IF NOT EXISTS (SELECT 1 FROM public.items WHERE id = p_item_id) THEN
    RAISE EXCEPTION 'Barang tidak ditemukan' USING ERRCODE = '22023';
  END IF;

  SELECT max(tanggal) INTO v_last FROM public.maintenance_log WHERE item_id = p_item_id;
  v_base := coalesce(v_last, CURRENT_DATE);
  v_next := public.tambah_interval(v_base, p_interval_n, p_interval_unit);

  INSERT INTO public.maintenance_jadwal (item_id, interval_n, interval_unit, next_due)
  VALUES (p_item_id, p_interval_n, p_interval_unit, v_next)
  ON CONFLICT (item_id) DO UPDATE SET
    interval_n = EXCLUDED.interval_n,
    interval_unit = EXCLUDED.interval_unit,
    next_due = EXCLUDED.next_due,
    updated_at = NOW();

  RETURN jsonb_build_object('item_id', p_item_id, 'next_due', v_next);
END
$$;

CREATE OR REPLACE FUNCTION public.hapus_jadwal_maintenance(p_item_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF coalesce(public.user_role(), '') NOT IN ('admin', 'editor') THEN
    RAISE EXCEPTION 'Tidak punya akses untuk menghapus jadwal maintenance' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.maintenance_jadwal WHERE item_id = p_item_id;
END
$$;

CREATE OR REPLACE FUNCTION public.catat_maintenance(
  p_item_id BIGINT,
  p_tanggal DATE,
  p_jenis TEXT,
  p_uraian TEXT,
  p_petugas TEXT,
  p_kondisi_sebelum TEXT,
  p_kondisi_sesudah TEXT
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id   BIGINT;
  v_tgl  DATE := coalesce(p_tanggal, CURRENT_DATE);
  v_jenis TEXT := coalesce(NULLIF(btrim(coalesce(p_jenis, '')), ''), 'rutin');
  v_sebelum TEXT := NULLIF(btrim(coalesce(p_kondisi_sebelum, '')), '');
  v_sesudah TEXT := NULLIF(btrim(coalesce(p_kondisi_sesudah, '')), '');
  v_last DATE;
  v_next DATE;
BEGIN
  IF coalesce(public.user_role(), '') NOT IN ('admin', 'editor') THEN
    RAISE EXCEPTION 'Tidak punya akses untuk mencatat maintenance' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.items WHERE id = p_item_id) THEN
    RAISE EXCEPTION 'Barang tidak ditemukan' USING ERRCODE = '22023';
  END IF;
  IF v_jenis NOT IN ('rutin', 'perbaikan') THEN
    RAISE EXCEPTION 'Jenis maintenance tidak dikenal' USING ERRCODE = '22023';
  END IF;
  IF v_sebelum IS NOT NULL AND v_sebelum NOT IN ('baik', 'rr', 'rb', 'ta') THEN
    RAISE EXCEPTION 'Kondisi sebelum tidak dikenal' USING ERRCODE = '22023';
  END IF;
  IF v_sesudah IS NOT NULL AND v_sesudah NOT IN ('baik', 'rr', 'rb', 'ta') THEN
    RAISE EXCEPTION 'Kondisi sesudah tidak dikenal' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.maintenance_log
    (item_id, tanggal, jenis, uraian, petugas, kondisi_sebelum, kondisi_sesudah, created_by)
  VALUES
    (p_item_id, v_tgl, v_jenis,
     NULLIF(btrim(coalesce(p_uraian, '')), ''),
     NULLIF(btrim(coalesce(p_petugas, '')), ''),
     v_sebelum, v_sesudah, auth.uid())
  RETURNING id INTO v_id;

  IF v_sesudah IS NOT NULL THEN
    UPDATE public.items
       SET condition = v_sesudah, updated_at = NOW()
     WHERE id = p_item_id;
  END IF;

  SELECT max(tanggal) INTO v_last FROM public.maintenance_log WHERE item_id = p_item_id;
  UPDATE public.maintenance_jadwal
     SET next_due = public.tambah_interval(v_last, interval_n, interval_unit),
         updated_at = NOW()
   WHERE item_id = p_item_id
   RETURNING next_due INTO v_next;

  RETURN jsonb_build_object('id', v_id, 'next_due', v_next);
END
$$;

CREATE OR REPLACE FUNCTION public.hapus_maintenance_log(p_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_item BIGINT;
  v_last DATE;
BEGIN
  IF coalesce(public.user_role(), '') NOT IN ('admin', 'editor') THEN
    RAISE EXCEPTION 'Tidak punya akses untuk menghapus catatan maintenance' USING ERRCODE = '42501';
  END IF;

  SELECT item_id INTO v_item FROM public.maintenance_log WHERE id = p_id;
  IF v_item IS NULL THEN
    RAISE EXCEPTION 'Catatan maintenance tidak ditemukan' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.maintenance_log WHERE id = p_id;

  SELECT max(tanggal) INTO v_last FROM public.maintenance_log WHERE item_id = v_item;
  IF v_last IS NOT NULL THEN
    UPDATE public.maintenance_jadwal
       SET next_due = public.tambah_interval(v_last, interval_n, interval_unit),
           updated_at = NOW()
     WHERE item_id = v_item;
  END IF;
END
$$;

-- ── RPC Kalibrasi ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.tandai_kalibrasi(
  p_item_id BIGINT,
  p_interval_n INTEGER,
  p_interval_unit TEXT
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_last DATE;
  v_base DATE;
  v_next DATE;
BEGIN
  IF coalesce(public.user_role(), '') NOT IN ('admin', 'editor') THEN
    RAISE EXCEPTION 'Tidak punya akses untuk menandai kalibrasi' USING ERRCODE = '42501';
  END IF;
  PERFORM public.validasi_interval(p_interval_n, p_interval_unit);

  IF NOT EXISTS (SELECT 1 FROM public.items WHERE id = p_item_id) THEN
    RAISE EXCEPTION 'Barang tidak ditemukan' USING ERRCODE = '22023';
  END IF;

  SELECT max(tanggal) INTO v_last FROM public.kalibrasi_log WHERE item_id = p_item_id;
  v_base := coalesce(v_last, CURRENT_DATE);
  v_next := public.tambah_interval(v_base, p_interval_n, p_interval_unit);

  INSERT INTO public.kalibrasi_jadwal (item_id, interval_n, interval_unit, terakhir_kalibrasi, next_due)
  VALUES (p_item_id, p_interval_n, p_interval_unit, v_last, v_next)
  ON CONFLICT (item_id) DO UPDATE SET
    interval_n = EXCLUDED.interval_n,
    interval_unit = EXCLUDED.interval_unit,
    terakhir_kalibrasi = coalesce(EXCLUDED.terakhir_kalibrasi, public.kalibrasi_jadwal.terakhir_kalibrasi),
    next_due = EXCLUDED.next_due,
    updated_at = NOW();

  RETURN jsonb_build_object('item_id', p_item_id, 'next_due', v_next);
END
$$;

CREATE OR REPLACE FUNCTION public.ubah_kalibrasi_jadwal(
  p_item_id BIGINT,
  p_interval_n INTEGER,
  p_interval_unit TEXT
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_last DATE;
  v_base DATE;
  v_next DATE;
BEGIN
  IF coalesce(public.user_role(), '') NOT IN ('admin', 'editor') THEN
    RAISE EXCEPTION 'Tidak punya akses untuk mengubah jadwal kalibrasi' USING ERRCODE = '42501';
  END IF;
  PERFORM public.validasi_interval(p_interval_n, p_interval_unit);

  IF NOT EXISTS (SELECT 1 FROM public.kalibrasi_jadwal WHERE item_id = p_item_id) THEN
    RAISE EXCEPTION 'Barang belum ditandai untuk kalibrasi' USING ERRCODE = '22023';
  END IF;

  SELECT max(tanggal) INTO v_last FROM public.kalibrasi_log WHERE item_id = p_item_id;
  v_base := coalesce(v_last, CURRENT_DATE);
  v_next := public.tambah_interval(v_base, p_interval_n, p_interval_unit);

  UPDATE public.kalibrasi_jadwal
     SET interval_n = p_interval_n,
         interval_unit = p_interval_unit,
         terakhir_kalibrasi = coalesce(v_last, terakhir_kalibrasi),
         next_due = v_next,
         updated_at = NOW()
   WHERE item_id = p_item_id;

  RETURN jsonb_build_object('item_id', p_item_id, 'next_due', v_next);
END
$$;

CREATE OR REPLACE FUNCTION public.hapus_kalibrasi(p_item_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF coalesce(public.user_role(), '') NOT IN ('admin', 'editor') THEN
    RAISE EXCEPTION 'Tidak punya akses untuk menghapus tanda kalibrasi' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.kalibrasi_jadwal WHERE item_id = p_item_id;
END
$$;

CREATE OR REPLACE FUNCTION public.catat_kalibrasi(
  p_item_id BIGINT,
  p_tanggal DATE,
  p_lembaga TEXT,
  p_no_sertifikat TEXT,
  p_hasil TEXT,
  p_keterangan TEXT,
  p_petugas TEXT
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id BIGINT;
  v_tgl DATE := coalesce(p_tanggal, CURRENT_DATE);
  v_hasil TEXT := coalesce(NULLIF(btrim(coalesce(p_hasil, '')), ''), 'lulus');
  v_last DATE;
  v_next DATE;
BEGIN
  IF coalesce(public.user_role(), '') NOT IN ('admin', 'editor') THEN
    RAISE EXCEPTION 'Tidak punya akses untuk mencatat kalibrasi' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.items WHERE id = p_item_id) THEN
    RAISE EXCEPTION 'Barang tidak ditemukan' USING ERRCODE = '22023';
  END IF;
  IF v_hasil NOT IN ('lulus', 'tidak_lulus') THEN
    RAISE EXCEPTION 'Hasil kalibrasi tidak dikenal' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.kalibrasi_log
    (item_id, tanggal, lembaga, no_sertifikat, hasil, keterangan, petugas, created_by)
  VALUES
    (p_item_id, v_tgl,
     NULLIF(btrim(coalesce(p_lembaga, '')), ''),
     NULLIF(btrim(coalesce(p_no_sertifikat, '')), ''),
     v_hasil,
     NULLIF(btrim(coalesce(p_keterangan, '')), ''),
     NULLIF(btrim(coalesce(p_petugas, '')), ''),
     auth.uid())
  RETURNING id INTO v_id;

  SELECT max(tanggal) INTO v_last FROM public.kalibrasi_log WHERE item_id = p_item_id;
  UPDATE public.kalibrasi_jadwal
     SET terakhir_kalibrasi = v_last,
         next_due = public.tambah_interval(v_last, interval_n, interval_unit),
         updated_at = NOW()
   WHERE item_id = p_item_id
   RETURNING next_due INTO v_next;

  RETURN jsonb_build_object('id', v_id, 'next_due', v_next);
END
$$;

CREATE OR REPLACE FUNCTION public.hapus_kalibrasi_log(p_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_item BIGINT;
  v_last DATE;
BEGIN
  IF coalesce(public.user_role(), '') NOT IN ('admin', 'editor') THEN
    RAISE EXCEPTION 'Tidak punya akses untuk menghapus catatan kalibrasi' USING ERRCODE = '42501';
  END IF;

  SELECT item_id INTO v_item FROM public.kalibrasi_log WHERE id = p_id;
  IF v_item IS NULL THEN
    RAISE EXCEPTION 'Catatan kalibrasi tidak ditemukan' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.kalibrasi_log WHERE id = p_id;

  SELECT max(tanggal) INTO v_last FROM public.kalibrasi_log WHERE item_id = v_item;
  UPDATE public.kalibrasi_jadwal k
     SET terakhir_kalibrasi = v_last,
         next_due = CASE
           WHEN v_last IS NOT NULL
             THEN public.tambah_interval(v_last, k.interval_n, k.interval_unit)
           ELSE k.next_due
         END,
         updated_at = NOW()
   WHERE k.item_id = v_item;
END
$$;
