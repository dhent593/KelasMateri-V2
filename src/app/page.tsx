import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  HelpCircle,
  Info,
  Lock,
  MessageSquareQuote,
  Monitor,
  Route,
  ShieldCheck,
  Star,
  Target,
  UserPlus,
  Zap,
} from "lucide-react";
import { getCurrentSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { WhatsAppFloatingButton } from "@/components/WhatsAppFloatingButton";
import { CatPreviewMockup } from "@/components/landing/CatPreviewMockup";
import { LandingFaqAccordion } from "@/components/landing/LandingFaqAccordion";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { formatRupiah, normalizeWhatsAppNumber } from "@/lib/utils";
import type { Package, PaymentSettings } from "@/types/database";

export const dynamic = "force-dynamic";

const SUBTEST_ROWS = [
  {
    code: "TWK",
    name: "Tes Wawasan Kebangsaan",
    desc: "Nasionalisme, integritas, bela negara, dan pilar negara",
    questions: 30,
    maxScore: 150,
    passingGrade: 65,
  },
  {
    code: "TIU",
    name: "Tes Intelegensia Umum",
    desc: "Kemampuan verbal, numerik, figural, dan penalaran logis",
    questions: 35,
    maxScore: 175,
    passingGrade: 80,
  },
  {
    code: "TKP",
    name: "Tes Karakteristik Pribadi",
    desc: "Pelayanan publik, jejaring kerja, sosial budaya, dan TIK",
    questions: 45,
    maxScore: 225,
    passingGrade: 166,
  },
];

const TIMELINE_ITEMS = [
  {
    step: 1,
    title: "Pendaftaran Akun & Akses Soal Gratis",
    desc: "Buat akun gratis dan langsung coba paket latihan dasar tanpa syarat.",
    status: "Aktif",
    highlight: true,
  },
  {
    step: 2,
    title: "Latihan Mandiri & Pembahasan Per Soal",
    desc: "Pahami pola soal dengan pembahasan langsung di mode Latihan.",
    status: "Aktif",
    highlight: true,
  },
  {
    step: 3,
    title: "Simulasi CAT Berdurasi",
    desc: "Uji ketahanan waktu dan kesiapan menghadapi ambang batas resmi.",
    status: "Tersedia",
    highlight: false,
  },
  {
    step: 4,
    title: "Evaluasi Skor & Pengulangan Paket",
    desc: "Pantau riwayat nilai dan ulangi paket yang sudah terbuka kapan saja.",
    status: "Fleksibel",
    highlight: false,
  },
];

const TESTIMONIALS = [
  {
    quote:
      "Simulasi CAT-nya rapi dan mirip ujian asli. Fitur ragu-ragu dan pembahasan di akhir sangat membantu saya evaluasi materi lemah.",
    name: "Nadia Putri",
    role: "Pejuang CPNS Kemenkeu",
    initials: "NP",
  },
  {
    quote:
      "Enak karena bisa beli per paket sesuai kebutuhan tanpa harus langganan mahal. Proses verifikasi pembayarannya juga cepat.",
    name: "Rizky Pratama",
    role: "Peserta Tryout SKD",
    initials: "RP",
  },
  {
    quote:
      "Mode latihannya membantu banget buat belajar pelan-pelan dari pembahasan tiap soal sebelum masuk ke paket simulasi berdurasi.",
    name: "Dewi Anggraini",
    role: "Pelamar PPPK Guru",
    initials: "DA",
  },
];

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
  const waHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    "Halo Admin KelasMateri, saya ingin bertanya tentang paket latihan dan tryout."
  )}`;

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[#F6F9FF] text-slate-900">
      <LandingNavbar
        isLoggedIn={Boolean(session)}
        dashboardHref={dashboardHref}
      />

      {/* Section 1: Hero + Floating Stats Strip */}
      <section className="animate-page-enter relative overflow-hidden bg-gradient-to-b from-[#EEF5FF] via-[#F6F9FF] to-[#F6F9FF] pt-12 pb-14 sm:pt-16 sm:pb-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-blue-200/50 blur-3xl"
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:min-h-[430px] lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6 space-y-6">
              <a
                href="#paket-soal"
                className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-[0_4px_16px_rgba(15,23,42,0.06)] transition-all hover:border-blue-200 hover:shadow-[0_6px_20px_rgba(29,99,236,0.12)]"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                <span className="font-semibold text-[#0F172A]">
                  Persiapan Seleksi ASN 2026
                </span>
                <span className="text-slate-300">|</span>
                <span className="font-semibold text-[#1D63EC]">
                  Tryout &amp; Latihan CAT &rarr;
                </span>
              </a>

              <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-[#0F172A] sm:text-5xl lg:text-[54px] lg:leading-[1.1]">
                Wujudkan Mimpi{" "}
                <br className="hidden sm:inline" />
                Jadi{" "}
                <span className="relative inline-block">
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-1 h-3 rounded-xs bg-[#FDE68A]/85 sm:bottom-1.5 sm:h-3.5"
                  />
                  <span className="relative text-[#1D63EC]">ASN 2026</span>
                </span>
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-slate-600 sm:text-[17px] sm:leading-relaxed">
                Persiapkan diri menghadapi seleksi CPNS &amp; PPPK bersama{" "}
                <strong className="font-bold text-[#0F172A]">KelasMateri</strong>.
                Latihan soal terstruktur dengan simulasi CAT, pilihan paket
                gratis maupun berbayar, dan pembahasan lengkap.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href={session ? dashboardHref : "/register"}
                  className="w-full sm:w-auto"
                >
                  <Button
                    size="lg"
                    className="w-full rounded-xl shadow-[0_10px_24px_rgba(29,99,236,0.28)] hover:shadow-[0_12px_28px_rgba(29,99,236,0.36)] sm:w-auto"
                  >
                    Mulai Gratis Sekarang
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#paket-soal" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full rounded-xl border-slate-200 bg-white shadow-[0_4px_14px_rgba(15,23,42,0.06)] hover:shadow-[0_6px_18px_rgba(15,23,42,0.09)] sm:w-auto"
                  >
                    Lihat Paket
                  </Button>
                </a>
              </div>
            </div>

            {/* Right: Hero Person Image (Arch Dome Backdrop) */}
            <div className="lg:col-span-6 flex justify-center lg:justify-end">
              <div className="relative w-full max-w-[430px] overflow-hidden rounded-t-[200px] rounded-b-[28px] bg-gradient-to-b from-[#D3E6FF] via-[#E5F0FF] to-[#F3F8FF] px-6 pt-8 shadow-[0_18px_45px_rgba(29,99,236,0.10)]">
                <Image
                  src="/images/hero-asn.png"
                  alt="Pejuang ASN KelasMateri"
                  width={900}
                  height={720}
                  priority
                  className="mx-auto h-auto w-full object-contain object-bottom"
                />
              </div>
            </div>
          </div>

          {/* Floating 4-Column Stats Bar (Static Highlight) */}
          <div className="mt-8 rounded-2xl border border-slate-200/70 bg-white px-4 py-5 shadow-[0_14px_40px_rgba(15,23,42,0.08)] sm:mt-10 sm:px-6 sm:py-5">
            <div className="grid grid-cols-2 gap-y-5 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-slate-200/80">
              <div className="text-center px-3 sm:px-4">
                <p className="tabular-nums text-2xl font-extrabold tracking-tight text-[#1D63EC] sm:text-[28px]">
                  100.000+
                </p>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  Butir Soal &amp; Latihan
                </p>
              </div>
              <div className="text-center px-3 sm:px-4">
                <p className="tabular-nums text-2xl font-extrabold tracking-tight text-[#1D63EC] sm:text-[28px]">
                  5.000+
                </p>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  Bank Soal HOTS
                </p>
              </div>
              <div className="text-center px-3 sm:px-4">
                <p className="tabular-nums text-2xl font-extrabold tracking-tight text-[#1D63EC] sm:text-[28px]">
                  100%
                </p>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  Pembahasan Lengkap
                </p>
              </div>
              <div className="text-center px-3 sm:px-4">
                <p className="tabular-nums text-2xl font-extrabold tracking-tight text-[#1D63EC] sm:text-[28px]">
                  24/7
                </p>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  Akses &amp; Ulang Kapan Saja
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Keunggulan (2-Column Bento Grid) */}
      <section id="keunggulan" className="py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#EFF6FF] px-4 py-1.5 text-sm font-bold text-[#1D63EC]">
              <Info className="h-4 w-4" />
              Keunggulan Platform
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#0A2558] sm:text-4xl">
              Solusi digital persiapan{" "}
              <span className="text-[#1D63EC]">seleksi CASN</span>
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Dirancang agar peserta dapat berlatih secara terarah mulai dari
              paket gratis hingga paket simulasi berbayar tanpa biaya langganan
              yang memberatkan.
            </p>
          </div>

          <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-blue-100 bg-[#EFF6FF] p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(29,99,236,0.10)] space-y-2.5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1D63EC] shadow-sm">
                <Clock className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-[#0A2558]">
                Simulasi CAT Realistis
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                Tampilan soal dengan hitung mundur opsional, navigasi nomor, dan
                tanda ragu-ragu seperti ujian asli.
              </p>
            </div>

            <div className="rounded-2xl border border-amber-100 bg-[#FFF8EB] p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(217,119,6,0.10)] space-y-2.5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-amber-600 shadow-sm">
                <BookOpen className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-[#0A2558]">
                Akses Per Paket Fleksibel
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                Coba paket gratis terlebih dahulu, lalu buka hanya paket premium
                yang benar-benar Anda butuhkan.
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-100 bg-[#ECFDF5] p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(16,185,129,0.10)] space-y-2.5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-sm">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-[#0A2558]">
                Latihan &amp; Pembahasan Detail
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                Cek kunci per nomor di mode Latihan atau pelajari rekap
                pembahasan menyeluruh di akhir Simulasi.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,23,42,0.08)] space-y-2.5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1D63EC]">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-[#0A2558]">
                Evaluasi &amp; Ulang Sepuasnya
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                Setiap riwayat pengerjaan dan nilai tercatat otomatis dan paket
                yang terbuka boleh diulang kapan saja.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Interactive CAT Preview */}
      <section id="simulasi" className="bg-white py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#EFF6FF] px-4 py-1.5 text-sm font-bold text-[#1D63EC]">
              <Monitor className="h-4 w-4" />
              Simulasi CAT
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#0A2558] sm:text-3xl">
              Latihan terasa seperti{" "}
              <span className="text-[#1D63EC]">ujian sungguhan</span>
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Biasakan diri dengan antarmuka komputer sebelum hari-H agar lebih
              tenang, fokus, dan akurat mengelola waktu.
            </p>

            <ul className="space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1D63EC]" />
                <span>
                  Navigasi kotak nomor soal dengan indikator terjawab &amp;
                  ragu-ragu yang jelas.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1D63EC]" />
                <span>
                  Kunci jawaban &amp; pembahasan aman terlindungi dari kecurangan
                  selama simulasi berlangsung.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1D63EC]" />
                <span>
                  Mendukung soal teks maupun gambar pendukung yang dapat
                  diperbesar.
                </span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <CatPreviewMockup />
          </div>
        </div>
      </section>

      {/* Section 4: Subtes & Ambang Batas Table */}
      <section id="ambang-batas" className="py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#EFF6FF] px-4 py-1.5 text-sm font-bold text-[#1D63EC]">
              <BarChart3 className="h-4 w-4" />
              Standar Evaluasi
            </span>
            <h2 className="text-2xl font-extrabold text-[#0A2558] sm:text-3xl">
              Tiga subtes,{" "}
              <span className="text-[#1D63EC]">tiga ambang batas</span>
            </h2>
            <p className="text-sm text-slate-600">
              Gambaran umum komposisi soal dan passing grade SKD sebagai acuan
              target belajarmu.
            </p>
          </div>

          <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_12px_34px_rgba(15,23,42,0.06)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Kode</th>
                    <th className="px-4 py-3.5">Materi Subtes</th>
                    <th className="px-4 py-3.5 text-center">Soal</th>
                    <th className="px-4 py-3.5 text-center">Skor Maks</th>
                    <th className="px-5 py-3.5 text-center">Ambang Batas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {SUBTEST_ROWS.map((row) => (
                    <tr key={row.code} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4 font-extrabold text-[#1D63EC]">
                        {row.code}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-bold text-[#0A2558]">{row.name}</p>
                        <p className="text-xs text-slate-500">{row.desc}</p>
                      </td>
                      <td className="tabular-nums px-4 py-4 text-center font-semibold text-slate-700">
                        {row.questions}
                      </td>
                      <td className="tabular-nums px-4 py-4 text-center font-semibold text-slate-700">
                        {row.maxScore}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="tabular-nums inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#1D63EC]">
                          {row.passingGrade}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Alur Persiapan & 4 Langkah */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 space-y-20">
          {/* Timeline / Alur Kesiapan */}
          <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_12px_34px_rgba(15,23,42,0.06)] sm:p-8">
            <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D63EC]">
                  <CalendarCheck className="h-3.5 w-3.5" />
                  Alur Belajar Terstruktur
                </span>
                <h2 className="mt-1 text-xl font-extrabold text-[#0A2558]">
                  Tahapan Persiapan di KelasMateri
                </h2>
              </div>
              <Link
                href={session ? dashboardHref : "/register"}
                className="text-xs font-semibold text-[#1D63EC] hover:underline"
              >
                Mulai Sekarang &rarr;
              </Link>
            </div>

            <div className="space-y-3">
              {TIMELINE_ITEMS.map((item) => (
                <div
                  key={item.step}
                  className={`flex flex-col justify-between gap-2 rounded-xl border p-4 sm:flex-row sm:items-center ${
                    item.highlight
                      ? "border-amber-200/80 bg-[#FFFBF2]"
                      : "border-slate-200 bg-slate-50/50"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        item.highlight
                          ? "bg-amber-400 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {item.step}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#0A2558]">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600">{item.desc}</p>
                    </div>
                  </div>
                  <span
                    className={`self-start rounded-full px-3 py-0.5 text-[11px] font-bold sm:self-center ${
                      item.highlight
                        ? "bg-[#1D63EC] text-white"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Langkah */}
          <div>
            <div className="text-center space-y-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#EFF6FF] px-4 py-1.5 text-sm font-bold text-[#1D63EC]">
                <Route className="h-4 w-4" />
                Alur Belajar
              </span>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#0A2558] sm:text-4xl">
                4 langkah menuju{" "}
                <span className="text-[#1D63EC]">NIP 2026</span>
              </h2>
            </div>

            <div className="relative mt-12">
              {/* Garis penghubung antar ikon (desktop) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-7 left-[12.5%] right-[12.5%] hidden border-t-2 border-dashed border-blue-200 lg:block"
              />

              <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
                {[
                  {
                    icon: UserPlus,
                    title: "1. Daftar Akun",
                    desc: "Registrasi cepat dengan email atau akun Google.",
                  },
                  {
                    icon: Target,
                    title: "2. Pilih Paket",
                    desc: "Coba paket gratis atau buka akses paket pilihanmu.",
                  },
                  {
                    icon: FileCheck2,
                    title: "3. Kerjakan CAT",
                    desc: "Latihan mandiri atau simulasi dengan timer.",
                  },
                  {
                    icon: ShieldCheck,
                    title: "4. Evaluasi Hasil",
                    desc: "Pelajari pembahasan dan tingkatkan skormu.",
                  },
                ].map((step) => (
                  <div key={step.title} className="text-center space-y-3">
                    <div className="relative z-10 mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#1D63EC] text-white shadow-sm ring-4 ring-white">
                      <step.icon className="h-6 w-6" />
                    </div>
                    <h3 className="text-base font-bold text-[#0A2558]">
                      {step.title}
                    </h3>
                    <p className="mx-auto max-w-[220px] text-sm leading-relaxed text-slate-600">
                      {step.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Testimoni */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#EFF6FF] px-4 py-1.5 text-sm font-bold text-[#1D63EC]">
              <MessageSquareQuote className="h-4 w-4" />
              Testimoni
            </span>
            <h2 className="text-2xl font-extrabold text-[#0A2558] sm:text-3xl">
              Apa kata <span className="text-[#1D63EC]">mereka?</span>
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {TESTIMONIALS.map((item) => (
              <div
                key={item.name}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_36px_rgba(15,23,42,0.08)]"
              >
                <div className="space-y-3">
                  <div className="flex gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed text-slate-600">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>

                <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-[#1D63EC]">
                    {item.initials}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#0A2558]">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500">{item.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 7: Katalog Paket Harga (Dinamis Supabase) */}
      <section id="paket-soal" className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#EFF6FF] px-4 py-1.5 text-sm font-bold text-[#1D63EC]">
              <BookOpen className="h-4 w-4" />
              Paket Soal
            </span>
            <h2 className="text-2xl font-extrabold text-[#0A2558] sm:text-3xl">
              Investasi untuk{" "}
              <span className="text-[#1D63EC]">masa depanmu</span>
            </h2>
            <p className="text-sm text-slate-600">
              Mulai dari paket gratis atau buka akses paket simulasi premium
              secara satuan.
            </p>
          </div>

          {publishedPackages.length > 0 ? (
            <div
              className={`mx-auto mt-10 grid gap-6 ${
                publishedPackages.length === 1
                  ? "max-w-md"
                  : publishedPackages.length === 2
                  ? "max-w-3xl md:grid-cols-2"
                  : "md:grid-cols-2 lg:grid-cols-3"
              }`}
            >
              {publishedPackages.map((pkg) => {
                const count = questionCounts[pkg.id] ?? 0;
                const isFeatured = pkg.is_paid;

                return (
                  <div
                    key={pkg.id}
                    className={`relative flex flex-col justify-between rounded-2xl p-6 sm:p-7 transition-all duration-200 ${
                      isFeatured
                        ? "bg-[#1D63EC] text-white shadow-[0_18px_40px_rgba(29,99,236,0.32)] hover:-translate-y-0.5"
                        : "border border-slate-200/80 bg-white text-slate-900 shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 hover:shadow-[0_14px_36px_rgba(15,23,42,0.09)]"
                    }`}
                  >
                    {isFeatured && (
                      <span className="absolute -top-3 right-6 rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-950 shadow-xs">
                        Populer
                      </span>
                    )}

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold uppercase tracking-wider ${
                            isFeatured ? "text-blue-100" : "text-slate-400"
                          }`}
                        >
                          {pkg.category} &bull;{" "}
                          {pkg.package_type === "latihan"
                            ? "Latihan"
                            : "Simulasi"}
                        </span>
                      </div>

                      <div className="mt-3 flex items-baseline gap-1.5">
                        <span
                          className={`tabular-nums text-3xl font-extrabold ${
                            isFeatured ? "text-white" : "text-[#0A2558]"
                          }`}
                        >
                          {pkg.is_paid ? formatRupiah(pkg.price) : "Rp 0"}
                        </span>
                        <span
                          className={`text-xs ${
                            isFeatured ? "text-blue-100" : "text-slate-500"
                          }`}
                        >
                          / paket
                        </span>
                      </div>

                      <h3
                        className={`mt-2 text-lg font-bold ${
                          isFeatured ? "text-white" : "text-[#0A2558]"
                        }`}
                      >
                        {pkg.title}
                      </h3>

                      <p
                        className={`mt-1.5 text-xs leading-relaxed ${
                          isFeatured ? "text-blue-100" : "text-slate-600"
                        }`}
                      >
                        {pkg.description ||
                          "Paket soal pilihan ganda terarah dengan skor dan pembahasan."}
                      </p>

                      <ul className="mt-5 space-y-2.5 text-xs sm:text-sm">
                        <li className="flex items-center gap-2">
                          <Check
                            className={`h-4 w-4 shrink-0 ${
                              isFeatured ? "text-blue-200" : "text-emerald-600"
                            }`}
                          />
                          <span>{count} Butir Soal Pilihan Ganda</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check
                            className={`h-4 w-4 shrink-0 ${
                              isFeatured ? "text-blue-200" : "text-emerald-600"
                            }`}
                          />
                          <span>
                            {pkg.use_timer
                              ? `Timer ${pkg.duration_minutes} Menit`
                              : "Tanpa Batas Waktu"}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check
                            className={`h-4 w-4 shrink-0 ${
                              isFeatured ? "text-blue-200" : "text-emerald-600"
                            }`}
                          />
                          <span>
                            {pkg.package_type === "latihan"
                              ? "Pembahasan langsung per soal"
                              : "Kunci & pembahasan di akhir ujian"}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check
                            className={`h-4 w-4 shrink-0 ${
                              isFeatured ? "text-blue-200" : "text-emerald-600"
                            }`}
                          />
                          <span>Dapat dikerjakan berulang kali</span>
                        </li>
                      </ul>
                    </div>

                    <div className="mt-6 pt-2">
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
                          variant={isFeatured ? "outline" : "outline"}
                          className={`w-full ${
                            isFeatured
                              ? "border-white bg-white text-[#1D63EC] hover:bg-blue-50 hover:text-[#1552CC]"
                              : "border-slate-200 text-[#0A2558] hover:border-blue-200 hover:bg-blue-50/60"
                          }`}
                        >
                          {pkg.is_paid ? (
                            <>
                              <Lock className="h-4 w-4" />
                              Buka Akses Paket
                            </>
                          ) : (
                            <>
                              Mulai Gratis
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
            <div className="mx-auto mt-8 max-w-xl rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <p className="font-bold text-[#0A2558]">
                Paket soal siap diterbitkan melalui Panel Admin.
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Daftar akun sekarang atau masuk ke dashboard admin untuk mulai
                membuat paket soal.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Section 8: FAQ Accordion */}
      <section id="faq" className="py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#EFF6FF] px-4 py-1.5 text-sm font-bold text-[#1D63EC]">
              <HelpCircle className="h-4 w-4" />
              FAQ
            </span>
            <h2 className="text-2xl font-extrabold text-[#0A2558] sm:text-3xl">
              Pertanyaan yang{" "}
              <span className="text-[#1D63EC]">sering diajukan</span>
            </h2>
            <p className="text-sm text-slate-600">
              Informasi seputar pendaftaran, pembayaran manual, dan pengerjaan
              soal di KelasMateri.
            </p>
          </div>

          <div className="mt-9">
            <LandingFaqAccordion />
          </div>
        </div>
      </section>

      {/* Section 9: Bottom CTA Banner */}
      <section className="px-4 pb-16 sm:px-6">
        <div className="mx-auto max-w-5xl rounded-2xl border border-blue-100/80 bg-gradient-to-r from-[#EEF5FF] via-[#F3F8FF] to-[#F8FBFF] p-8 shadow-[0_14px_38px_rgba(15,23,42,0.05)] sm:p-11">
          <div className="max-w-2xl space-y-5">
            <div className="space-y-2">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                Mulai latihan hari ini, raih hasil terbaik dari sekarang.
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                Buat akun gratis sekarang dan langsung uji kemampuanmu lewat
                paket soal yang tersedia.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href={session ? dashboardHref : "/register"}
                className="w-full sm:w-auto"
              >
                <Button
                  size="lg"
                  className="w-full rounded-xl shadow-[0_10px_24px_rgba(29,99,236,0.28)] hover:shadow-[0_12px_28px_rgba(29,99,236,0.36)] sm:w-auto"
                >
                  {session ? "Buka Dashboard" : "Daftar Gratis"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto"
              >
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full rounded-xl border-slate-200 bg-white text-[#0F172A] shadow-[0_4px_14px_rgba(15,23,42,0.06)] hover:bg-slate-50 sm:w-auto"
                >
                  Hubungi Admin
                </Button>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Section 10: Clean Multi-Column Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white pt-12 pb-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <BrandLogo showTagline={false} />
              <p className="text-xs leading-relaxed text-slate-500">
                Platform latihan soal dan simulasi tryout CAT terarah untuk
                membantu persiapan ujian secara mandiri.
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-bold text-[#0A2558]">Navigasi</p>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li>
                  <a href="#keunggulan" className="hover:text-[#1D63EC]">
                    Keunggulan
                  </a>
                </li>
                <li>
                  <a href="#simulasi" className="hover:text-[#1D63EC]">
                    Simulasi CAT
                  </a>
                </li>
                <li>
                  <a href="#ambang-batas" className="hover:text-[#1D63EC]">
                    Ambang Batas
                  </a>
                </li>
                <li>
                  <a href="#paket-soal" className="hover:text-[#1D63EC]">
                    Paket Soal
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-bold text-[#0A2558]">Akun</p>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li>
                  <Link href="/login" className="hover:text-[#1D63EC]">
                    Masuk
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="hover:text-[#1D63EC]">
                    Daftar Gratis
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard" className="hover:text-[#1D63EC]">
                    Katalog Soal
                  </Link>
                </li>
                <li>
                  <Link
                    href="/dashboard/payment"
                    className="hover:text-[#1D63EC]"
                  >
                    Konfirmasi Pembayaran
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-bold text-[#0A2558]">Kontak Admin</p>
              <div className="space-y-2 text-xs text-slate-600">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 font-semibold text-[#1D63EC] hover:underline"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 shrink-0 text-[#1D63EC]"
                    aria-hidden="true"
                  >
                    <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
                    <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
                  </svg>
                  <span className="tabular-nums">+{waNumber}</span>
                </a>
                <p className="text-slate-500">
                  Layanan bantuan akses paket &amp; verifikasi pembayaran.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 rounded-xl border border-blue-100 bg-[#F2F7FF] px-5 py-3.5 text-center text-xs leading-relaxed text-slate-600">
            KelasMateri adalah platform bimbingan dan latihan soal independen
            untuk membantu persiapan peserta secara terstruktur dan bukan situs
            resmi pemerintah. Pendaftaran CASN resmi hanya melalui{" "}
            <a
              href="https://sscasn.bkn.go.id"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#1D63EC] hover:underline"
            >
              sscasn.bkn.go.id
            </a>
            .
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>&copy; {new Date().getFullYear()} KelasMateri. All rights reserved.</p>
            <p>Platform Latihan &amp; Simulasi CAT</p>
          </div>
        </div>
      </footer>

      <WhatsAppFloatingButton phoneNumber={settings?.whatsapp_number} />
    </div>
  );
}
