-- =============================================================================
-- KelasMateri - Initial Supabase Schema, RLS Policies, Functions & Storage
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Umum',
  package_type text NOT NULL DEFAULT 'simulasi' CHECK (package_type IN ('latihan', 'simulasi')),
  is_paid boolean NOT NULL DEFAULT false,
  price integer NOT NULL DEFAULT 0 CHECK (price >= 0),
  use_timer boolean NOT NULL DEFAULT true,
  duration_minutes integer NOT NULL DEFAULT 60 CHECK (duration_minutes >= 1),
  passing_grade integer NOT NULL DEFAULT 70 CHECK (passing_grade >= 0 AND passing_grade <= 100),
  access_duration_days integer NULL CHECK (access_duration_days IS NULL OR access_duration_days > 0),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  order_num integer NOT NULL DEFAULT 1,
  question_text text NOT NULL,
  image_url text NULL,
  option_a text NOT NULL,
  option_b text NOT NULL,
  option_c text NOT NULL,
  option_d text NOT NULL,
  option_e text NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_questions_package_order
  ON public.questions (package_id, order_num);

-- Kunci jawaban & pembahasan dipisah agar tidak bocor lewat Inspect Element / REST API saat ujian
CREATE TABLE IF NOT EXISTS public.question_answers (
  question_id uuid PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  correct_option text NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D', 'E')),
  explanation text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.user_package_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  is_unlocked boolean NOT NULL DEFAULT false,
  expires_at timestamptz NULL,
  updated_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, package_id)
);

CREATE INDEX IF NOT EXISTS idx_user_package_access_lookup
  ON public.user_package_access (user_id, package_id);

CREATE TABLE IF NOT EXISTS public.payment_proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  amount integer NOT NULL CHECK (amount >= 0),
  sender_name text NOT NULL,
  proof_image_url text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note text NULL,
  reviewed_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_proofs_user
  ON public.payment_proofs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_proofs_status
  ON public.payment_proofs (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.exam_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  score numeric(5, 2) NOT NULL DEFAULT 0,
  correct_count integer NOT NULL DEFAULT 0,
  total_questions integer NOT NULL DEFAULT 0,
  answers_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS idx_exam_attempts_user_pkg
  ON public.exam_attempts (user_id, package_id, started_at DESC);

CREATE TABLE IF NOT EXISTS public.payment_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  bank_name text NOT NULL DEFAULT 'Bank BRI',
  account_number text NOT NULL DEFAULT '663401036059531',
  account_holder text NOT NULL DEFAULT 'Arif Setiawan',
  ewallet_name text NULL DEFAULT 'DANA',
  ewallet_number text NULL DEFAULT '089632321244',
  ewallet_holder text NULL DEFAULT 'Arif Setiawan',
  qris_image_url text NULL,
  whatsapp_number text NOT NULL DEFAULT '6289632321244',
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.payment_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. HELPER FUNCTIONS & TRIGGERS
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_packages_updated_at ON public.packages;
CREATE TRIGGER trg_packages_updated_at
  BEFORE UPDATE ON public.packages
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payment_settings_updated_at ON public.payment_settings;
CREATE TRIGGER trg_payment_settings_updated_at
  BEFORE UPDATE ON public.payment_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_package_access(p_package_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.packages p
      WHERE p.id = p_package_id
        AND p.is_published = true
        AND (
          p.is_paid = false
          OR EXISTS (
            SELECT 1
            FROM public.user_package_access upa
            WHERE upa.package_id = p.id
              AND upa.user_id = auth.uid()
              AND upa.is_unlocked = true
              AND (upa.expires_at IS NULL OR upa.expires_at > now())
          )
        )
    );
$$;

CREATE OR REPLACE FUNCTION public.get_package_question_counts()
RETURNS TABLE (package_id uuid, question_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.package_id, COUNT(*)::bigint AS question_count
  FROM public.questions q
  INNER JOIN public.packages p ON p.id = q.package_id
  WHERE p.is_published = true OR public.is_admin()
  GROUP BY q.package_id;
$$;

-- Trigger otomatis membuat baris profiles saat user mendaftar via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    COALESCE(NEW.email, ''),
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Cegah user biasa menaikkan role dirinya sendiri menjadi admin
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can change user roles.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_role_escalation();

-- Sinkronkan role ke auth.users.raw_app_meta_data agar proxy bisa membaca role dari JWT
CREATE OR REPLACE FUNCTION public.sync_role_to_auth_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE auth.users
  SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', NEW.role)
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_role_to_auth_metadata ON public.profiles;
CREATE TRIGGER trg_sync_role_to_auth_metadata
  AFTER INSERT OR UPDATE OF role ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_role_to_auth_metadata();

-- RPC Atomik: Admin menyetujui bukti bayar & langsung membuka akses paket
CREATE OR REPLACE FUNCTION public.approve_payment_proof(
  p_proof_id uuid,
  p_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_proof public.payment_proofs%ROWTYPE;
  v_duration_days integer;
  v_expires_at timestamptz;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin access required';
  END IF;

  SELECT * INTO v_proof
  FROM public.payment_proofs
  WHERE id = p_proof_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment proof not found';
  END IF;

  SELECT access_duration_days INTO v_duration_days
  FROM public.packages
  WHERE id = v_proof.package_id;

  IF v_duration_days IS NOT NULL AND v_duration_days > 0 THEN
    v_expires_at := now() + make_interval(days => v_duration_days);
  ELSE
    v_expires_at := NULL;
  END IF;

  UPDATE public.payment_proofs
  SET
    status = 'approved',
    admin_note = COALESCE(NULLIF(TRIM(p_note), ''), admin_note),
    reviewed_by = auth.uid(),
    reviewed_at = now()
  WHERE id = p_proof_id;

  INSERT INTO public.user_package_access (user_id, package_id, is_unlocked, expires_at, updated_by, updated_at)
  VALUES (v_proof.user_id, v_proof.package_id, true, v_expires_at, auth.uid(), now())
  ON CONFLICT (user_id, package_id)
  DO UPDATE SET
    is_unlocked = true,
    expires_at = EXCLUDED.expires_at,
    updated_by = auth.uid(),
    updated_at = now();
END;
$$;

-- RPC Atomik: Admin menolak bukti bayar dengan catatan alasan
CREATE OR REPLACE FUNCTION public.reject_payment_proof(
  p_proof_id uuid,
  p_note text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin access required';
  END IF;

  UPDATE public.payment_proofs
  SET
    status = 'rejected',
    admin_note = TRIM(p_note),
    reviewed_by = auth.uid(),
    reviewed_at = now()
  WHERE id = p_proof_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment proof not found';
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_package_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS "Users can view own profile or admin views all" ON public.profiles;
CREATE POLICY "Users can view own profile or admin views all"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own profile or admin updates all" ON public.profiles;
CREATE POLICY "Users can update own profile or admin updates all"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- PACKAGES
DROP POLICY IF EXISTS "Public can view published packages or admin views all" ON public.packages;
CREATE POLICY "Public can view published packages or admin views all"
  ON public.packages FOR SELECT
  USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "Admin can insert packages" ON public.packages;
CREATE POLICY "Admin can insert packages"
  ON public.packages FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin can update packages" ON public.packages;
CREATE POLICY "Admin can update packages"
  ON public.packages FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin can delete packages" ON public.packages;
CREATE POLICY "Admin can delete packages"
  ON public.packages FOR DELETE
  USING (public.is_admin());

-- QUESTIONS (dilindungi oleh has_package_access)
DROP POLICY IF EXISTS "Users with package access or admin can read questions" ON public.questions;
CREATE POLICY "Users with package access or admin can read questions"
  ON public.questions FOR SELECT
  USING (public.has_package_access(package_id));

DROP POLICY IF EXISTS "Admin can manage questions" ON public.questions;
CREATE POLICY "Admin can manage questions"
  ON public.questions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- QUESTION ANSWERS (hanya admin langsung; user membaca via Server Action setelah validasi selesai/latihan)
DROP POLICY IF EXISTS "Only admin can read or write question answers directly" ON public.question_answers;
CREATE POLICY "Only admin can read or write question answers directly"
  ON public.question_answers FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- USER PACKAGE ACCESS
DROP POLICY IF EXISTS "Users can view own package access or admin views all" ON public.user_package_access;
CREATE POLICY "Users can view own package access or admin views all"
  ON public.user_package_access FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admin can manage user package access" ON public.user_package_access;
CREATE POLICY "Admin can manage user package access"
  ON public.user_package_access FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- PAYMENT PROOFS
DROP POLICY IF EXISTS "Users can view own payment proofs or admin views all" ON public.payment_proofs;
CREATE POLICY "Users can view own payment proofs or admin views all"
  ON public.payment_proofs FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users can insert own payment proofs" ON public.payment_proofs;
CREATE POLICY "Users can insert own payment proofs"
  ON public.payment_proofs FOR INSERT
  WITH CHECK (user_id = auth.uid() AND status = 'pending');

DROP POLICY IF EXISTS "Admin can update payment proofs" ON public.payment_proofs;
CREATE POLICY "Admin can update payment proofs"
  ON public.payment_proofs FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- EXAM ATTEMPTS
DROP POLICY IF EXISTS "Users can view own exam attempts or admin views all" ON public.exam_attempts;
CREATE POLICY "Users can view own exam attempts or admin views all"
  ON public.exam_attempts FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users with access can insert own exam attempts" ON public.exam_attempts;
CREATE POLICY "Users with access can insert own exam attempts"
  ON public.exam_attempts FOR INSERT
  WITH CHECK (user_id = auth.uid() AND public.has_package_access(package_id));

DROP POLICY IF EXISTS "Users can update own unfinished exam attempts or admin" ON public.exam_attempts;
CREATE POLICY "Users can update own unfinished exam attempts or admin"
  ON public.exam_attempts FOR UPDATE
  USING ((user_id = auth.uid() AND finished_at IS NULL) OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- PAYMENT SETTINGS
DROP POLICY IF EXISTS "Anyone authenticated or public can read payment settings" ON public.payment_settings;
CREATE POLICY "Anyone authenticated or public can read payment settings"
  ON public.payment_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin can update payment settings" ON public.payment_settings;
CREATE POLICY "Admin can update payment settings"
  ON public.payment_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 4. STORAGE BUCKETS & POLICIES
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-proofs', 'payment-proofs', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('question-images', 'question-images', true)
ON CONFLICT (id) DO NOTHING;

-- payment-proofs: Private bucket, user hanya upload & lihat foldernya sendiri ({user_id}/...), admin lihat semua
DROP POLICY IF EXISTS "Users can upload own payment proof images" ON storage.objects;
CREATE POLICY "Users can upload own payment proof images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can view own payment proof images or admin views all" ON storage.objects;
CREATE POLICY "Users can view own payment proof images or admin views all"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- question-images: Public read (atau untuk soal & QRIS settings), hanya admin yang boleh upload/hapus
DROP POLICY IF EXISTS "Public can view question images" ON storage.objects;
CREATE POLICY "Public can view question images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'question-images');

DROP POLICY IF EXISTS "Admin can upload question images" ON storage.objects;
CREATE POLICY "Admin can upload question images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'question-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admin can update question images" ON storage.objects;
CREATE POLICY "Admin can update question images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'question-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admin can delete question images" ON storage.objects;
CREATE POLICY "Admin can delete question images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'question-images' AND public.is_admin());
