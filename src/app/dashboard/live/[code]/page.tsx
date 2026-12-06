import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getLiveParticipantPayloadAction } from "@/app/live/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { UserLiveRoomClient } from "@/components/user/UserLiveRoomClient";

export const dynamic = "force-dynamic";

export default async function UserLiveRoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  await requireUser();

  const res = await getLiveParticipantPayloadAction(code);

  if (!res.ok) {
    return (
      <Card className="mx-auto mt-8 max-w-md">
        <CardContent className="p-8 text-center space-y-4">
          <h1 className="text-xl font-extrabold text-[#0A2558]">
            Room Tidak Ditemukan
          </h1>
          <p className="text-sm text-slate-600">{res.error}</p>
          <Link href="/dashboard/live">
            <Button>Masukkan Kode Lain</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return <UserLiveRoomClient initialData={res.data} />;
}
