import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  Lock,
  Mail,
  MessageCircle,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { getCurrentSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { WhatsAppFloatingButton } from "@/components/WhatsAppFloatingButton";
import { formatRupiah, normalizeWhatsAppNumber } from "@/lib/utils";
import type { Package, PaymentSettings } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  let session: Awaited<ReturnType<typeof getCurrentSession>> = null;
  let publishedPackages: Package[] = [];
  let questionCounts: Record<string, number> = {};
  let settings: PaymentSettings | null = null;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const [sessionRes, pkgRes, countRes, settingsRes] = await Promise.all([
        getCurrentSession(),
        supabase
          .from("packages")
          .select("*")
          .eq("is_published", true)
          .order("is_paid", { ascending: true })
          .order("created_at", { ascending: false })
          .limit(6),
        supabase.rpc("get_package_question_counts"),
        supabase.from("payment_settings").select("*").eq("id", 1).single(),
      ]);

      session = sessionRes;
      publishedPackages = (pkgRes.data as Package[]) ?? [];
      if (Array.isArray(countRes.data)) {
        questionCounts = Object.fromEntries(
          countRes.data.map(
            (row: { package_id: string; question_count: number }) => [
              row.package_id,
              Number(row.question_count),
            ]
          )
        );
      }
      settings = (settingsRes.data as PaymentSettings) ?? null;
    } catch {
      // Safe fallback when database schema isn't seeded yet
    }
  }

  const dashboardHref =
    session?.profile.role === "admin" ? "/admin/dashboard" : "/dashboard";
  const waNumber = normalizeWhatsAppNumber(
    settings?.whatsapp_number || "6289632321244"
  );

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />

          <nav className="hidden md:flex items-center gap-1">
            <a
              href="#beranda"
              className="rounded-lg bg-blue-50 px-3.5 py-2 text-sm font-semibold text-[#1D63EC]"
            >
              Beranda
            </a>
            <a
              href="#paket-soal"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0A2558]"
            >
              Paket Soal
            </a>
            <a
              href="#tentang"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0A2558]"
            >
              Tentang Kami
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {session ? (
              <Link href={dashboardHref}>
                <Button size="sm" className="sm:h-10 sm:px-4">
                  Buka Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" className="sm:h-10 sm:px-4">
                    Masuk
                  </Button>
                </Link>
                <Link href="/register">
                  <Button size="sm" className="sm:h-10 sm:px-4">
                    Daftar Gratis
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="beranda" className="animate-page-enter bg-white pt-10 pb-14 sm:pt-14 sm:pb-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <h1 className="text-3xl font-extrabold tracking-tight text-[#0A2558] sm:text-5xl sm:leading-[1.15]">
              Persiapkan Ujian dengan{" "}
              <span className="text-[#1D63EC]">Latihan &amp; Tryout</span>{" "}
              Terstruktur
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Belajar lebih fokus lewat paket soal gratis maupun premium di
              KelasMateri. Dilengkapi simulasi CAT berdurasi, riwayat skor, dan
              pembahasan lengkap.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link href={session ? dashboardHref : "/register"}>
                <Button size="lg">
                  Mulai Belajar Gratis
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#paket-soal">
                <Button variant="outline" size="lg">
                  Lihat Paket Soal
                </Button>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-sm text-slate-600">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#1D63EC]" />
                <span>Paket Gratis Tersedia</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#1D63EC]" />
                <span>Bisa Diulang Kapan Saja</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#1D63EC]" />
                <span>Pembahasan Detail</span>
              </div>
            </div>
          </div>

          {/* Right Preview Card (Grounded UI Mockup) */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 sm:p-6">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Simulasi CAT
                    </p>
                    <p className="text-base font-bold text-[#0A2558]">
                      Hasil Evaluasi Belajar
                    </p>
                  </div>
                  <div className="rounded-lg bg-blue-50 px-3 py-1.5 text-right">
                    <p className="text-[11px] font-medium text-slate-500">
                      Skor Akhir
                    </p>
                    <p className="text-xl font-extrabold text-[#1D63EC]">92.5</p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Ketuntasan Materi</span>
                    <span className="font-bold text-[#0A2558]">85%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full w-[85%] rounded-full bg-[#1D63EC]" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Mode Soal</p>
                    <p className="mt-0.5 text-sm font-bold text-[#0A2558]">
                      Latihan &amp; Simulasi
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Pembahasan</p>
                    <p className="mt-0.5 text-sm font-bold text-emerald-700">
                      Lengkap &amp; Jelas
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Feature Cards */}
        <div className="mx-auto mt-14 grid max-w-6xl gap-5 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          {[
            {
              icon: BookOpen,
              title: "Soal Terkurasi",
              desc: "Paket soal tersusun rapi per kategori, tersedia versi gratis maupun berbayar.",
            },
            {
              icon: Clock,
              title: "Simulasi CAT Akurat",
              desc: "Kerjakan dengan navigasi nomor soal, penanda ragu-ragu, dan timer fleksibel.",
            },
            {
              icon: Zap,
              title: "Pembahasan Lengkap",
              desc: "Pahami alasan jawaban benar dan salah lewat pembahasan setelah selesai atau saat latihan.",
            },
            {
              icon: BarChart3,
              title: "Pantau Progres",
              desc: "Lihat riwayat nilai di setiap percobaan untuk mengukur peningkatan kemampuanmu.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-200"
            >
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#1D63EC]">
                <item.icon className="h-5 w-5" />
              </div>
              <h2 className="text-base font-bold text-[#0A2558]">
                {item.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Preview Katalog Paket Soal */}
      <section
        id="paket-soal"
        className="border-t border-slate-200 bg-[#F8FAFC] py-16"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#1D63EC]">
                Katalog Paket
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-[#0A2558] sm:text-3xl">
                Pilihan Paket Soal KelasMateri
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Daftar gratis untuk langsung mengerjakan paket gratis, atau buka
                paket premium sesuai kebutuhan belajarmu.
              </p>
            </div>
            <Link href={session ? "/dashboard" : "/register"}>
              <Button variant="outline">
                Lihat Semua di Dashboard
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          {publishedPackages.length > 0 ? (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {publishedPackages.map((pkg) => {
                const count = questionCounts[pkg.id] ?? 0;
                return (
                  <div
                    key={pkg.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={pkg.is_paid ? "default" : "success"}>
                          {pkg.is_paid ? formatRupiah(pkg.price) : "Gratis"}
                        </Badge>
                        <Badge variant="secondary">
                          {pkg.package_type === "latihan"
                            ? "Latihan"
                            : "Simulasi"}
                        </Badge>
                      </div>
                      <h3 className="mt-3 text-lg font-bold text-[#0A2558]">
                        {pkg.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                        {pkg.description ||
                          "Paket soal pilihan ganda terarah dengan pembahasan."}
                      </p>
                    </div>

                    <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <FileCheck2 className="h-3.5 w-3.5 text-[#1D63EC]" />
                          {count} Soal
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-[#1D63EC]" />
                          {pkg.use_timer
                            ? `${pkg.duration_minutes} Menit`
                            : "Tanpa Batas Waktu"}
                        </span>
                      </div>

                      <Link
                        href={
                          session
                            ? pkg.is_paid
                              ? `/dashboard/payment?package=${pkg.id}`
                              : `/dashboard/exam/${pkg.id}`
                            : "/register"
                        }
                        className="block"
                      >
                        <Button
                          variant={pkg.is_paid ? "outline" : "default"}
                          className="w-full"
                        >
                          {pkg.is_paid ? (
                            <>
                              <Lock className="h-4 w-4" />
                              Buka Akses Paket
                            </>
                          ) : (
                            <>
                              Mulai Kerjakan Gratis
                              <ArrowRight className="h-4 w-4" />
                            </>
                          )}
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="font-semibold text-[#0A2558]">
                Paket soal siap diterbitkan melalui Panel Admin.
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Silakan masuk sebagai user untuk mulai berlatih atau admin untuk
                mengelola paket soal.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Navy Banner + Info Section (Inspired by cpnsguru.id/tentang) */}
      <section id="tentang" className="bg-[#0A2558] py-14 text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-3xl space-y-3">
            <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-200">
              Tentang KelasMateri
            </span>
            <h2 className="text-2xl font-extrabold sm:text-4xl">
              Membantu peserta belajar lebih siap dengan evaluasi yang terarah.
            </h2>
            <p className="text-sm leading-relaxed text-blue-100 sm:text-base">
              KelasMateri dirancang agar proses belajar mandiri terasa rapi:
              mulai dari paket soal gratis untuk pemanasan hingga paket simulasi
              premium dengan akses per paket yang aman dan transparan.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <h3 className="text-xl font-bold text-[#0A2558]">
                Cara Kerja KelasMateri
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Daftar akun sekali, kerjakan soal gratis sepuasnya, dan beli
                hanya paket soal yang Anda butuhkan dengan verifikasi bukti
                pembayaran yang cepat oleh tim admin.
              </p>
            </div>

            <ul className="space-y-2.5 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1D63EC]" />
                <span>
                  Antarmuka ujian bergaya CAT dengan penomoran soal dan timer
                  opsional.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1D63EC]" />
                <span>
                  Mode Latihan untuk cek pembahasan langsung per nomor, dan Mode
                  Simulasi dengan pembahasan lengkap di akhir.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1D63EC]" />
                <span>
                  Riwayat nilai tersimpan otomatis dan paket yang terbuka bisa
                  diulang kapan saja.
                </span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
              <h3 className="text-base font-bold text-[#0A2558]">
                Butuh Bantuan?
              </h3>
              <div className="space-y-2.5 text-sm text-slate-600">
                <div className="flex items-center gap-2.5">
                  <MessageCircle className="h-4 w-4 text-[#16A34A]" />
                  <span>WhatsApp Admin: +{waNumber}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-[#1D63EC]" />
                  <span>Akun &amp; Verifikasi Pembayaran</span>
                </div>
              </div>
              <Link
                href={session ? dashboardHref : "/register"}
                className="block"
              >
                <Button className="w-full" size="lg">
                  {session ? "Masuk ke Dashboard" : "Mulai Belajar Gratis"}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Navy Footer */}
      <footer className="mt-auto bg-[#0A2558] py-10 text-blue-100">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <BrandLogo dark />
            <p className="mt-2 text-xs text-blue-200">
              Platform latihan soal dan simulasi tryout CAT.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-sm">
            <a href="#beranda" className="hover:text-white">
              Beranda
            </a>
            <a href="#paket-soal" className="hover:text-white">
              Paket Soal
            </a>
            <Link href="/login" className="hover:text-white">
              Masuk
            </Link>
            <Link href="/register" className="hover:text-white">
              Daftar Gratis
            </Link>
          </div>
          <p className="text-xs text-blue-300">
            &copy; {new Date().getFullYear()} KelasMateri. All rights reserved.
          </p>
        </div>
      </footer>

      <WhatsAppFloatingButton phoneNumber={settings?.whatsapp_number} />
    </div>
  );
}
