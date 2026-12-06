"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { OptionKey } from "@/types/database";

export async function saveExamDraftAction(input: {
  attemptId: string;
  answers: Record<string, OptionKey>;
}): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("exam_attempts")
    .update({ answers_json: input.answers })
    .eq("id", input.attemptId)
    .eq("user_id", user.id)
    .is("finished_at", null);
}

export async function checkPracticeAnswerAction(input: {
  attemptId: string;
  questionId: string;
}): Promise<
  | { ok: true; correct_option: OptionKey; explanation: string }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sesi login telah berakhir." };
  }

  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select("id, user_id, package_id, finished_at")
    .eq("id", input.attemptId)
    .single();

  if (!attempt || attempt.user_id !== user.id) {
    return { ok: false, error: "Percobaan ujian tidak ditemukan." };
  }

  const { data: hasAccess } = await supabase.rpc("has_package_access", {
    p_package_id: attempt.package_id,
  });

  if (!hasAccess) {
    return { ok: false, error: "Anda tidak memiliki akses ke paket ini." };
  }

  const { data: pkg } = await supabase
    .from("packages")
    .select("package_type")
    .eq("id", attempt.package_id)
    .single();

  if (!pkg || pkg.package_type !== "latihan") {
    return {
      ok: false,
      error: "Pembahasan per soal hanya tersedia pada mode Latihan.",
    };
  }

  const admin = createAdminClient();
  const { data: question } = await admin
    .from("questions")
    .select("id, package_id")
    .eq("id", input.questionId)
    .single();

  if (!question || question.package_id !== attempt.package_id) {
    return { ok: false, error: "Soal tidak cocok dengan paket ini." };
  }

  const { data: answer } = await admin
    .from("question_answers")
    .select("correct_option, explanation")
    .eq("question_id", input.questionId)
    .single();

  if (!answer) {
    return { ok: false, error: "Kunci jawaban belum tersedia." };
  }

  return {
    ok: true,
    correct_option: answer.correct_option as OptionKey,
    explanation: answer.explanation || "",
  };
}

export async function submitExamAttemptAction(input: {
  attemptId: string;
  answers: Record<string, OptionKey>;
}): Promise<
  | { ok: true; packageId: string; attemptId: string }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sesi login telah berakhir." };
  }

  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select("id, user_id, package_id, finished_at")
    .eq("id", input.attemptId)
    .single();

  if (!attempt || attempt.user_id !== user.id) {
    return { ok: false, error: "Data ujian tidak ditemukan." };
  }

  if (attempt.finished_at) {
    return {
      ok: true,
      packageId: attempt.package_id,
      attemptId: attempt.id,
    };
  }

  const { data: hasAccess } = await supabase.rpc("has_package_access", {
    p_package_id: attempt.package_id,
  });

  if (!hasAccess) {
    return { ok: false, error: "Akses paket soal tidak aktif." };
  }

  const admin = createAdminClient();
  const { data: questions } = await admin
    .from("questions")
    .select("id, question_answers(correct_option)")
    .eq("package_id", attempt.package_id);

  const totalQuestions = questions?.length ?? 0;
  let correctCount = 0;

  for (const q of questions ?? []) {
    const ansObj = Array.isArray(q.question_answers)
      ? q.question_answers[0]
      : q.question_answers;
    const correctOption = ansObj?.correct_option;
    const userChoice = input.answers[q.id];
    if (correctOption && userChoice === correctOption) {
      correctCount += 1;
    }
  }

  const score =
    totalQuestions > 0
      ? Math.round((correctCount / totalQuestions) * 10000) / 100
      : 0;

  const { error: updateErr } = await admin
    .from("exam_attempts")
    .update({
      score,
      correct_count: correctCount,
      total_questions: totalQuestions,
      answers_json: input.answers,
      finished_at: new Date().toISOString(),
    })
    .eq("id", attempt.id)
    .eq("user_id", user.id);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  return {
    ok: true,
    packageId: attempt.package_id,
    attemptId: attempt.id,
  };
}
