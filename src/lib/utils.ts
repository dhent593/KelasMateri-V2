import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { OptionKey, Question } from "@/types/database";

export interface QuestionOptionItem {
  key: OptionKey;
  text: string | null;
  imageUrl: string | null;
}

/**
 * Mengekstrak opsi pilihan ganda (A-E) dari sebuah soal dan menyaring opsi
 * kosong (opsi E hanya disertakan jika teks atau gambarnya terisi).
 */
export function getQuestionOptions(
  q: Pick<
    Question,
    | "option_a"
    | "option_b"
    | "option_c"
    | "option_d"
    | "option_e"
    | "option_a_image_url"
    | "option_b_image_url"
    | "option_c_image_url"
    | "option_d_image_url"
    | "option_e_image_url"
  >
): QuestionOptionItem[] {
  const all: QuestionOptionItem[] = [
    { key: "A", text: q.option_a, imageUrl: q.option_a_image_url ?? null },
    { key: "B", text: q.option_b, imageUrl: q.option_b_image_url ?? null },
    { key: "C", text: q.option_c, imageUrl: q.option_c_image_url ?? null },
    { key: "D", text: q.option_d, imageUrl: q.option_d_image_url ?? null },
    { key: "E", text: q.option_e, imageUrl: q.option_e_image_url ?? null },
  ];
  return all.filter((opt) => Boolean(opt.text?.trim() || opt.imageUrl));
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateID(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(dateStr));
}

export function formatDateTimeID(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(dateStr));
}

export function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    return "62" + digits.slice(1);
  }
  return digits;
}

export function isTimestampFutureOrNull(
  dateStr: string | null | undefined
): boolean {
  if (!dateStr) return true;
  return new Date(dateStr).getTime() > Date.now();
}

export function isTimestampExpired(
  dateStr: string | null | undefined
): boolean {
  if (!dateStr) return false;
  return new Date(dateStr).getTime() < Date.now();
}

export function isExamDurationExpired(
  startedAt: string,
  durationMinutes: number
): boolean {
  return (
    new Date(startedAt).getTime() + durationMinutes * 60 * 1000 < Date.now()
  );
}

export function buildStorageFileName(ext: string): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
}

export function getNowTimestamp(): number {
  return Date.now();
}

