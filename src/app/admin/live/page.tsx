import { createClient } from "@/lib/supabase/server";
import {
  AdminLiveSetupClient,
  type AdminLiveSessionRow,
  type SimpleQuestionItem,
} from "@/components/admin/AdminLiveSetupClient";
import type { LiveSession, Package } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminLivePage() {
  const supabase = await createClient();

  const [packagesRes, questionsRes, sessionsRes, participantsRes] =
    await Promise.all([
      supabase
        .from("packages")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("questions")
        .select("id, package_id, order_num, question_text")
        .order("order_num", { ascending: true }),
      supabase
        .from("live_sessions")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("live_participants").select("session_id"),
    ]);

  const packages = (packagesRes.data as Package[]) ?? [];
  const packageTitleMap = new Map(packages.map((p) => [p.id, p.title]));

  const questionsByPackage: Record<string, SimpleQuestionItem[]> = {};
  for (const q of (questionsRes.data as SimpleQuestionItem[]) ?? []) {
    if (!questionsByPackage[q.package_id]) {
      questionsByPackage[q.package_id] = [];
    }
    questionsByPackage[q.package_id].push(q);
  }

  const participantCountMap: Record<string, number> = {};
  for (const row of (participantsRes.data as Array<{ session_id: string }>) ??
    []) {
    participantCountMap[row.session_id] =
      (participantCountMap[row.session_id] ?? 0) + 1;
  }

  const initialSessions: AdminLiveSessionRow[] = (
    (sessionsRes.data as LiveSession[]) ?? []
  ).map((s) => ({
    ...s,
    packageTitle: packageTitleMap.get(s.package_id) || "Paket",
    participantCount: participantCountMap[s.id] ?? 0,
  }));

  return (
    <AdminLiveSetupClient
      packages={packages}
      questionsByPackage={questionsByPackage}
      initialSessions={initialSessions}
    />
  );
}
