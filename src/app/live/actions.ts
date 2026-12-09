"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  LiveAnswer,
  LiveMode,
  LiveParticipant,
  LiveScoringMode,
  LiveSession,
  OptionKey,
  Question,
} from "@/types/database";

const ROOM_CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

async function getAuthUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("id", user.id)
    .single();

  return {
    userId: user.id,
    fullName:
      profile?.full_name ||
      (user.user_metadata?.full_name as string) ||
      user.email?.split("@")[0] ||
      "Peserta",
    role: profile?.role ?? "user",
  };
}

async function requireAdminCaller() {
  const auth = await getAuthUser();
  if (!auth) {
    return { ok: false as const, error: "Sesi login telah berakhir." };
  }
  if (auth.role !== "admin") {
    return { ok: false as const, error: "Akses ditolak. Khusus admin." };
  }
  return { ok: true as const, userId: auth.userId };
}

export async function createLiveSessionAction(input: {
  title: string;
  packageId: string;
  questionIds: string[];
  mode: LiveMode;
  scoringMode: LiveScoringMode;
  secondsPerQuestion: number;
  totalDurationMinutes: number;
}): Promise<
  { ok: true; session: LiveSession } | { ok: false; error: string }
> {
  const auth = await requireAdminCaller();
  if (!auth.ok) return auth;

  if (!input.title.trim()) {
    return { ok: false, error: "Judul sesi Live Quiz wajib diisi." };
  }
  if (!input.packageId) {
    return { ok: false, error: "Pilih paket soal terlebih dahulu." };
  }
  if (!Array.isArray(input.questionIds) || input.questionIds.length === 0) {
    return { ok: false, error: "Pilih minimal 1 soal untuk sesi Live Quiz." };
  }

  const admin = createAdminClient();
  let roomCode = generateRoomCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: existing } = await admin
      .from("live_sessions")
      .select("id")
      .eq("room_code", roomCode)
      .maybeSingle();
    if (!existing) break;
    roomCode = generateRoomCode();
  }

  const { data, error } = await admin
    .from("live_sessions")
    .insert({
      package_id: input.packageId,
      room_code: roomCode,
      title: input.title.trim(),
      mode: input.mode,
      scoring_mode: input.scoringMode,
      status: "lobby",
      question_ids: input.questionIds,
      current_question_index: 0,
      seconds_per_question: Math.max(5, Number(input.secondsPerQuestion) || 30),
      total_duration_minutes: Math.max(
        1,
        Number(input.totalDurationMinutes) || 15
      ),
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message || "Gagal membuat room Live Quiz.",
    };
  }

  return { ok: true, session: data as LiveSession };
}

export async function deleteLiveSessionAction(
  sessionId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireAdminCaller();
  if (!auth.ok) return auth;

  const admin = createAdminClient();
  const { error } = await admin
    .from("live_sessions")
    .delete()
    .eq("id", sessionId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function startLiveSessionAction(
  sessionId: string
): Promise<{ ok: true; session: LiveSession } | { ok: false; error: string }> {
  const auth = await requireAdminCaller();
  if (!auth.ok) return auth;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("live_sessions")
    .update({
      status: "in_progress",
      current_question_index: 0,
      question_started_at: new Date().toISOString(),
      finished_at: null,
    })
    .eq("id", sessionId)
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message || "Gagal memulai Live Quiz." };
  }

  return { ok: true, session: data as LiveSession };
}

export async function revealLiveQuestionAction(
  sessionId: string
): Promise<{ ok: true; session: LiveSession } | { ok: false; error: string }> {
  const auth = await requireAdminCaller();
  if (!auth.ok) return auth;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("live_sessions")
    .update({ status: "question_review" })
    .eq("id", sessionId)
    .select("*")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message || "Gagal menampilkan pembahasan soal.",
    };
  }

  return { ok: true, session: data as LiveSession };
}

export async function nextLiveQuestionAction(
  sessionId: string
): Promise<{ ok: true; session: LiveSession } | { ok: false; error: string }> {
  const auth = await requireAdminCaller();
  if (!auth.ok) return auth;

  const admin = createAdminClient();
  const { data: current } = await admin
    .from("live_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();

  if (!current) {
    return { ok: false, error: "Sesi Live Quiz tidak ditemukan." };
  }

  const totalQuestions = Array.isArray(current.question_ids)
    ? current.question_ids.length
    : 0;
  const nextIndex = Number(current.current_question_index) + 1;

  const updatePayload =
    nextIndex >= totalQuestions
      ? {
          status: "finished",
          finished_at: new Date().toISOString(),
        }
      : {
          status: "in_progress",
          current_question_index: nextIndex,
          question_started_at: new Date().toISOString(),
        };

  const { data, error } = await admin
    .from("live_sessions")
    .update(updatePayload)
    .eq("id", sessionId)
    .select("*")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message || "Gagal berpindah ke soal berikutnya.",
    };
  }

  return { ok: true, session: data as LiveSession };
}

export async function finishLiveSessionAction(
  sessionId: string
): Promise<{ ok: true; session: LiveSession } | { ok: false; error: string }> {
  const auth = await requireAdminCaller();
  if (!auth.ok) return auth;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("live_sessions")
    .update({
      status: "finished",
      finished_at: new Date().toISOString(),
    })
    .eq("id", sessionId)
    .select("*")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message || "Gagal mengakhiri Live Quiz.",
    };
  }

  return { ok: true, session: data as LiveSession };
}

export async function joinLiveRoomAction(
  roomCodeRaw: string
): Promise<{ ok: true; roomCode: string } | { ok: false; error: string }> {
  const auth = await getAuthUser();
  if (!auth) {
    return { ok: false, error: "Silakan login terlebih dahulu." };
  }

  const roomCode = roomCodeRaw.trim().toUpperCase();
  if (!roomCode) {
    return { ok: false, error: "Masukkan kode Live Quiz." };
  }

  const admin = createAdminClient();
  const { data: session } = await admin
    .from("live_sessions")
    .select("id, room_code, status")
    .eq("room_code", roomCode)
    .maybeSingle();

  if (!session) {
    return {
      ok: false,
      error: `Room dengan kode "${roomCode}" tidak ditemukan.`,
    };
  }

  const { error: upsertErr } = await admin.from("live_participants").upsert(
    {
      session_id: session.id,
      user_id: auth.userId,
      display_name: auth.fullName,
    },
    { onConflict: "session_id,user_id", ignoreDuplicates: true }
  );

  if (upsertErr) {
    return { ok: false, error: upsertErr.message };
  }

  return { ok: true, roomCode: session.room_code };
}

export interface LiveParticipantPayload {
  session: LiveSession;
  serverNowMs: number;
  participant: LiveParticipant;
  participants: LiveParticipant[];
  questions: Question[];
  myAnswers: LiveAnswer[];
  solutions: Record<string, { correct_option: OptionKey; explanation: string }>;
}

export async function getLiveParticipantPayloadAction(
  roomCodeRaw: string
): Promise<
  | { ok: true; data: LiveParticipantPayload }
  | { ok: false; error: string }
> {
  const auth = await getAuthUser();
  if (!auth) {
    return { ok: false, error: "Silakan login terlebih dahulu." };
  }

  const roomCode = roomCodeRaw.trim().toUpperCase();
  const admin = createAdminClient();

  const { data: sessionData } = await admin
    .from("live_sessions")
    .select("*")
    .eq("room_code", roomCode)
    .maybeSingle();

  if (!sessionData) {
    return { ok: false, error: "Sesi Live Quiz tidak ditemukan." };
  }

  const session = sessionData as LiveSession;

  // Cek kepesertaan; insert hanya jika belum ada agar tidak memicu write berulang tiap sync
  const [participantsRes, existingMeRes] = await Promise.all([
    admin
      .from("live_participants")
      .select("*")
      .eq("session_id", session.id)
      .order("total_score", { ascending: false })
      .order("correct_count", { ascending: false })
      .order("last_answered_at", { ascending: true }),
    admin
      .from("live_participants")
      .select("*")
      .eq("session_id", session.id)
      .eq("user_id", auth.userId)
      .maybeSingle(),
  ]);

  let participant = existingMeRes.data as LiveParticipant | null;
  let participants = (participantsRes.data as LiveParticipant[]) ?? [];

  if (!participant) {
    const { data: insertedMe } = await admin
      .from("live_participants")
      .upsert(
        {
          session_id: session.id,
          user_id: auth.userId,
          display_name: auth.fullName,
        },
        { onConflict: "session_id,user_id" }
      )
      .select("*")
      .single();

    participant = insertedMe as LiveParticipant | null;
    if (participant && !participants.some((p) => p.id === participant!.id)) {
      participants = [...participants, participant];
    }
  }

  if (!participant) {
    return { ok: false, error: "Gagal memuat data peserta." };
  }

  const { data: myAnswersData } = await admin
    .from("live_answers")
    .select("*")
    .eq("participant_id", participant.id);

  const myAnswers = (myAnswersData as LiveAnswer[]) ?? [];
  const questionIds = Array.isArray(session.question_ids)
    ? session.question_ids
    : [];

  let questions: Question[] = [];
  const solutions: Record<
    string,
    { correct_option: OptionKey; explanation: string }
  > = {};

  if (session.status !== "lobby" && questionIds.length > 0) {
    const targetIds =
      session.mode === "host_paced" && session.status !== "finished"
        ? [questionIds[session.current_question_index]].filter(Boolean)
        : questionIds;

    if (targetIds.length > 0) {
      const { data: qData } = await admin
        .from("questions")
        .select(
          "id, package_id, order_num, question_text, image_url, option_a, option_b, option_c, option_d, option_e, option_a_image_url, option_b_image_url, option_c_image_url, option_d_image_url, option_e_image_url, created_at"
        )
        .in("id", targetIds);

      const qMap = new Map((qData ?? []).map((q) => [q.id, q as Question]));
      questions = targetIds
        .map((id) => qMap.get(id))
        .filter((q): q is Question => Boolean(q));

      const shouldIncludeSolutions =
        session.status === "question_review" || session.status === "finished";

      if (shouldIncludeSolutions) {
        const { data: ansData } = await admin
          .from("question_answers")
          .select("question_id, correct_option, explanation")
          .in("question_id", targetIds);

        for (const a of ansData ?? []) {
          solutions[a.question_id] = {
            correct_option: a.correct_option as OptionKey,
            explanation: a.explanation || "",
          };
        }
      }
    }
  }

  return {
    ok: true,
    data: {
      session,
      serverNowMs: Date.now(),
      participant,
      participants,
      questions,
      myAnswers,
      solutions,
    },
  };
}

export async function submitLiveAnswerAction(input: {
  sessionId: string;
  questionId: string;
  selectedOption: OptionKey;
}): Promise<
  | {
      ok: true;
      answer: LiveAnswer;
      totalScore: number;
      correctCount: number;
      answeredCount: number;
    }
  | { ok: false; error: string }
> {
  const auth = await getAuthUser();
  if (!auth) {
    return { ok: false, error: "Sesi login telah berakhir." };
  }

  const admin = createAdminClient();

  const [sessionRes, participantRes] = await Promise.all([
    admin
      .from("live_sessions")
      .select("*")
      .eq("id", input.sessionId)
      .maybeSingle(),
    admin
      .from("live_participants")
      .select("*")
      .eq("session_id", input.sessionId)
      .eq("user_id", auth.userId)
      .maybeSingle(),
  ]);

  const session = sessionRes.data as LiveSession | null;
  const participant = participantRes.data as LiveParticipant | null;

  if (!session || !participant) {
    return { ok: false, error: "Sesi atau peserta tidak valid." };
  }

  if (session.status !== "in_progress") {
    return {
      ok: false,
      error: "Waktu menjawab untuk soal ini sudah ditutup.",
    };
  }

  const questionIds = Array.isArray(session.question_ids)
    ? session.question_ids
    : [];

  if (!questionIds.includes(input.questionId)) {
    return { ok: false, error: "Soal tidak termasuk dalam sesi ini." };
  }

  if (session.mode === "host_paced") {
    const activeQId = questionIds[session.current_question_index];
    if (input.questionId !== activeQId) {
      return { ok: false, error: "Soal ini bukan soal yang sedang aktif." };
    }
  }

  const nowMs = Date.now();
  const startedMs = session.question_started_at
    ? new Date(session.question_started_at).getTime()
    : nowMs;
  const totalWindowMs =
    session.mode === "host_paced"
      ? session.seconds_per_question * 1000
      : session.total_duration_minutes * 60 * 1000;
  const graceMs = 5000;

  if (nowMs > startedMs + totalWindowMs + graceMs) {
    return { ok: false, error: "Waktu pengerjaan sudah habis." };
  }

  const { data: solution } = await admin
    .from("question_answers")
    .select("correct_option")
    .eq("question_id", input.questionId)
    .single();

  const isCorrect = solution?.correct_option === input.selectedOption;
  let pointsEarned = 0;

  if (isCorrect) {
    if (session.scoring_mode === "speed_bonus") {
      const elapsedMs = Math.max(0, nowMs - startedMs);
      const remainingRatio = Math.max(
        0,
        Math.min(1, 1 - elapsedMs / Math.max(1000, totalWindowMs))
      );
      pointsEarned = Math.round(500 + 500 * remainingRatio);
    } else {
      pointsEarned = 100;
    }
  }

  // Upsert agar user bebas mengganti jawaban selama waktu masih berjalan
  const { data: savedAns, error: insErr } = await admin
    .from("live_answers")
    .upsert(
      {
        session_id: session.id,
        participant_id: participant.id,
        question_id: input.questionId,
        selected_option: input.selectedOption,
        is_correct: isCorrect,
        points_earned: pointsEarned,
        answered_at: new Date().toISOString(),
      },
      { onConflict: "participant_id,question_id" }
    )
    .select("*")
    .single();

  if (insErr || !savedAns) {
    return {
      ok: false,
      error: insErr?.message || "Gagal menyimpan jawaban.",
    };
  }

  // Hitung ulang total skor dari tabel live_answers agar 100% konsisten
  const { data: allMyAns } = await admin
    .from("live_answers")
    .select("is_correct, points_earned")
    .eq("participant_id", participant.id);

  const totalScore = (allMyAns ?? []).reduce(
    (sum, a) => sum + Number(a.points_earned || 0),
    0
  );
  const correctCount = (allMyAns ?? []).filter((a) => a.is_correct).length;
  const answeredCount = (allMyAns ?? []).length;

  await admin
    .from("live_participants")
    .update({
      total_score: totalScore,
      correct_count: correctCount,
      answered_count: answeredCount,
      last_answered_at: new Date().toISOString(),
    })
    .eq("id", participant.id);

  return {
    ok: true,
    answer: savedAns as LiveAnswer,
    totalScore,
    correctCount,
    answeredCount,
  };
}
