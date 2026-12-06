import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminLiveHostRoom } from "@/components/admin/AdminLiveHostRoom";
import { getNowTimestamp } from "@/lib/utils";
import type {
  LiveParticipant,
  LiveSession,
  QuestionWithAnswer,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminLiveSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = await createClient();

  const { data: sessionData } = await supabase
    .from("live_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();

  if (!sessionData) {
    notFound();
  }

  const session = sessionData as LiveSession;
  const questionIds = Array.isArray(session.question_ids)
    ? session.question_ids
    : [];

  const [questionsRes, participantsRes, answersRes] = await Promise.all([
    questionIds.length > 0
      ? supabase
          .from("questions")
          .select(
            "*, question_answers(question_id, correct_option, explanation)"
          )
          .in("id", questionIds)
      : Promise.resolve({ data: [] }),
    supabase
      .from("live_participants")
      .select("*")
      .eq("session_id", session.id),
    supabase
      .from("live_answers")
      .select("question_id")
      .eq("session_id", session.id),
  ]);

  const qMap = new Map<string, QuestionWithAnswer>();
  for (const item of (questionsRes.data ?? []) as Array<
    QuestionWithAnswer & {
      question_answers:
        | QuestionWithAnswer["question_answers"]
        | QuestionWithAnswer["question_answers"][];
    }
  >) {
    qMap.set(item.id, {
      ...item,
      question_answers: Array.isArray(item.question_answers)
        ? item.question_answers[0] ?? null
        : item.question_answers ?? null,
    });
  }

  const orderedQuestions = questionIds
    .map((id) => qMap.get(id))
    .filter((q): q is QuestionWithAnswer => Boolean(q));

  const answeredByQuestion: Record<string, number> = {};
  for (const row of (answersRes.data as Array<{ question_id: string }>) ??
    []) {
    answeredByQuestion[row.question_id] =
      (answeredByQuestion[row.question_id] ?? 0) + 1;
  }

  return (
    <AdminLiveHostRoom
      initialSession={session}
      initialServerNowMs={getNowTimestamp()}
      questions={orderedQuestions}
      initialParticipants={(participantsRes.data as LiveParticipant[]) ?? []}
      initialAnsweredByQuestion={answeredByQuestion}
    />
  );
}
