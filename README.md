# KelasMateri

Platform belajar online berbasis CAT (*Computer Assisted Test*) untuk paket soal **Gratis** maupun **Berbayar**, lengkap dengan mode **Latihan** & **Simulasi**, import soal massal Excel/CSV, verifikasi bukti pembayaran manual, serta kontrol akses per user.

---

## Fitur Utama

### Halaman Publik & Autentikasi
- **Landing Page (`/`)**: Pengenalan platform, preview katalog paket soal terpublikasi, serta tombol bantuan WhatsApp.
- **Register & Login (`/register`, `/login`)**: Autentikasi Email & Password serta dukungan Google OAuth via Supabase Auth, dengan redirect otomatis berbasis role (`admin` → `/admin/dashboard`, `user` → `/dashboard`).
- **Proteksi Rute (`src/proxy.ts`)**: Menjaga akses rute `/dashboard/*` dan `/admin/*` serta mencegah user biasa mengakses area admin.

### Dashboard User (`/dashboard`)
- **Katalog Soal**: Filter *Semua*, *Soal Gratis*, *Soal Berbayar*, *Soal Saya (Terbuka)*, pencarian, dan filter kategori.
- **Antarmuka Ujian CAT (`/dashboard/exam/[packageId]`)**:
  - Validasi akses di sisi server sebelum soal dimuat.
  - Navigasi nomor soal interaktif, penanda **Ragu-ragu**, dukungan gambar soal (*zoomable*), dan auto-save jawaban.
  - **Timer hitung mundur** opsional (bisa diaktifkan/nonaktifkan per paket oleh Admin).
  - **Mode Latihan**: Tersedia tombol cek kunci & pembahasan langsung per nomor soal.
  - **Mode Simulasi**: Kunci jawaban & pembahasan terkunci di server dan baru tampil di halaman hasil akhir setelah ujian selesai.
  - Paket yang sudah terbuka dapat dikerjakan berulang kali.
- **Pembayaran & Riwayat (`/dashboard/payment`)**: Instruksi transfer Bank / E-Wallet / QRIS, form upload bukti bayar (JPG/PNG/WEBP/PDF maks. 2MB) dengan preview, tombol konfirmasi cepat ke WhatsApp Admin, dan tabel status verifikasi.
- **Profil & Riwayat Nilai (`/dashboard/profile`)**: Ubah nama, ganti password, riwayat skor ujian beserta link ke pembahasan, dan logout.

### Dashboard Admin (`/admin`)
- **Ringkasan (`/admin/dashboard`)**: Statistik total user, paket soal, pengajuan pembayaran pending, dan akses aktif.
- **Manajemen Paket & Soal (`/admin/packages`)**: CRUD paket soal (Gratis/Berbayar, harga, mode Latihan/Simulasi, timer, passing grade, masa aktif hari/selamanya, Publish/Draft).
- **Editor Soal Satuan & Import Massal (`/admin/packages/[id]/questions` & `/import`)**:
  - Editor pilihan ganda A–D atau A–E dengan upload gambar ke Supabase Storage.
  - Download template `.xlsx` / `.csv`, drag-and-drop file, tabel preview validasi otomatis, dan bulk insert ke database.
- **Verifikasi Pembayaran (`/admin/payments`)**: Filter status, modal preview bukti transfer aman via Signed URL, aksi atomik **Setujui & Buka Akses** atau **Tolak** dengan alasan.
- **Kontrol Akses User (`/admin/access`)**: Pencarian user + **Toggle Switch (Buka/Kunci)** paket berbayar secara real-time, pengaturan tanggal kedaluwarsa (`expires_at`), dan pengelolaan role.
- **Pengaturan Bayar (`/admin/settings`)**: Konfigurasi Bank, E-Wallet, QRIS, dan nomor WhatsApp Admin.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router) + TypeScript
- **Styling & UI**: Tailwind CSS v4 (`@tailwindcss/turbopack`) + komponen UI gaya shadcn + `lucide-react` + `sonner`
- **Backend & Database**: Supabase (PostgreSQL, Auth, Row Level Security, Storage)
- **Import Spreadsheet**: `xlsx` (SheetJS) & `papaparse`
- **Deployment**: Vercel

---

## Menjalankan di Lokal

1. **Clone repository & install dependensi**
   ```bash
   git clone https://github.com/dhent593/KelasMateri-V2.git
   cd KelasMateri-V2
   npm install
   ```

2. **Setup Database Supabase**
   - Buat project di [Supabase](https://supabase.com/dashboard).
   - Buka **SQL Editor**, lalu jalankan isi file [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).

3. **Konfigurasi Environment Variables**
   ```bash
   cp .env.example .env.local
   ```
   Isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` dari **Project Settings → API** di Supabase.

4. **Jalankan Development Server**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000` (atau port yang tampil di terminal).

5. **Buat Akun Admin Pertama**
   - Daftar melalui `/register`, lalu jalankan query berikut di **SQL Editor** Supabase:
     ```sql
     UPDATE public.profiles
     SET role = 'admin'
     WHERE email = 'admin@emailanda.com';
     ```

Panduan detail (termasuk setup Google OAuth) tersedia di [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md).

---

## Deploy ke Vercel

1. Push kode terbaru ke GitHub *(pastikan `.env.local` tidak ikut ter-commit)*.
2. Import repository di [Vercel](https://vercel.com/new).
3. Tambahkan 4 Environment Variables di **Project Settings → Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL` *(isi dengan URL Vercel Anda, misal `https://kelasmateri.vercel.app`)*
4. Di **Supabase Dashboard → Authentication → URL Configuration**:
   - Ubah **Site URL** ke URL Vercel Anda (`https://kelasmateri.vercel.app`).
   - Tambahkan `https://kelasmateri.vercel.app/auth/callback` dan `https://*.vercel.app/auth/callback` ke **Redirect URLs**.
5. Klik **Deploy**.
