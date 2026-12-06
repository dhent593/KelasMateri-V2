"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Radio, Trophy } from "lucide-react";
import { toast } from "sonner";
import { joinLiveRoomAction } from "@/app/live/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LiveSessionStatus } from "@/types/database";

export interface UserJoinedLiveItem {
  sessionId: string;
  roomCode: string;
  title: string;
  status: LiveSessionStatus;
  totalScore: number;
  correctCount: number;
}

export function UserLiveJoinClient({
  initialCode,
  recentSessions,
}: {
  initialCode: string;
  recentSessions: UserJoinedLiveItem[];
}) {
  const router = useRouter();
  const [code, setCode] = React.useState(initialCode.toUpperCase());
  const [joining, setJoining] = React.useState(false);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) {
      toast.error("Masukkan kode Live Quiz dari admin.");
      return;
    }

    setJoining(true);
    try {
      const res = await joinLiveRoomAction(code);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      router.push(`/dashboard/live/${res.roomCode}`);
    } catch {
      toast.error("Gagal bergabung ke room Live Quiz.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl bg-[#0A2558] p-6 text-white sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-200">
          <Radio className="h-3.5 w-3.5" />
          <span>Live Quiz Real-Time</span>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">
          Gabung Live Quiz
        </h1>
        <p className="mt-1.5 text-sm text-blue-100">
          Masukkan kode room dari Admin untuk masuk ke lobby dan mengerjakan
          kuis secara serentak bersama peserta lain.
        </p>
      </div>

      <Card>
        <CardHeader className="border-b border-slate-100">
          <CardTitle>Masukkan Kode Room</CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          <form onSubmit={handleJoin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="roomCode">Kode Live Quiz (6 Karakter)</Label>
              <Input
                id="roomCode"
                placeholder="Contoh: KM4829"
                maxLength={10}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="h-12 text-center font-mono text-xl font-extrabold tracking-[0.25em] uppercase"
                required
              />
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={joining}
            >
              {joining ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              Gabung ke Lobby
            </Button>
          </form>
        </CardContent>
      </Card>

      {recentSessions.length > 0 && (
        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="h-4 w-4 text-amber-500" />
              Riwayat Live Quiz Anda
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {recentSessions.map((item) => (
              <div
                key={item.sessionId}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-[#0A2558]">
                      {item.roomCode}
                    </span>
                    <span className="font-bold text-[#0A2558]">
                      {item.title}
                    </span>
                    {item.status === "finished" ? (
                      <Badge variant="success">Selesai</Badge>
                    ) : (
                      <Badge variant="warning">Aktif</Badge>
                    )}
                  </div>
                  <p className="mt-1 tabular-nums text-xs text-slate-500">
                    Skor: <strong>{item.totalScore}</strong> &bull; Benar:{" "}
                    {item.correctCount}
                  </p>
                </div>

                <Link href={`/dashboard/live/${item.roomCode}`}>
                  <Button variant="outline" size="sm">
                    {item.status === "finished"
                      ? "Lihat Peringkat"
                      : "Masuk Room"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
