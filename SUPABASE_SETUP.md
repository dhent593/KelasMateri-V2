# Panduan Setup Supabase & Deployment Vercel — KelasMateri

## 1. Setup Project Supabase
1. Buka [Supabase Dashboard](https://supabase.com/dashboard) dan buat project baru.
2. Masuk ke **SQL Editor** → **New Query**, lalu salin seluruh isi file [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) dan jalankan (**Run**).
   - Skrip ini otomatis membuat seluruh tabel (`profiles`, `packages`, `questions`, `question_answers`, `user_package_access`, `payment_proofs`, `exam_attempts`, `payment_settings`), Row Level Security (RLS), RPC verifikasi pembayaran, trigger pendaftaran user baru, serta bucket Storage (`payment-proofs` & `question-images`).

## 2. Konfigurasi Environment Variables
1. Salin `.env.example` menjadi `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Isi variabel berikut dari **Project Settings → API** di Supabase:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL` (contoh lokal: `http://localhost:3000`, contoh produksi: `https://kelasmateri.vercel.app`)

## 3. Membuat Akun Admin Pertama
1. Jalankan aplikasi lalu daftar akun melalui halaman `/register`.
2. Buka **SQL Editor** di Supabase dan jalankan perintah berikut (ganti dengan email Anda):
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE email = 'admin@emailanda.com';
   ```
3. Login kembali melalui `/login` — sistem akan langsung mengarahkan ke `/admin/dashboard`.

## 4. Opsional: Login Google OAuth
1. Di Supabase Dashboard, buka **Authentication → Providers → Google**, aktifkan provider dan isi Client ID & Secret dari Google Cloud Console.
2. Tambahkan Redirect URL berikut di **Authentication → URL Configuration**:
   - `http://localhost:3000/auth/callback`
   - `https://domain-vercel-anda.vercel.app/auth/callback`

## 5. Deploy ke Vercel
1. Push repository ke GitHub/GitLab/Bitbucket.
2. Import repository di [Vercel](https://vercel.com/new).
3. Masukkan 4 Environment Variables pada langkah ke-2 ke menu **Settings → Environment Variables** di Vercel.
4. Klik **Deploy**.
