-- ══════════════════════════════════════════════════════════════════════
-- Migrasi: detail barang publik untuk QR per barang (/b/<id>)
-- ══════════════════════════════════════════════════════════════════════
-- CARA PAKAI: Supabase Dashboard → SQL Editor → tempel → Run.
--
-- EFEK:
--   - Fungsi `item_publik(id)` mengembalikan detail satu barang:
--     identitas, klasifikasi, kondisi, ruangan, dan ceklist terakhir.
--   - Dipakai halaman publik /b/<id>; anon tidak diberi akses langsung
--     ke tabel `checklist` — fungsi ini hanya mengeluarkan kolom aman.
--
-- IDEMPOTEN: aman dijalankan berulang.
-- ══════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.item_publik(p_id BIGINT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', i.id,
    'nama', i.name,
    'kategori', i.category,
    'kondisi', i.condition,
    'jumlah', i.quantity,
    'satuan', i.unit,
    'merk', i.merk,
    'tipe', i.type,
    'tahun', i.year,
    'noreg', i.noreg,
    'kode_barang', i.kode_barang,
    'no_seri', i.no_seri,
    'bahan', i.bahan,
    'spesifikasi', i.spec,
    'catatan', i.notes,
    'ruangan', CASE
      WHEN r.id IS NULL THEN NULL
      ELSE jsonb_build_object('id', r.id, 'name', r.name, 'icon', r.icon)
    END,
    'ceklist_terakhir', (
      SELECT jsonb_build_object(
        'tanggal', c.date_key,
        'kondisi', c.payload ->> 'status',
        'jenis_kerusakan', c.payload ->> 'jenis_kerusakan',
        'uraian_kerusakan', c.payload ->> 'uraian_kerusakan',
        'jenis_tindakan', c.payload ->> 'jenis_tindakan',
        'uraian_tindakan', c.payload ->> 'uraian_tindakan'
      )
      FROM public.checklist c
      WHERE c.item_id = i.id
         OR (
           c.item_id IS NULL
           AND c.room_id = i.room_id
           AND c.category = i.category
           AND c.item_index = i.index_in_room
         )
      ORDER BY c.date_key DESC
      LIMIT 1
    )
  )
  FROM public.items i
  LEFT JOIN public.rooms r ON r.id = i.room_id
  WHERE i.id = p_id;
$$;

REVOKE ALL ON FUNCTION public.item_publik(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.item_publik(BIGINT) TO anon, authenticated;

-- Verifikasi:
--   SELECT public.item_publik((SELECT id FROM public.items LIMIT 1));
