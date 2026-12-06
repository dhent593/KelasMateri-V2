import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  ProfileClient,
  type ProfileAttemptItem,
} from "@/components/user/ProfileClient";

export const dynamic = "force-dynamic";

export default async function UserProfilePage() {
  const { userId, profile } = await requireUser();
  const supabase = await createClient();

  const { data } = await supabase
    .from("exam_attempts")
    .select(
      `
      id,
      package_id,
      score,
      correct_count,
      total_questions,
      finished_at,
      packages:package_id (title, passing_grade)
    `
    )
    .eq("user_id", userId)
    .not("finished_at", "is", null)
    .order("finished_at", { ascending: false });

  const attempts: ProfileAttemptItem[] = (
    (data ?? []) as unknown as Array<{
      id: string;
      package_id: string;
      score: number;
      correct_count: number;
      total_questions: number;
      finished_at: string;
      packages: { title: string; passing_grade: number } | null;
    }>
  ).map((row) => ({
    id: row.id,
    package_id: row.package_id,
    package_title: row.packages?.title || "Paket",
    passing_grade: row.packages?.passing_grade ?? 70,
    score: row.score,
    correct_count: row.correct_count,
    total_questions: row.total_questions,
    finished_at: row.finished_at,
  }));

  return <ProfileClient profile={profile} attempts={attempts} />;
}
