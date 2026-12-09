-- =============================================================================
-- Migration 003: Tambah dukungan gambar untuk setiap opsi pilihan ganda (A-E)
-- =============================================================================

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS option_a_image_url text NULL,
  ADD COLUMN IF NOT EXISTS option_b_image_url text NULL,
  ADD COLUMN IF NOT EXISTS option_c_image_url text NULL,
  ADD COLUMN IF NOT EXISTS option_d_image_url text NULL,
  ADD COLUMN IF NOT EXISTS option_e_image_url text NULL;

-- Pastikan opsi A-D tetap valid jika teks dikosongkan karena hanya memakai gambar
ALTER TABLE public.questions
  ALTER COLUMN option_a SET DEFAULT '',
  ALTER COLUMN option_b SET DEFAULT '',
  ALTER COLUMN option_c SET DEFAULT '',
  ALTER COLUMN option_d SET DEFAULT '';
