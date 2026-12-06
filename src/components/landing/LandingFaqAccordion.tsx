"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Apakah saya bisa mencoba soal gratis sebelum membeli paket?",
    answer:
      "Bisa. Setelah mendaftar akun gratis, Anda langsung dapat mengerjakan seluruh paket berlabel Gratis di dashboard tanpa perlu verifikasi pembayaran.",
  },
  {
    question: "Bagaimana sistem pembelian paket berbayar di KelasMateri?",
    answer:
      "KelasMateri memakai sistem beli per paket. Jika Anda membeli Paket A, maka hanya akses Paket A yang terbuka dan dapat langsung dikerjakan.",
  },
  {
    question: "Apakah paket soal yang sudah dibuka bisa dikerjakan berulang kali?",
    answer:
      "Ya, paket gratis maupun paket berbayar yang sudah terbuka dapat dikerjakan berulang kali, dan setiap riwayat skor akan tersimpan di halaman Profil & Nilai.",
  },
  {
    question: "Apakah KelasMateri bisa diakses lewat HP?",
    answer:
      "Bisa. Seluruh halaman, katalog soal, hingga simulasi CAT dirancang responsif agar tetap nyaman digunakan di HP, tablet, maupun laptop.",
  },
  {
    question: "Bagaimana cara melakukan pembayaran dan konfirmasi akses?",
    answer:
      "Buka menu Pembayaran di dashboard, transfer sesuai nominal paket ke Bank BRI atau DANA yang tertera, lalu unggah bukti transfer. Admin akan memverifikasi dan membuka akses paket Anda.",
  },
  {
    question: "Apa perbedaan mode Latihan dan mode Simulasi?",
    answer:
      "Pada mode Latihan, Anda dapat melihat kunci jawaban dan pembahasan langsung per nomor soal. Pada mode Simulasi, seluruh kunci jawaban dan pembahasan muncul setelah ujian selesai.",
  },
  {
    question: "Apakah semua paket soal menggunakan timer?",
    answer:
      "Tidak selalu. Pengaturan timer diatur per paket oleh admin — ada paket simulasi berdurasi hitung mundur dan ada paket latihan santai tanpa batas waktu.",
  },
  {
    question: "Bagaimana jika saya mengalami kendala akses atau lupa konfirmasi?",
    answer:
      "Anda dapat langsung menghubungi Admin melalui tombol Hubungi Admin via WhatsApp di halaman pembayaran atau ikon WhatsApp di pojok kanan bawah.",
  },
];

export function LandingFaqAccordion() {
  const [openIndices, setOpenIndices] = React.useState<number[]>([]);

  const leftItems = FAQ_ITEMS.slice(0, Math.ceil(FAQ_ITEMS.length / 2)).map(
    (item, idx) => ({ item, index: idx })
  );
  const rightItems = FAQ_ITEMS.slice(Math.ceil(FAQ_ITEMS.length / 2)).map(
    (item, idx) => ({
      item,
      index: idx + Math.ceil(FAQ_ITEMS.length / 2),
    })
  );

  function toggleItem(index: number) {
    setOpenIndices((prev) =>
      prev.includes(index)
        ? prev.filter((i) => i !== index)
        : [...prev, index]
    );
  }

  function renderCard(item: FaqItem, index: number) {
    const isOpen = openIndices.includes(index);
    return (
      <div
        key={item.question}
        className={`rounded-xl border bg-white transition-all duration-200 ${
          isOpen
            ? "border-blue-200 shadow-[0_10px_28px_rgba(29,99,236,0.08)]"
            : "border-slate-200/80 shadow-[0_6px_22px_rgba(15,23,42,0.04)] hover:border-blue-200 hover:shadow-[0_10px_28px_rgba(15,23,42,0.07)]"
        }`}
      >
        <button
          type="button"
          onClick={() => toggleItem(index)}
          aria-expanded={isOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left cursor-pointer"
        >
          <span className="text-sm font-bold text-[#0A2558]">
            {item.question}
          </span>
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${
              isOpen
                ? "bg-[#1D63EC] text-white"
                : "bg-blue-50 text-[#1D63EC]"
            }`}
          >
            {isOpen ? (
              <X className="h-3.5 w-3.5" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
          </span>
        </button>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
            isOpen
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <div className="border-t border-slate-100 px-5 py-3.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              {item.answer}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-3.5 md:grid-cols-2 md:items-start">
      <div className="flex flex-col gap-3.5">
        {leftItems.map(({ item, index }) => renderCard(item, index))}
      </div>
      <div className="flex flex-col gap-3.5">
        {rightItems.map(({ item, index }) => renderCard(item, index))}
      </div>
    </div>
  );
}
