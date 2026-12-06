import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  UserLiveJoinClient,
  type UserJoinedLiveItem,
} from "@/components/user/UserLiveJoinClient";
import type { LiveSessionStatus } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function UserLiveJoinPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code = "" } = await searchParams;
  const { userId } = await requireUser();
  const supabase = await createClient();

  const { data } = await supabase
    .from("live_participants")
    .select(
      `
      session_id,
      total_score,
      correct_count,
      live_sessions:session_id (room_code, title, status)
    `
    )
    .eq("user_id", userId)
    .order("joined_at", { ascending: false })
    .limit(10);

  const recentSessions: UserJoinedLiveItem[] = (
    (data ?? []) as unknown as Array<{
      session_id: string;
      total_score: number;
      correct_count: number;
      live_sessions: {
        room_code: string;
        title: string;
        status: LiveSessionStatus;
      } | null;
    }>
  )
    .filter((row) => Boolean(row.live_sessions))
    .map((row) => ({
      sessionId: row.session_id,
      roomCode: row.live_sessions!.room_code,
      title: row.live_sessions!.title,
      status: row.live_sessions!.status,
      totalScore: row.total_score,
      correctCount: row.correct_count,
    }));

  return (
    <UserLiveJoinClient
      initialCode={code}
      recentSessions={recentSessions}
    />
  );
}
