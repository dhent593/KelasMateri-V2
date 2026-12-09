"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Flag,
  Link2,
  Loader2,
  Play,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { getQuestionOptions } from "@/lib/utils";
import {
  finishLiveSessionAction,
  nextLiveQuestionAction,
  revealLiveQuestionAction,
  startLiveSessionAction,
} from "@/app/live/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  LiveParticipant,
  LiveSession,
  QuestionWithAnswer,
} from "@/types/database";

interface AdminLiveHostRoomProps {
  initialSession: LiveSession;
  initialServerNowMs: number;
  questions: QuestionWithAnswer[];
  initialParticipants: LiveParticipant[];
  initialAnsweredByQuestion: Record<string, number>;
}

function sortLeaderboard(list: LiveParticipant[]): LiveParticipant[] {
  return [...list].sort((a, b) => {
    if (b.total_score !== a.total_score) return b.total_score - a.total_score;
    if (b.correct_count !== a.correct_count) {
      return b.correct_count - a.correct_count;
    }
    const ta = a.last_answered_at
      ? new Date(a.last_answered_at).getTime()
      : Number.MAX_SAFE_INTEGER;
    const tb = b.last_answered_at
      ? new Date(b.last_answered_at).getTime()
      : Number.MAX_SAFE_INTEGER;
    return ta - tb;
  });
}

function formatSecs(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function AdminLiveHostRoom({
  initialSession,
  initialServerNowMs,
  questions,
  initialParticipants,
  initialAnsweredByQuestion,
}: AdminLiveHostRoomProps) {
  const router = useRouter();
  const [session, setSession] = React.useState<LiveSession>(initialSession);
  const [participants, setParticipants] = React.useState<LiveParticipant[]>(
    () => sortLeaderboard(initialParticipants)
  );
  const [answeredByQ, setAnsweredByQ] = React.useState<Record<string, number>>(
    initialAnsweredByQuestion
  );
  const [copiedType, setCopiedType] = React.useState<"code" | "link" | null>(
    null
  );
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = React.useState(0);

  const serverOffsetRef = React.useRef(0);
  React.useEffect(() => {
    serverOffsetRef.current = initialServerNowMs - Date.now();
  }, [initialServerNowMs]);

  // Countdown timer sinkron server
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
      const left = Math.max(0, Math.ceil((endMs - approxServerNow) / 1000));
      setRemainingSeconds(left);
    };

    const initTimer = setTimeout(tick, 0);
    const timer = setInterval(tick, 500);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [
    session.status,
    session.mode,
    session.question_started_at,
    session.seconds_per_question,
    session.total_duration_minutes,
  ]);

  // Supabase Realtime Subscription + fallback refresh
  React.useEffect(() => {
    const supabase = createClient();

    const syncFromDb = async () => {
      const [sRes, pRes, aRes] = await Promise.all([
        supabase
          .from("live_sessions")
          .select("*")
          .eq("id", session.id)
          .single(),
        supabase
          .from("live_participants")
          .select("*")
          .eq("session_id", session.id),
        supabase
          .from("live_answers")
          .select("question_id")
          .eq("session_id", session.id),
      ]);

      if (sRes.data) setSession(sRes.data as LiveSession);
      if (pRes.data) {
        setParticipants(sortLeaderboard(pRes.data as LiveParticipant[]));
      }
      if (aRes.data) {
        const counts: Record<string, number> = {};
        for (const row of aRes.data as Array<{ question_id: string }>) {
          counts[row.question_id] = (counts[row.question_id] ?? 0) + 1;
        }
        setAnsweredByQ(counts);
      }
    };

    const channel = supabase
      .channel(`live-host-${session.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "live_sessions",
          filter: `id=eq.${session.id}`,
        },
        (payload) => {
          setSession(payload.new as LiveSession);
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
        (payload) => {
          if (payload.eventType === "DELETE") {
            const oldId = (payload.old as { id?: string }).id;
            if (oldId) {
              setParticipants((prev) => prev.filter((p) => p.id !== oldId));
            }
            return;
          }
          const incoming = payload.new as LiveParticipant;
          setParticipants((prev) => {
            const exists = prev.some((p) => p.id === incoming.id);
            const next = exists
              ? prev.map((p) => (p.id === incoming.id ? incoming : p))
              : [...prev, incoming];
            return sortLeaderboard(next);
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "live_answers",
          filter: `session_id=eq.${session.id}`,
        },
        (payload) => {
          const qId = (payload.new as { question_id: string }).question_id;
          setAnsweredByQ((prev) => ({
            ...prev,
            [qId]: (prev[qId] ?? 0) + 1,
          }));
        }
      )
      .subscribe();

    const fallbackInterval = setInterval(() => {
      void syncFromDb();
    }, 5000);

    return () => {
      clearInterval(fallbackInterval);
      void supabase.removeChannel(channel);
    };
  }, [session.id]);

  async function copyText(type: "code" | "link") {
    const value =
      type === "code"
        ? session.room_code
        : `${window.location.origin}/dashboard/live?code=${session.room_code}`;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(type);
      toast.success(
        type === "code" ? "Kode room disalin!" : "Link undangan disalin!"
      );
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      toast.error("Gagal menyalin.");
    }
  }

  async function handleStart() {
    setBusyAction("start");
    try {
      const res = await startLiveSessionAction(session.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSession(res.session);
      toast.success("Live Quiz dimulai serentak!");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReveal() {
    setBusyAction("reveal");
    try {
      const res = await revealLiveQuestionAction(session.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSession(res.session);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleNext() {
    setBusyAction("next");
    try {
      const res = await nextLiveQuestionAction(session.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSession(res.session);
      if (res.session.status === "finished") {
        toast.success("Semua soal selesai! Podium peringkat ditampilkan.");
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleFinish() {
    const ok = window.confirm("Akhiri sesi Live Quiz sekarang?");
    if (!ok) return;

    setBusyAction("finish");
    try {
      const res = await finishLiveSessionAction(session.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSession(res.session);
      toast.success("Live Quiz telah diakhiri.");
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  const displayRemainingSeconds =
    session.status === "in_progress" && session.question_started_at
      ? remainingSeconds
      : 0;

  const activeQuestion =
    questions[session.current_question_index] ?? questions[0] ?? null;
  const activeAnsweredCount = activeQuestion
    ? answeredByQ[activeQuestion.id] ?? 0
    : 0;
  const isLastQuestion =
    session.current_question_index >= questions.length - 1;

  return (
    <div className="space-y-6">
      {/* Header + Room Code Strip */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            href="/admin/live"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D63EC] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Daftar Live Quiz
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-[#0A2558]">
              {session.title}
            </h1>
            <Badge variant="secondary">
              {session.mode === "host_paced"
                ? "Kahoot Per Soal"
                : "Serentak Bebas"}
            </Badge>
            <Badge variant="default">
              {session.scoring_mode === "speed_bonus"
                ? "Speed Bonus"
                : "Skor Standar"}
            </Badge>
          </div>
        </div>

        {session.status !== "finished" && (
          <Button
            variant="destructive"
            size="sm"
            disabled={busyAction !== null}
            onClick={handleFinish}
          >
            <Flag className="h-4 w-4" />
            Akhiri Quiz
          </Button>
        )}
      </div>

      {/* Room Code Banner */}
      <Card className="overflow-hidden border-blue-200 bg-[#0A2558] text-white">
        <CardContent className="flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              Kode Gabung Live Quiz
            </p>
            <div className="mt-1 flex items-center gap-3">
              <span className="tabular-nums font-mono text-4xl font-extrabold tracking-[0.2em]">
                {session.room_code}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => copyText("code")}
                className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              >
                {copiedType === "code" ? (
                  <Check className="h-4 w-4 text-emerald-300" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                Salin Kode
              </Button>
            </div>
            <p className="mt-2 text-xs text-blue-200">
              Bagikan kode ini ke peserta untuk masuk melalui menu{" "}
              <strong className="text-white">Live Quiz</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[11px] text-blue-200">Peserta Masuk</p>
              <p className="tabular-nums text-2xl font-extrabold">
                {participants.length}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => copyText("link")}
              className="border-white/25 bg-white text-[#0A2558] hover:bg-blue-50"
            >
              {copiedType === "link" ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Link2 className="h-4 w-4" />
              )}
              Salin Link Gabung
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* LOBBY VIEW */}
      {session.status === "lobby" && (
        <Card>
          <CardHeader className="flex flex-col justify-between gap-4 border-b border-slate-100 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-[#1D63EC]" />
                Lobby Peserta ({participants.length} Bergabung)
              </CardTitle>
              <p className="text-xs text-slate-500">
                Nama peserta otomatis muncul di bawah ini saat mereka
                memasukkan kode room.
              </p>
            </div>

            <Button
              size="lg"
              disabled={busyAction !== null || questions.length === 0}
              onClick={handleStart}
              className="shadow-[0_8px_20px_rgba(29,99,236,0.28)]"
            >
              {busyAction === "start" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Mulai Quiz Serentak ({questions.length} Soal)
            </Button>
          </CardHeader>

          <CardContent className="p-6">
            {participants.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-sm text-slate-500">
                Menunggu peserta bergabung menggunakan kode{" "}
                <span className="font-mono font-bold text-[#0A2558]">
                  {session.room_code}
                </span>
                ...
              </div>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {participants.map((p, idx) => (
                  <div
                    key={p.id}
                    className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/70 px-3.5 py-1.5 text-sm font-semibold text-[#0A2558]"
                  >
                    <span className="tabular-nums flex h-5 w-5 items-center justify-center rounded-full bg-[#1D63EC] text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <span>{p.display_name}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ACTIVE / REVIEW VIEW */}
      {(session.status === "in_progress" ||
        session.status === "question_review") && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Host Controls & Active Question */}
          <div className="lg:col-span-7 space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  {session.mode === "host_paced" ? (
                    <Badge variant="navy" className="tabular-nums">
                      Soal {session.current_question_index + 1} /{" "}
                      {questions.length}
                    </Badge>
                  ) : (
                    <Badge variant="navy" className="tabular-nums">
                      {questions.length} Soal Serentak
                    </Badge>
                  )}

                  {session.status === "question_review" && (
                    <Badge variant="success">Pembahasan Ditampilkan</Badge>
                  )}
                </div>

                <div
                  className={`tabular-nums inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-sm font-bold ${
                    displayRemainingSeconds <= 5 &&
                    session.status === "in_progress"
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-blue-200 bg-blue-50 text-[#0A2558]"
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  <span>{formatSecs(displayRemainingSeconds)}</span>
                </div>
              </CardHeader>

              <CardContent className="p-5 space-y-4">
                {session.mode === "host_paced" && activeQuestion ? (
                  <>
                    <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600">
                      <span>Peserta yang sudah menjawab soal ini</span>
                      <span className="tabular-nums text-[#1D63EC]">
                        {activeAnsweredCount} / {participants.length}
                      </span>
                    </div>

                    <p className="whitespace-pre-line text-base font-semibold leading-relaxed text-[#0A2558]">
                      {activeQuestion.question_text}
                    </p>

                    {activeQuestion.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeQuestion.image_url}
                        alt="Gambar soal"
                        className="max-h-52 rounded-lg border border-slate-200 object-contain"
                      />
                    )}

                    <div className="grid gap-2 sm:grid-cols-2">
                      {getQuestionOptions(activeQuestion).map((opt) => {
                        const isKey =
                          session.status === "question_review" &&
                          activeQuestion.question_answers?.correct_option ===
                            opt.key;
                        return (
                          <div
                            key={opt.key}
                            className={`space-y-2 rounded-lg border px-3 py-2 text-xs sm:text-sm ${
                              isKey
                                ? "border-emerald-400 bg-emerald-50 font-bold text-emerald-950"
                                : "border-slate-200 bg-slate-50/70 text-slate-700"
                            }`}
                          >
                            <div>
                              <span className="mr-1.5 font-bold">
                                {opt.key}.
                              </span>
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
                                className="max-h-28 rounded-md border border-slate-200 bg-white object-contain"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {session.status === "question_review" &&
                      activeQuestion.question_answers?.explanation && (
                        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-slate-700">
                          <span className="font-bold text-[#0A2558]">
                            Pembahasan:{" "}
                          </span>
                          {activeQuestion.question_answers.explanation}
                        </div>
                      )}

                    <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                      {session.status === "in_progress" && (
                        <Button
                          variant="outline"
                          disabled={busyAction !== null}
                          onClick={handleReveal}
                        >
                          {busyAction === "reveal" ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                          Tampilkan Kunci &amp; Pembahasan
                        </Button>
                      )}
                      <Button
                        disabled={busyAction !== null}
                        onClick={handleNext}
                      >
                        {busyAction === "next" && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        {isLastQuestion
                          ? "Selesaikan & Lihat Podium"
                          : "Soal Berikutnya"}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm text-slate-600">
                      Mode <strong>Serentak Bebas</strong> sedang berlangsung.
                      Seluruh peserta mengerjakan {questions.length} soal sesuai
                      kecepatan masing-masing.
                    </p>
                    <div className="space-y-2.5">
                      {participants.map((p) => {
                        const pct =
                          questions.length > 0
                            ? Math.round(
                                (p.answered_count / questions.length) * 100
                              )
                            : 0;
                        return (
                          <div key={p.id} className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold">
                              <span className="text-[#0A2558]">
                                {p.display_name}
                              </span>
                              <span className="tabular-nums text-slate-500">
                                {p.answered_count}/{questions.length} soal (
                                {pct}%)
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-[#1D63EC] transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right: Live Leaderboard */}
          <div className="lg:col-span-5">
            <Card className="sticky top-20">
              <CardHeader className="border-b border-slate-100 pb-4">
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  Live Peringkat Skor
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-slate-100 p-0 max-h-[520px] overflow-y-auto">
                {participants.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-500">
                    Belum ada peserta.
                  </div>
                ) : (
                  participants.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-5 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-2">
                        <span
                          className={`tabular-nums flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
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
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#0A2558]">
                            {p.display_name}
                          </p>
                          <p className="tabular-nums text-[11px] text-slate-500">
                            {p.correct_count} benar &bull; {p.answered_count}/
                            {questions.length} dijawab
                          </p>
                        </div>
                      </div>
                      <span className="tabular-nums font-mono text-base font-extrabold text-[#1D63EC]">
                        {p.total_score}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* FINISHED PODIUM VIEW */}
      {session.status === "finished" && (
        <div className="space-y-6">
          {/* Top 3 Podium */}
          {participants.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-3">
              {participants.slice(0, 3).map((p, idx) => (
                <Card
                  key={p.id}
                  className={
                    idx === 0
                      ? "border-amber-300 bg-gradient-to-b from-amber-50 to-white shadow-md"
                      : ""
                  }
                >
                  <CardContent className="p-6 text-center space-y-2">
                    <span
                      className={`mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-extrabold ${
                        idx === 0
                          ? "bg-amber-400 text-slate-950"
                          : idx === 1
                          ? "bg-slate-300 text-slate-900"
                          : "bg-amber-700 text-white"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <h3 className="text-lg font-extrabold text-[#0A2558]">
                      {p.display_name}
                    </h3>
                    <p className="tabular-nums font-mono text-3xl font-extrabold text-[#1D63EC]">
                      {p.total_score}
                    </p>
                    <p className="tabular-nums text-xs text-slate-500">
                      <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-emerald-600" />
                      {p.correct_count} / {questions.length} Benar
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Full Leaderboard Table */}
          <Card>
            <CardHeader className="border-b border-slate-100">
              <CardTitle>Klasemen Akhir Live Quiz</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {participants.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Tidak ada peserta pada sesi ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Peringkat</th>
                        <th className="px-4 py-3">Peserta</th>
                        <th className="px-4 py-3 text-center">Benar</th>
                        <th className="px-4 py-3 text-center">Dijawab</th>
                        <th className="px-5 py-3 text-right">Total Skor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {participants.map((p, idx) => (
                        <tr key={p.id}>
                          <td className="tabular-nums px-5 py-3.5 font-extrabold text-[#0A2558]">
                            #{idx + 1}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-800">
                            {p.display_name}
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-center text-emerald-700 font-semibold">
                            {p.correct_count}
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-center text-slate-600">
                            {p.answered_count} / {questions.length}
                          </td>
                          <td className="tabular-nums font-mono px-5 py-3.5 text-right font-extrabold text-[#1D63EC]">
                            {p.total_score}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
