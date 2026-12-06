import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ExamResultClient } from "@/components/user/ExamResultClient";
import type { ExamAttempt, Package, QuestionWithAnswer } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ExamResultPage({
  params,
}: {
  params: Promise<{ packageId: string; attemptId: string }>;
}) {
  const { packageId, attemptId } = await params;
  const { userId, profile } = await requireUser();
  const supabase = await createClient();

  const { data: attemptData } = await supabase
    .from("exam_attempts")
    .select("*")
    .eq("id", attemptId)
    .eq("package_id", packageId)
    .single();

  if (!attemptData) {
    notFound();
  }

  const attempt = attemptData as ExamAttempt;
  if (attempt.user_id !== userId && profile.role !== "admin") {
    redirect("/dashboard");
  }

  if (!attempt.finished_at) {
    redirect(`/dashboard/exam/${packageId}`);
  }

  const admin = createAdminClient();
  const [pkgRes, questionsRes] = await Promise.all([
    admin.from("packages").select("*").eq("id", packageId).single(),
    admin
      .from("questions")
      .select("*, question_answers(question_id, correct_option, explanation)")
      .eq("package_id", packageId)
      .order("order_num", { ascending: true }),
  ]);

  if (!pkgRes.data) {
    notFound();
  }

  const normalizedQuestions = ((questionsRes.data ?? []) as Array<
    QuestionWithAnswer & {
      question_answers:
        | QuestionWithAnswer["question_answers"]
        | QuestionWithAnswer["question_answers"][];
    }
  >).map((item) => ({
    ...item,
    question_answers: Array.isArray(item.question_answers)
      ? item.question_answers[0] ?? null
      : item.question_answers ?? null,
  }));

  return (
    <ExamResultClient
      pkg={pkgRes.data as Package}
      attempt={attempt}
      questions={normalizedQuestions}
    />
  );
}
