"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  MinusCircle,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTimeID, getQuestionOptions } from "@/lib/utils";
import type {
  ExamAttempt,
  Package,
  QuestionWithAnswer,
} from "@/types/database";

interface ExamResultClientProps {
  pkg: Package;
  attempt: ExamAttempt;
  questions: QuestionWithAnswer[];
}

export function ExamResultClient({
  pkg,
  attempt,
  questions,
}: ExamResultClientProps) {
  const [filter, setFilter] = React.useState<"all" | "correct" | "wrong">(
    "all"
  );

  const answersMap = attempt.answers_json || {};
  const passed = Number(attempt.score) >= pkg.passing_grade;

  const wrongOrEmptyCount = Math.max(
    0,
    attempt.total_questions - attempt.correct_count
  );

  const filteredQuestions = questions.filter((q) => {
    const userChoice = answersMap[q.id];
    const correctOption = q.question_answers?.correct_option;
    const isCorrect = Boolean(correctOption && userChoice === correctOption);
    if (filter === "correct") return isCorrect;
    if (filter === "wrong") return !isCorrect;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D63EC] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Katalog Paket
          </Link>
          <h1 className="text-2xl font-extrabold text-[#0A2558]">
            Hasil &amp; Pembahasan: {pkg.title}
          </h1>
          <p className="text-xs text-slate-500">
            Diselesaikan pada {formatDateTimeID(attempt.finished_at)}
          </p>
        </div>

        <Link href={`/dashboard/exam/${pkg.id}`}>
          <Button>
            <RotateCcw className="h-4 w-4" />
            Kerjakan Ulang
          </Button>
        </Link>
      </div>

      {/* Score Summary Banner */}
      <Card className="overflow-hidden border-slate-200">
        <div className="bg-[#0A2558] p-6 text-white sm:flex sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-300" />
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                Rekap Evaluasi Ujian
              </span>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="tabular-nums font-mono text-4xl font-extrabold">
                {Number(attempt.score)}
              </span>
              <span className="tabular-nums text-sm text-blue-200">/ 100</span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3 sm:mt-0">
            <div className="rounded-lg bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[11px] text-blue-200">Benar</p>
              <p className="tabular-nums font-mono text-lg font-extrabold text-emerald-300">
                {attempt.correct_count}
              </p>
            </div>
            <div className="rounded-lg bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[11px] text-blue-200">Salah / Kosong</p>
              <p className="tabular-nums font-mono text-lg font-extrabold text-red-300">
                {wrongOrEmptyCount}
              </p>
            </div>
            <div className="rounded-lg bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[11px] text-blue-200">
                Status (PG {pkg.passing_grade}%)
              </p>
              <p
                className={`text-sm font-extrabold mt-1 ${
                  passed ? "text-emerald-300" : "text-amber-300"
                }`}
              >
                {passed ? "Lulus Target" : "Perlu Latihan Lagi"}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-[#0A2558]">
          Pembahasan Kunci Jawaban
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              filter === "all"
                ? "bg-[#1D63EC] text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            Semua ({questions.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("correct")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              filter === "correct"
                ? "bg-emerald-600 text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            Benar ({attempt.correct_count})
          </button>
          <button
            type="button"
            onClick={() => setFilter("wrong")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              filter === "wrong"
                ? "bg-red-600 text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            Salah / Kosong ({wrongOrEmptyCount})
          </button>
        </div>
      </div>

      {/* Detailed Explanations */}
      <div className="space-y-4">
        {filteredQuestions.map((q) => {
          const userChoice = answersMap[q.id];
          const correctOption = q.question_answers?.correct_option;
          const explanation = q.question_answers?.explanation || "";
          const isCorrect = Boolean(correctOption && userChoice === correctOption);
          const options = getQuestionOptions(q);

          return (
            <Card key={q.id}>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="navy">No. {q.order_num}</Badge>
                    {isCorrect ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Benar
                      </Badge>
                    ) : userChoice ? (
                      <Badge variant="destructive">
                        <XCircle className="h-3.5 w-3.5" />
                        Salah (Anda pilih {userChoice})
                      </Badge>
                    ) : (
                      <Badge variant="warning">
                        <MinusCircle className="h-3.5 w-3.5" />
                        Tidak Dijawab
                      </Badge>
                    )}
                  </div>
                  {correctOption && (
                    <span className="text-xs font-bold text-emerald-700">
                      Kunci Jawaban: {correctOption}
                    </span>
                  )}
                </div>

                <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-slate-900">
                  {q.question_text}
                </p>

                {q.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={q.image_url}
                    alt={`Gambar soal ${q.order_num}`}
                    className="max-h-56 rounded-lg border border-slate-200 object-contain"
                  />
                )}

                <div className="grid gap-2 sm:grid-cols-2">
                  {options.map((opt) => {
                    const isKey = opt.key === correctOption;
                    const isWrongPicked = opt.key === userChoice && !isKey;
                    return (
                      <div
                        key={opt.key}
                        className={`space-y-2 rounded-lg border px-3 py-2 text-xs sm:text-sm ${
                          isKey
                            ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-950"
                            : isWrongPicked
                            ? "border-red-300 bg-red-50 text-red-900"
                            : "border-slate-200 bg-slate-50/50 text-slate-700"
                        }`}
                      >
                        <div>
                          <span className="mr-1.5 font-bold">{opt.key}.</span>
                          {opt.text?.trim() ? (
                            opt.text
                          ) : (
                            <span className="italic text-slate-400">
                              (Gambar)
                            </span>
                          )}
                        </div>
                        {opt.imageUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={opt.imageUrl}
                            alt={`Gambar opsi ${opt.key}`}
                            className="max-h-32 rounded-md border border-slate-200 bg-white object-contain"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                  <p className="font-bold text-[#0A2558]">Pembahasan:</p>
                  <p className="mt-1 whitespace-pre-line">
                    {explanation || "Tidak ada catatan pembahasan tambahan."}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
