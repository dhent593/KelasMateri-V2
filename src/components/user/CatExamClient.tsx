"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Lightbulb,
  Loader2,
  Send,
  XCircle,
  ZoomIn,
} from "lucide-react";
import { toast } from "sonner";
import { getQuestionOptions } from "@/lib/utils";
import {
  checkPracticeAnswerAction,
  saveExamDraftAction,
  submitExamAttemptAction,
} from "@/app/dashboard/exam/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { OptionKey, Package, Question } from "@/types/database";

interface CatExamClientProps {
  attemptId: string;
  startedAt: string;
  pkg: Package;
  questions: Question[];
  initialAnswers: Record<string, OptionKey>;
}

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function CatExamClient({
  attemptId,
  startedAt,
  pkg,
  questions,
  initialAnswers,
}: CatExamClientProps) {
  const router = useRouter();

  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] =
    React.useState<Record<string, OptionKey>>(initialAnswers);
  const [doubtfulIds, setDoubtfulIds] = React.useState<string[]>([]);
  const [revealed, setRevealed] = React.useState<
    Record<string, { correct_option: OptionKey; explanation: string }>
  >({});
  const [checkingId, setCheckingId] = React.useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [zoomImageUrl, setZoomImageUrl] = React.useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = React.useState<number>(() => {
    if (!pkg.use_timer) return 0;
    const endTime =
      new Date(startedAt).getTime() + pkg.duration_minutes * 60 * 1000;
    return Math.max(0, Math.floor((endTime - Date.now()) / 1000));
  });

  const autoSubmittedRef = React.useRef(false);
  const answersRef = React.useRef(answers);

  React.useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // Auto-save draft answers to Supabase with short debounce
  React.useEffect(() => {
    const timer = setTimeout(() => {
      void saveExamDraftAction({ attemptId, answers });
    }, 400);
    return () => clearTimeout(timer);
  }, [attemptId, answers]);

  const handleFinalSubmit = React.useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await submitExamAttemptAction({
        attemptId,
        answers: answersRef.current,
      });

      if (!res.ok) {
        toast.error(res.error);
        setSubmitting(false);
        return;
      }

      toast.success("Ujian selesai! Memuat hasil dan pembahasan...");
      router.push(`/dashboard/exam/${res.packageId}/result/${res.attemptId}`);
      router.refresh();
    } catch {
      toast.error("Gagal mengirim jawaban ujian.");
      setSubmitting(false);
    }
  }, [attemptId, router, submitting]);

  // Timer countdown
  React.useEffect(() => {
    if (!pkg.use_timer) return;

    const endTime =
      new Date(startedAt).getTime() + pkg.duration_minutes * 60 * 1000;

    const tick = () => {
      const left = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
      setRemainingSeconds(left);
      if (left <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        toast.info("Waktu habis! Jawaban Anda otomatis dikumpulkan.");
        void handleFinalSubmit();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [pkg.use_timer, pkg.duration_minutes, startedAt, handleFinalSubmit]);

  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const unansweredCount = questions.length - answeredCount;

  function selectOption(questionId: string, option: OptionKey) {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  }

  function toggleDoubtful(questionId: string) {
    setDoubtfulIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  }

  async function handleCheckPractice(questionId: string) {
    setCheckingId(questionId);
    try {
      const res = await checkPracticeAnswerAction({ attemptId, questionId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setRevealed((prev) => ({
        ...prev,
        [questionId]: {
          correct_option: res.correct_option,
          explanation: res.explanation,
        },
      }));
    } catch {
      toast.error("Gagal memuat kunci jawaban.");
    } finally {
      setCheckingId(null);
    }
  }

  if (!currentQuestion) {
    return null;
  }

  const options = getQuestionOptions(currentQuestion);

  const selectedOption = answers[currentQuestion.id];
  const practiceReveal = revealed[currentQuestion.id];
  const isDoubtful = doubtfulIds.includes(currentQuestion.id);

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-extrabold text-[#0A2558]">
              {pkg.title}
            </h1>
            <Badge variant="secondary">
              {pkg.package_type === "latihan"
                ? "Mode Latihan"
                : "Mode Simulasi"}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Terjawab {answeredCount} dari {questions.length} soal
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {pkg.use_timer ? (
            <div
              className={`tabular-nums inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 font-mono text-sm font-bold ${
                remainingSeconds <= 300
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-blue-200 bg-blue-50 text-[#0A2558]"
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatSeconds(remainingSeconds)}</span>
            </div>
          ) : (
            <Badge variant="secondary" className="py-1.5 px-3">
              Tanpa Batas Waktu
            </Badge>
          )}

          <Button
            type="button"
            variant="navy"
            disabled={submitting}
            onClick={() => setConfirmOpen(true)}
          >
            <Send className="h-4 w-4" />
            Selesai Ujian
          </Button>
        </div>
      </div>

      {/* Main CAT Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Question Card */}
        <div className="lg:col-span-8 space-y-4">
          <Card>
            <CardContent className="p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="tabular-nums inline-flex items-center rounded-lg bg-[#0A2558] px-3 py-1 text-xs font-bold text-white">
                  Soal No. {currentIndex + 1} / {questions.length}
                </span>

                <button
                  type="button"
                  onClick={() => toggleDoubtful(currentQuestion.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isDoubtful
                      ? "border-amber-300 bg-amber-50 text-amber-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {isDoubtful ? "Ditandai Ragu-ragu" : "Ragu-ragu"}
                </button>
              </div>

              <div className="whitespace-pre-line text-base leading-relaxed font-medium text-slate-900">
                {currentQuestion.question_text}
              </div>

              {currentQuestion.image_url && (
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentQuestion.image_url}
                    alt={`Gambar soal ${currentIndex + 1}`}
                    onClick={() => setZoomImageUrl(currentQuestion.image_url)}
                    className="max-h-72 cursor-zoom-in rounded-lg border border-slate-200 object-contain"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Klik gambar untuk memperbesar
                  </p>
                </div>
              )}

              {/* Options */}
              <div className="space-y-2.5 pt-1">
                {options.map((opt) => {
                  const isPicked = selectedOption === opt.key;
                  const isCorrectRevealed =
                    practiceReveal?.correct_option === opt.key;
                  const isWrongPicked =
                    Boolean(practiceReveal) && isPicked && !isCorrectRevealed;

                  return (
                    <div key={opt.key} className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          selectOption(currentQuestion.id, opt.key)
                        }
                        className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-colors cursor-pointer ${
                          isCorrectRevealed
                            ? "border-emerald-400 bg-emerald-50 text-emerald-950"
                            : isWrongPicked
                            ? "border-red-400 bg-red-50 text-red-950"
                            : isPicked
                            ? "border-[#1D63EC] bg-blue-50/80 text-[#0A2558]"
                            : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                            isCorrectRevealed
                              ? "bg-emerald-600 text-white"
                              : isWrongPicked
                              ? "bg-red-600 text-white"
                              : isPicked
                              ? "bg-[#1D63EC] text-white"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {opt.key}
                        </span>
                        <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                          {opt.text?.trim() && (
                            <p className="leading-relaxed">{opt.text}</p>
                          )}
                          {opt.imageUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={opt.imageUrl}
                              alt={`Gambar opsi ${opt.key}`}
                              className="max-h-44 rounded-lg border border-slate-200 bg-white object-contain"
                            />
                          )}
                        </div>
                      </button>

                      {opt.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setZoomImageUrl(opt.imageUrl)}
                          title={`Perbesar gambar opsi ${opt.key}`}
                          className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white/95 px-2 py-1 text-[11px] font-semibold text-slate-600 shadow-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <ZoomIn className="h-3.5 w-3.5" />
                          Perbesar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Latihan Mode: Check Answer Button & Instant Explanation */}
              {pkg.package_type === "latihan" && (
                <div className="pt-2 space-y-3">
                  {selectedOption && !practiceReveal && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={checkingId === currentQuestion.id}
                      onClick={() => handleCheckPractice(currentQuestion.id)}
                      className="border-blue-200 bg-blue-50/60 text-[#1D63EC] hover:bg-blue-100"
                    >
                      {checkingId === currentQuestion.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Lightbulb className="h-4 w-4" />
                      )}
                      Lihat Kunci &amp; Pembahasan
                    </Button>
                  )}

                  {practiceReveal && (
                    <div
                      className={`rounded-xl border p-4 space-y-2 ${
                        selectedOption === practiceReveal.correct_option
                          ? "border-emerald-200 bg-emerald-50"
                          : "border-amber-200 bg-amber-50"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-bold">
                        {selectedOption === practiceReveal.correct_option ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            <span className="text-emerald-900">
                              Jawaban Benar! (Kunci:{" "}
                              {practiceReveal.correct_option})
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4 text-red-600" />
                            <span className="text-slate-900">
                              Kurang Tepat — Kunci Jawaban:{" "}
                              {practiceReveal.correct_option}
                            </span>
                          </>
                        )}
                      </div>
                      {practiceReveal.explanation && (
                        <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700 sm:text-sm">
                          {practiceReveal.explanation}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Navigation Footer */}
              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Sebelumnya
                </Button>

                {currentIndex < questions.length - 1 ? (
                  <Button
                    type="button"
                    onClick={() =>
                      setCurrentIndex((i) =>
                        Math.min(questions.length - 1, i + 1)
                      )
                    }
                  >
                    Selanjutnya
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="navy"
                    onClick={() => setConfirmOpen(true)}
                  >
                    Selesai Ujian
                    <Send className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Question Number Grid */}
        <div className="lg:col-span-4">
          <Card className="sticky top-24">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0A2558]">
                  Navigasi Nomor Soal
                </h2>
                <span className="text-xs text-slate-500">
                  {questions.length} Soal
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isAnswered = Boolean(answers[q.id]);
                  const isDoubt = doubtfulIds.includes(q.id);

                  let colorClass =
                    "border-slate-200 bg-white text-slate-700 hover:bg-slate-50";
                  if (isDoubt) {
                    colorClass =
                      "border-amber-300 bg-amber-100 text-amber-900";
                  } else if (isAnswered) {
                    colorClass = "border-[#1D63EC] bg-[#1D63EC] text-white";
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`tabular-nums font-mono h-10 rounded-lg border text-xs font-bold transition-all cursor-pointer ${colorClass} ${
                        isCurrent ? "ring-2 ring-[#0A2558] ring-offset-1" : ""
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded bg-[#1D63EC]" />
                  <span>Sudah Dijawab ({answeredCount})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded border border-amber-300 bg-amber-100" />
                  <span>Ragu-ragu ({doubtfulIds.length})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded border border-slate-200 bg-white" />
                  <span>Belum Dijawab ({unansweredCount})</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirm Submit Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent onClose={() => setConfirmOpen(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Selesaikan Ujian Sekarang?
            </DialogTitle>
            <DialogDescription>
              Anda telah menjawab <strong>{answeredCount}</strong> dari{" "}
              <strong>{questions.length}</strong> soal.
              {unansweredCount > 0 &&
                ` Masih ada ${unansweredCount} soal yang belum dijawab.`}
            </DialogDescription>
          </DialogHeader>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setConfirmOpen(false)}
            >
              Lanjut Kerjakan
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={handleFinalSubmit}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Ya, Kumpulkan Jawaban
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Image Lightbox */}
      <Dialog
        open={Boolean(zoomImageUrl)}
        onOpenChange={(open) => {
          if (!open) setZoomImageUrl(null);
        }}
      >
        <DialogContent
          onClose={() => setZoomImageUrl(null)}
          className="max-w-3xl p-4"
        >
          {zoomImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={zoomImageUrl}
              alt="Perbesaran gambar soal"
              className="mx-auto max-h-[80vh] w-full object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
