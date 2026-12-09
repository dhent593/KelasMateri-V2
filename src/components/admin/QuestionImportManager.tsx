"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import Papa from "papaparse";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { OptionKey, Package } from "@/types/database";

interface QuestionImportManagerProps {
  pkg: Package;
  startingOrderNum: number;
}

interface ParsedRow {
  rowNumber: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e: string | null;
  option_a_image_url: string | null;
  option_b_image_url: string | null;
  option_c_image_url: string | null;
  option_d_image_url: string | null;
  option_e_image_url: string | null;
  correct_option: OptionKey | "";
  explanation: string;
  image_url: string | null;
  errors: string[];
}

function normalizeHeaderKey(key: string): string {
  return key
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "_");
}

function mapRawRow(
  raw: Record<string, unknown>,
  rowNumber: number
): ParsedRow {
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    normalized[normalizeHeaderKey(k)] = String(v ?? "").trim();
  }

  const question_text =
    normalized["pertanyaan"] ||
    normalized["soal"] ||
    normalized["question_text"] ||
    "";
  const option_a = normalized["opsi_a"] || normalized["a"] || "";
  const option_b = normalized["opsi_b"] || normalized["b"] || "";
  const option_c = normalized["opsi_c"] || normalized["c"] || "";
  const option_d = normalized["opsi_d"] || normalized["d"] || "";
  const option_e_raw = normalized["opsi_e"] || normalized["e"] || "";
  const option_e = option_e_raw ? option_e_raw : null;

  const option_a_image_url =
    normalized["opsi_a_image"] ||
    normalized["option_a_image_url"] ||
    normalized["gambar_a"] ||
    null;
  const option_b_image_url =
    normalized["opsi_b_image"] ||
    normalized["option_b_image_url"] ||
    normalized["gambar_b"] ||
    null;
  const option_c_image_url =
    normalized["opsi_c_image"] ||
    normalized["option_c_image_url"] ||
    normalized["gambar_c"] ||
    null;
  const option_d_image_url =
    normalized["opsi_d_image"] ||
    normalized["option_d_image_url"] ||
    normalized["gambar_d"] ||
    null;
  const option_e_image_url =
    normalized["opsi_e_image"] ||
    normalized["option_e_image_url"] ||
    normalized["gambar_e"] ||
    null;

  const kunciRaw = (
    normalized["kunci"] ||
    normalized["kunci_jawaban"] ||
    normalized["correct_option"] ||
    ""
  )
    .toUpperCase()
    .trim();

  const explanation =
    normalized["pembahasan"] || normalized["explanation"] || "";
  const image_url_raw =
    normalized["image_url"] || normalized["gambar"] || "";
  const image_url = image_url_raw ? image_url_raw : null;

  const errors: string[] = [];
  if (!question_text) errors.push("Pertanyaan kosong");
  if (!option_a && !option_a_image_url) errors.push("Opsi A kosong");
  if (!option_b && !option_b_image_url) errors.push("Opsi B kosong");
  if (!option_c && !option_c_image_url) errors.push("Opsi C kosong");
  if (!option_d && !option_d_image_url) errors.push("Opsi D kosong");

  const validKeys = ["A", "B", "C", "D", "E"];
  if (!validKeys.includes(kunciRaw)) {
    errors.push("Kunci harus A, B, C, D, atau E");
  } else if (kunciRaw === "E" && !option_e && !option_e_image_url) {
    errors.push("Kunci E tidak valid karena Opsi E kosong");
  }

  return {
    rowNumber,
    question_text,
    option_a,
    option_b,
    option_c,
    option_d,
    option_e,
    option_a_image_url,
    option_b_image_url,
    option_c_image_url,
    option_d_image_url,
    option_e_image_url,
    correct_option: validKeys.includes(kunciRaw)
      ? (kunciRaw as OptionKey)
      : "",
    explanation,
    image_url,
    errors,
  };
}

export function QuestionImportManager({
  pkg,
  startingOrderNum,
}: QuestionImportManagerProps) {
  const router = useRouter();
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [rows, setRows] = React.useState<ParsedRow[]>([]);
  const [dragActive, setDragActive] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const validRows = rows.filter((r) => r.errors.length === 0);
  const invalidRows = rows.filter((r) => r.errors.length > 0);

  function downloadTemplate(format: "xlsx" | "csv") {
    const sampleRows = [
      {
        pertanyaan:
          "Ibu kota negara Indonesia yang baru menurut UU IKN berada di provinsi...",
        opsi_a: "Kalimantan Barat",
        opsi_b: "Kalimantan Tengah",
        opsi_c: "Kalimantan Timur",
        opsi_d: "Kalimantan Selatan",
        opsi_e: "Kalimantan Utara",
        kunci: "C",
        pembahasan:
          "Ibu Kota Nusantara (IKN) terletak di sebagian wilayah Kabupaten Penajam Paser Utara dan Kutai Kartanegara, Kalimantan Timur.",
        image_url: "",
        opsi_a_image: "",
        opsi_b_image: "",
        opsi_c_image: "",
        opsi_d_image: "",
        opsi_e_image: "",
      },
      {
        pertanyaan: "Hasil dari 15 x 4 + 12 adalah...",
        opsi_a: "62",
        opsi_b: "72",
        opsi_c: "82",
        opsi_d: "92",
        opsi_e: "",
        kunci: "B",
        pembahasan: "Perkalian dikerjakan dahulu: (15 x 4) + 12 = 60 + 12 = 72.",
        image_url: "",
        opsi_a_image: "",
        opsi_b_image: "",
        opsi_c_image: "",
        opsi_d_image: "",
        opsi_e_image: "",
      },
    ];

    if (format === "csv") {
      const csv = Papa.unparse(sampleRows);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "template-soal-kelasmateri.csv";
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Soal");
    XLSX.writeFile(wb, "template-soal-kelasmateri.xlsx");
  }

  function processFile(file: File) {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !["xlsx", "xls", "csv"].includes(ext)) {
      toast.error("Format file harus .xlsx, .xls, atau .csv.");
      return;
    }

    setFileName(file.name);

    if (ext === "csv") {
      Papa.parse<Record<string, unknown>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const parsed = results.data.map((raw, idx) =>
            mapRawRow(raw, idx + 2)
          );
          setRows(parsed);
          toast.success(`Berhasil membaca ${parsed.length} baris dari CSV.`);
        },
        error: () => {
          toast.error("Gagal membaca file CSV.");
        },
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheet = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheet];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(
          worksheet,
          { defval: "" }
        );
        const parsed = json.map((raw, idx) => mapRawRow(raw, idx + 2));
        setRows(parsed);
        toast.success(`Berhasil membaca ${parsed.length} baris dari Excel.`);
      } catch {
        toast.error("Gagal membaca file Excel. Pastikan format file valid.");
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function handleSaveAll() {
    if (validRows.length === 0) {
      toast.error("Tidak ada baris soal yang valid untuk disimpan.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();

      const questionsToInsert = validRows.map((r, index) => ({
        package_id: pkg.id,
        order_num: startingOrderNum + index,
        question_text: r.question_text,
        image_url: r.image_url,
        option_a: r.option_a,
        option_b: r.option_b,
        option_c: r.option_c,
        option_d: r.option_d,
        option_e: r.option_e,
        option_a_image_url: r.option_a_image_url,
        option_b_image_url: r.option_b_image_url,
        option_c_image_url: r.option_c_image_url,
        option_d_image_url: r.option_d_image_url,
        option_e_image_url: r.option_e_image_url,
      }));

      const { data: insertedQuestions, error: insertError } = await supabase
        .from("questions")
        .insert(questionsToInsert)
        .select("id, order_num");

      if (insertError) throw insertError;

      const sortedInserted = [...(insertedQuestions ?? [])].sort(
        (a, b) => a.order_num - b.order_num
      );

      const answersToInsert = sortedInserted.map((q, idx) => ({
        question_id: q.id,
        correct_option: validRows[idx].correct_option as OptionKey,
        explanation: validRows[idx].explanation,
      }));

      if (answersToInsert.length > 0) {
        const { error: ansError } = await supabase
          .from("question_answers")
          .insert(answersToInsert);
        if (ansError) throw ansError;
      }

      toast.success(
        `${validRows.length} soal berhasil diimpor ke paket "${pkg.title}".`
      );
      router.push(`/admin/packages/${pkg.id}/questions`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan soal ke database."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            href={`/admin/packages/${pkg.id}/questions`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D63EC] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Daftar Soal
          </Link>
          <h1 className="text-2xl font-extrabold text-[#0A2558]">
            Import Soal Massal: {pkg.title}
          </h1>
          <p className="text-sm text-slate-600">
            Unggah file Excel (.xlsx) atau CSV sesuai template baku, lalu
            tinjau validasinya sebelum disimpan.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => downloadTemplate("xlsx")}>
            <Download className="h-4 w-4 text-emerald-600" />
            Template Excel (.xlsx)
          </Button>
          <Button variant="outline" onClick={() => downloadTemplate("csv")}>
            <Download className="h-4 w-4" />
            Template CSV
          </Button>
        </div>
      </div>

      {/* Drag & Drop Zone */}
      <Card>
        <CardContent className="p-6">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) processFile(file);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
              dragActive
                ? "border-[#1D63EC] bg-blue-50/70"
                : "border-slate-300 bg-slate-50/60 hover:border-blue-300"
            }`}
          >
            <UploadCloud className="h-10 w-10 text-[#1D63EC]" />
            <p className="mt-3 text-sm font-bold text-[#0A2558]">
              {fileName
                ? `File terpilih: ${fileName}`
                : "Seret & lepas file Excel/CSV di sini, atau klik untuk memilih"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Kolom baku: pertanyaan, opsi_a, opsi_b, opsi_c, opsi_d, opsi_e
              (opsional), kunci, pembahasan, image_url (opsional),
              opsi_a_image s.d. opsi_e_image (opsional)
            </p>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) processFile(f);
              }}
              className="hidden"
            />
          </label>
        </CardContent>
      </Card>

      {/* Preview & Validation Table */}
      {rows.length > 0 && (
        <Card>
          <CardHeader className="flex flex-col justify-between gap-4 border-b border-slate-100 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-[#1D63EC]" />
                Preview &amp; Validasi Soal
              </CardTitle>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge variant="secondary">Total: {rows.length} baris</Badge>
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Valid: {validRows.length}
                </Badge>
                {invalidRows.length > 0 && (
                  <Badge variant="destructive">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Error: {invalidRows.length}
                  </Badge>
                )}
              </div>
            </div>

            <Button
              onClick={handleSaveAll}
              disabled={saving || validRows.length === 0}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan {validRows.length} Soal Valid ke Database
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Baris</th>
                    <th className="px-4 py-3">Pertanyaan</th>
                    <th className="px-4 py-3">Opsi</th>
                    <th className="px-4 py-3">Kunci</th>
                    <th className="px-4 py-3">Status Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => {
                    const hasError = row.errors.length > 0;
                    return (
                      <tr
                        key={row.rowNumber}
                        className={
                          hasError ? "bg-red-50/70" : "hover:bg-slate-50/60"
                        }
                      >
                        <td className="px-4 py-3 font-mono font-semibold text-slate-600">
                          #{row.rowNumber}
                        </td>
                        <td className="max-w-xs px-4 py-3">
                          <p className="line-clamp-2 font-medium text-slate-900">
                            {row.question_text || "(kosong)"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div>
                            A: {row.option_a || (row.option_a_image_url ? "[Gambar]" : "-")}
                          </div>
                          <div>
                            B: {row.option_b || (row.option_b_image_url ? "[Gambar]" : "-")}
                          </div>
                          <div>
                            C: {row.option_c || (row.option_c_image_url ? "[Gambar]" : "-")}
                          </div>
                          <div>
                            D: {row.option_d || (row.option_d_image_url ? "[Gambar]" : "-")}
                          </div>
                          {(row.option_e || row.option_e_image_url) && (
                            <div>
                              E: {row.option_e || "[Gambar]"}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={hasError ? "destructive" : "default"}>
                            {row.correct_option || "-"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {hasError ? (
                            <div className="space-y-1 text-xs font-semibold text-red-700">
                              {row.errors.map((err) => (
                                <div key={err}>• {err}</div>
                              ))}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Siap disimpan
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
