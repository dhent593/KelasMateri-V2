"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Radio,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  getLiveParticipantPayloadAction,
  submitLiveAnswerAction,
  type LiveParticipantPayload,
} from "@/app/live/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { LiveSession, OptionKey } from "@/types/database";

function formatSecs(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function UserLiveRoomClient({
  initialData,
}: {
  initialData: LiveParticipantPayload;
}) {
  const [data, setData] = React.useState<LiveParticipantPayload>(initialData);
  const [selfIndex, setSelfIndex] = React.useState(() => {
    if (
      initialData.session.mode === "self_paced" &&
      initialData.questions.length > 0
    ) {
      const answeredIds = new Set(
        initialData.myAnswers.map((a) => a.question_id)
      );
      const firstUnanswered = initialData.questions.findIndex(
        (q) => !answeredIds.has(q.id)
      );
      return firstUnanswered >= 0 ? firstUnanswered : 0;
    }
    return 0;
  });
  const [submittingQId, setSubmittingQId] = React.useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = React.useState(0);
  const [zoomImageUrl, setZoomImageUrl] = React.useState<string | null>(null);

  const serverOffsetRef = React.useRef(0);
  React.useEffect(() => {
    serverOffsetRef.current = data.serverNowMs - Date.now();
  }, [data.serverNowMs]);

  const { session, participant, participants, questions, myAnswers, solutions } =
    data;

  const refreshPayload = React.useCallback(async () => {
    const res = await getLiveParticipantPayloadAction(session.room_code);
    if (res.ok) {
      setData(res.data);
    }
  }, [session.room_code]);

  // Countdown timer sinkron dengan server
  React.useEffect(() => {
    if (session.status !== "in_progress" || !session.question_started_at) {
      return;
    }

    const totalMs =
      session.mode === "host_paced"
        ? session.seconds_per_question * 1000
        : session.total_duration_minutes * 60 * 1000;
    const endMs = new Date(session.question_started_at).getTime() + totalMs;

    const tick = () => {
      const approxServerNow = Date.now() + serverOffsetRef.current;
      setRemainingSeconds(
        Math.max(0, Math.ceil((endMs - approxServerNow) / 1000))
      );
    };

    const initTimer = setTimeout(tick, 0);
    const interval = setInterval(tick, 500);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [
    session.status,
    session.mode,
    session.question_started_at,
    session.seconds_per_question,
    session.total_duration_minutes,
  ]);

  // Supabase Realtime: dengarkan perubahan live_sessions (start/next/review/finish) dan live_participants
  React.useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`live-user-${session.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "live_sessions",
          filter: `id=eq.${session.id}`,
        },
        (payload) => {
          const nextSession = payload.new as LiveSession;
          setData((prev) => ({ ...prev, session: nextSession }));
          void refreshPayload();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "live_participants",
          filter: `session_id=eq.${session.id}`,
        },
        () => {
          void refreshPayload();
        }
      )
      .subscribe();

    const fallbackInterval = setInterval(() => {
      if (session.status !== "finished") {
        void refreshPayload();
      }
    }, 4500);

    return () => {
      clearInterval(fallbackInterval);
      void supabase.removeChannel(channel);
    };
  }, [session.id, session.status, refreshPayload]);

  const displayRemainingSeconds =
    session.status === "in_progress" && session.question_started_at
      ? remainingSeconds
      : 0;

  const answerMap = new Map(myAnswers.map((a) => [a.question_id, a]));
  const totalQuestionsCount = Array.isArray(session.question_ids)
    ? session.question_ids.length
    : questions.length;

  async function handleSelectOption(questionId: string, option: OptionKey) {
    if (answerMap.has(questionId) || submittingQId) return;

    setSubmittingQId(questionId);
    try {
      const res = await submitLiveAnswerAction({
        sessionId: session.id,
        questionId,
        selectedOption: option,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      setData((prev) => ({
        ...prev,
        myAnswers: [...prev.myAnswers, res.answer],
        participant: {
          ...prev.participant,
          total_score: res.totalScore,
          correct_count: res.correctCount,
          answered_count: res.answeredCount,
        },
      }));

      if (session.mode === "host_paced") {
        toast.success("Jawaban terkunci! Menunggu soal berikutnya.");
      }
    } catch {
      toast.error("Gagal mengirim jawaban.");
    } finally {
      setSubmittingQId(null);
    }
  }

  const myRank =
    participants.findIndex((p) => p.id === participant.id) + 1 || 1;

  // ---------------------------------------------------------------------------
  // 1. LOBBY VIEW
  // ---------------------------------------------------------------------------
  if (session.status === "lobby") {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard/live"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D63EC] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Keluar Lobby
          </Link>
          <span className="rounded-lg bg-[#0A2558] px-3 py-1 font-mono text-xs font-bold tracking-widest text-white">
            {session.room_code}
          </span>
        </div>

        <Card className="overflow-hidden border-blue-200">
          <div className="bg-[#0A2558] p-6 text-center text-white space-y-2">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-200">
              <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-300" />
              <span>Terhubung ke Lobby</span>
            </div>
            <h1 className="text-2xl font-extrabold">{session.title}</h1>
            <p className="text-xs text-blue-200">
              {totalQuestionsCount} Soal &bull;{" "}
              {session.mode === "host_paced"
                ? `Kahoot Per Soal (${session.seconds_per_question} detik/soal)`
                : `Serentak Bebas (${session.total_duration_minutes} menit)`}{" "}
              &bull;{" "}
              {session.scoring_mode === "speed_bonus"
                ? "Speed Bonus"
                : "Skor Standar"}
            </p>
          </div>

          <CardContent className="p-6 space-y-5">
            <div className="flex flex-col items-center justify-center rounded-xl border border-blue-100 bg-blue-50/70 p-5 text-center space-y-2">
              <Loader2 className="h-6 w-6 animate-spin text-[#1D63EC]" />
              <p className="text-sm font-bold text-[#0A2558]">
                Halo, {participant.display_name}!
              </p>
              <p className="text-xs text-slate-600">
                Menunggu Admin menekan tombol <strong>Mulai</strong>. Layar Anda
                akan otomatis berpindah secara serentak.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#0A2558]">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-[#1D63EC]" />
                  Peserta Bergabung ({participants.length})
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {participants.map((p) => (
                  <span
                    key={p.id}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      p.id === participant.id
                        ? "bg-[#1D63EC] text-white"
                        : "border border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {p.display_name}
                    {p.id === participant.id ? " (Anda)" : ""}
                  </span>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. FINISHED PODIUM & REVIEW VIEW
  // ---------------------------------------------------------------------------
  if (session.status === "finished") {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard/live"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D63EC] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Live Quiz
          </Link>
          <Badge variant="success">Live Quiz Selesai</Badge>
        </div>

        {/* Personal Result Banner */}
        <Card className="overflow-hidden">
          <div className="bg-[#0A2558] p-6 text-white sm:flex sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                Hasil Anda — {session.title}
              </p>
              <div className="flex items-baseline gap-3">
                <span className="tabular-nums font-mono text-4xl font-extrabold">
                  {participant.total_score}
                </span>
                <span className="text-sm text-blue-200">poin</span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-3 sm:mt-0">
              <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center">
                <p className="text-[11px] text-blue-200">Peringkat</p>
                <p className="tabular-nums font-mono text-xl font-extrabold text-amber-300">
                  #{myRank} / {participants.length}
                </p>
              </div>
              <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center">
                <p className="text-[11px] text-blue-200">Benar</p>
                <p className="tabular-nums font-mono text-xl font-extrabold text-emerald-300">
                  {participant.correct_count} / {totalQuestionsCount}
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Leaderboard */}
        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              Peringkat Akhir
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {participants.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between px-5 py-3 ${
                  p.id === participant.id ? "bg-blue-50/70" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`tabular-nums flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${
                      idx === 0
                        ? "bg-amber-400 text-slate-950"
                        : idx === 1
                        ? "bg-slate-300 text-slate-900"
                        : idx === 2
                        ? "bg-amber-700 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#0A2558]">
                      {p.display_name}
                      {p.id === participant.id && (
                        <span className="ml-1.5 text-xs text-[#1D63EC]">
                          (Anda)
                        </span>
                      )}
                    </p>
                    <p className="tabular-nums text-[11px] text-slate-500">
                      {p.correct_count} benar
                    </p>
                  </div>
                </div>
                <span className="tabular-nums font-mono text-base font-extrabold text-[#1D63EC]">
                  {p.total_score}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Pembahasan */}
        {questions.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#0A2558]">
              Kunci Jawaban &amp; Pembahasan
            </h2>
            {questions.map((q, idx) => {
              const myAns = answerMap.get(q.id);
              const sol = solutions[q.id];
              return (
                <Card key={q.id}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="navy" className="tabular-nums">
                        No. {idx + 1}
                      </Badge>
                      {myAns?.is_correct ? (
                        <Badge variant="success" className="tabular-nums">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Benar (+{myAns.points_earned} poin)
                        </Badge>
                      ) : myAns ? (
                        <Badge variant="destructive">
                          <XCircle className="h-3.5 w-3.5" />
                          Salah (Pilihan: {myAns.selected_option})
                        </Badge>
                      ) : (
                        <Badge variant="warning">Tidak Dijawab</Badge>
                      )}
                    </div>

                    <p className="whitespace-pre-line text-sm font-semibold text-slate-900">
                      {q.question_text}
                    </p>

                    {sol && (
                      <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs leading-relaxed text-slate-700">
                        <p className="font-bold text-emerald-700">
                          Kunci Jawaban: {sol.correct_option}
                        </p>
                        {sol.explanation && (
                          <p className="mt-1 whitespace-pre-line">
                            {sol.explanation}
                          </p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. ACTIVE / QUESTION_REVIEW PLAY VIEW
  // ---------------------------------------------------------------------------
  const activeQuestion =
    session.mode === "host_paced"
      ? questions[0] ?? null
      : questions[selfIndex] ?? questions[0] ?? null;

  const activeAnswer = activeQuestion
    ? answerMap.get(activeQuestion.id)
    : undefined;
  const activeSolution = activeQuestion
    ? solutions[activeQuestion.id]
    : undefined;

  const allSelfAnswered =
    session.mode === "self_paced" &&
    questions.length > 0 &&
    questions.every((q) => answerMap.has(q.id));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Top Status Strip */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-extrabold text-[#0A2558] sm:text-lg">
              {session.title}
            </h1>
            <Badge variant="navy" className="tabular-nums">
              {session.mode === "host_paced"
                ? `Soal ${session.current_question_index + 1} / ${totalQuestionsCount}`
                : `Terjawab ${myAnswers.length} / ${totalQuestionsCount}`}
            </Badge>
          </div>
          <p className="tabular-nums mt-0.5 text-xs text-slate-500">
            Skor Anda:{" "}
            <strong className="text-[#1D63EC]">
              {participant.total_score} poin
            </strong>{" "}
            &bull; Peringkat #{myRank}
          </p>
        </div>

        <div
          className={`tabular-nums inline-flex items-center gap-2 self-start rounded-lg border px-3.5 py-2 font-mono text-sm font-bold sm:self-center ${
            displayRemainingSeconds <= 5 && session.status === "in_progress"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-blue-200 bg-blue-50 text-[#0A2558]"
          }`}
        >
          <Clock className="h-4 w-4" />
          <span>{formatSecs(displayRemainingSeconds)}</span>
        </div>
      </div>

      {/* Question Card */}
      {activeQuestion ? (
        <Card>
          <CardContent className="p-5 sm:p-6 space-y-5">
            <p className="whitespace-pre-line text-base font-semibold leading-relaxed text-slate-900 sm:text-lg">
              {activeQuestion.question_text}
            </p>

            {activeQuestion.image_url && (
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeQuestion.image_url}
                  alt="Gambar soal"
                  onClick={() => setZoomImageUrl(activeQuestion.image_url)}
                  className="max-h-64 cursor-zoom-in rounded-lg border border-slate-200 object-contain"
                />
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  { key: "A", text: activeQuestion.option_a },
                  { key: "B", text: activeQuestion.option_b },
                  { key: "C", text: activeQuestion.option_c },
                  { key: "D", text: activeQuestion.option_d },
                  { key: "E", text: activeQuestion.option_e },
                ] as Array<{ key: OptionKey; text: string | null }>
              )
                .filter((opt) => opt.text)
                .map((opt) => {
                  const isPicked = activeAnswer?.selected_option === opt.key;
                  const isKey = activeSolution?.correct_option === opt.key;
                  const isWrongPicked =
                    Boolean(activeSolution) && isPicked && !isKey;
                  const isLocked =
                    Boolean(activeAnswer) ||
                    session.status !== "in_progress" ||
                    (displayRemainingSeconds <= 0 &&
                      session.question_started_at !== null);

                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={isLocked || submittingQId !== null}
                      onClick={() =>
                        handleSelectOption(activeQuestion.id, opt.key)
                      }
                      className={`flex items-start gap-3 rounded-xl border p-4 text-left text-sm transition-all cursor-pointer disabled:cursor-default ${
                        isKey
                          ? "border-emerald-400 bg-emerald-50 font-semibold text-emerald-950"
                          : isWrongPicked
                          ? "border-red-400 bg-red-50 text-red-950"
                          : isPicked
                          ? "border-[#1D63EC] bg-blue-50 font-semibold text-[#0A2558]"
                          : "border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/40"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          isKey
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
                      <span className="pt-0.5 leading-relaxed">{opt.text}</span>
                    </button>
                  );
                })}
            </div>

            {/* Locked Status while Waiting in host_paced */}
            {session.status === "in_progress" &&
              session.mode === "host_paced" &&
              activeAnswer && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-center text-xs font-semibold text-[#0A2558] sm:text-sm">
                  Jawaban <strong>{activeAnswer.selected_option}</strong>{" "}
                  terkunci! Menunggu Admin menampilkan pembahasan atau lanjut ke
                  soal berikutnya...
                </div>
              )}

            {/* Review Solution in question_review */}
            {session.status === "question_review" && activeSolution && (
              <div
                className={`rounded-xl border p-4 space-y-2 ${
                  activeAnswer?.is_correct
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-sm font-bold">
                  {activeAnswer?.is_correct ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Jawaban Benar! (+{activeAnswer.points_earned} poin)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-slate-900">
                      <XCircle className="h-4 w-4 text-red-600" />
                      {activeAnswer
                        ? `Kurang Tepat — Kunci: ${activeSolution.correct_option}`
                        : `Waktu Habis — Kunci: ${activeSolution.correct_option}`}
                    </span>
                  )}
                </div>
                {activeSolution.explanation && (
                  <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700 sm:text-sm">
                    {activeSolution.explanation}
                  </p>
                )}
              </div>
            )}

            {/* Self-Paced Navigation */}
            {session.mode === "self_paced" && (
              <div className="space-y-4 border-t border-slate-100 pt-4">
                {allSelfAnswered && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-xs font-semibold text-emerald-900 sm:text-sm">
                    Anda telah menjawab semua soal! Menunggu Admin mengakhiri
                    sesi untuk melihat peringkat akhir &amp; pembahasan.
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={selfIndex === 0}
                    onClick={() => setSelfIndex((i) => Math.max(0, i - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Sebelumnya
                  </Button>

                  <div className="flex flex-wrap justify-center gap-1.5">
                    {questions.map((q, idx) => {
                      const answered = answerMap.has(q.id);
                      const isCurrent = idx === selfIndex;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setSelfIndex(idx)}
                          className={`tabular-nums font-mono h-8 w-8 rounded-lg border text-xs font-bold cursor-pointer ${
                            answered
                              ? "border-[#1D63EC] bg-[#1D63EC] text-white"
                              : "border-slate-200 bg-white text-slate-700"
                          } ${
                            isCurrent
                              ? "ring-2 ring-[#0A2558] ring-offset-1"
                              : ""
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={selfIndex >= questions.length - 1}
                    onClick={() =>
                      setSelfIndex((i) =>
                        Math.min(questions.length - 1, i + 1)
                      )
                    }
                  >
                    Selanjutnya
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-8 text-center text-sm text-slate-500">
            Memuat soal aktif...
          </CardContent>
        </Card>
      )}

      {/* Top 5 Live Standings during question_review or self_paced */}
      {(session.status === "question_review" ||
        session.mode === "self_paced") && (
        <Card>
          <CardHeader className="border-b border-slate-100 pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Trophy className="h-4 w-4 text-amber-500" />
              Klasemen Sementara (Top 5)
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {participants.slice(0, 5).map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between px-5 py-2.5 text-sm ${
                  p.id === participant.id ? "bg-blue-50/70 font-semibold" : ""
                }`}
              >
                <span className="truncate pr-2 text-[#0A2558]">
                  <span className="tabular-nums mr-2 font-bold text-slate-400">
                    #{idx + 1}
                  </span>
                  {p.display_name}
                  {p.id === participant.id ? " (Anda)" : ""}
                </span>
                <span className="tabular-nums font-mono font-extrabold text-[#1D63EC]">
                  {p.total_score}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Zoom Image Modal */}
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
