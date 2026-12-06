import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { QuestionsManager } from "@/components/admin/QuestionsManager";
import type { Package, QuestionWithAnswer } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminPackageQuestionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [pkgRes, questionsRes] = await Promise.all([
    supabase.from("packages").select("*").eq("id", id).single(),
    supabase
      .from("questions")
      .select("*, question_answers(question_id, correct_option, explanation)")
      .eq("package_id", id)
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
    <QuestionsManager
      pkg={pkgRes.data as Package}
      initialQuestions={normalizedQuestions}
    />
  );
}
