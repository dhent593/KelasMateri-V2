"use client";

import * as React from "react";
import { Clock, Flag } from "lucide-react";

const SAMPLE_QUESTIONS = [
  {
    no: 1,
    tag: "TWK",
    text: "Pancasila sebagai dasar negara tercantum secara resmi dan sah dalam Pembukaan UUD 1945 alinea ke...",
    options: ["A. Pertama", "B. Kedua", "C. Ketiga", "D. Keempat"],
    defaultSelected: 3,
  },
  {
    no: 2,
    tag: "TIU",
    text: "Jika semua ASN wajib mematuhi kode etik, dan Raka adalah seorang ASN, maka simpulan yang tepat adalah...",
    options: [
      "A. Raka wajib mematuhi kode etik",
      "B. Sebagian ASN adalah Raka",
      "C. Kode etik dibuat khusus untuk Raka",
      "D. Tidak dapat disimpulkan",
    ],
    defaultSelected: 0,
  },
];

export function CatPreviewMockup() {
  const [activeQ, setActiveQ] = React.useState(0);
  const [picked, setPicked] = React.useState<Record<number, number>>({
    0: 3,
    1: 0,
  });

  const current = SAMPLE_QUESTIONS[activeQ];
  const selectedIdx = picked[activeQ] ?? current.defaultSelected;

  const gridItems = Array.from({ length: 20 }, (_, i) => i + 1);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_16px_44px_rgba(15,23,42,0.08)] space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="tabular-nums rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#1D63EC]">
            Soal No. {current.no} &bull; {current.tag}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800">
            <Flag className="h-3 w-3" />
            Ragu-ragu
          </span>
        </div>
        <div className="tabular-nums inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-[#0A2558]">
          <Clock className="h-3.5 w-3.5 text-[#1D63EC]" />
          <span>01:38:45</span>
        </div>
      </div>

      <p className="text-sm font-medium leading-relaxed text-slate-800">
        {current.text}
      </p>

      <div className="grid gap-2 sm:grid-cols-2">
        {current.options.map((opt, idx) => {
          const isActive = selectedIdx === idx;
          return (
            <button
              key={opt}
              type="button"
              onClick={() =>
                setPicked((prev) => ({ ...prev, [activeQ]: idx }))
              }
              className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? "border-[#1D63EC] bg-blue-50 text-[#0A2558] font-semibold"
                  : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      <div className="border-t border-slate-100 pt-3">
        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {gridItems.map((num) => {
            const isDoubt = num === 7 || num === 14;
            const isAnswered = num <= 12 && !isDoubt;
            const isSelected = num === current.no;
            let cls = "border-slate-200 bg-white text-slate-500";
            if (isDoubt) cls = "border-amber-300 bg-amber-400 text-white";
            else if (isAnswered) cls = "border-[#1D63EC] bg-[#1D63EC] text-white";

            return (
              <button
                key={num}
                type="button"
                onClick={() => {
                  if (num <= 2) setActiveQ(num - 1);
                }}
                className={`tabular-nums font-mono h-8 rounded-md border text-[11px] font-bold transition-transform cursor-pointer sm:h-7 ${cls} ${
                  isSelected ? "ring-2 ring-[#0A2558] ring-offset-1" : ""
                }`}
              >
                {num}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
