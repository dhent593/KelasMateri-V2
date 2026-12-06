import { Award, BookOpen, CheckCircle2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isTimestampFutureOrNull } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import {
  PackageCatalog,
  type CatalogPackageItem,
} from "@/components/user/PackageCatalog";
import type {
  ExamAttempt,
  Package,
  PaymentProof,
  UserPackageAccess,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function UserDashboardPage() {
  const { userId, profile } = await requireUser();
  const supabase = await createClient();

  const [pkgRes, countRes, accessRes, pendingRes, attemptsRes] =
    await Promise.all([
      supabase
        .from("packages")
        .select("*")
        .eq("is_published", true)
        .order("is_paid", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase.rpc("get_package_question_counts"),
      supabase
        .from("user_package_access")
        .select("*")
        .eq("user_id", userId),
      supabase
        .from("payment_proofs")
        .select("package_id, status")
        .eq("user_id", userId)
        .eq("status", "pending"),
      supabase
        .from("exam_attempts")
        .select("id, score, finished_at")
        .eq("user_id", userId)
        .not("finished_at", "is", null),
    ]);

  const rawPackages = (pkgRes.data as Package[]) ?? [];
  const countsMap: Record<string, number> = {};
  if (Array.isArray(countRes.data)) {
    for (const row of countRes.data as Array<{
      package_id: string;
      question_count: number;
    }>) {
      countsMap[row.package_id] = Number(row.question_count);
    }
  }

  const accessList = (accessRes.data as UserPackageAccess[]) ?? [];
  const pendingSet = new Set(
    ((pendingRes.data as Array<Pick<PaymentProof, "package_id">>) ?? []).map(
      (p) => p.package_id
    )
  );
  const finishedAttempts = (attemptsRes.data as Array<Pick<ExamAttempt, "id" | "score">>) ?? [];

  const isAdmin = profile.role === "admin";

  const catalogPackages: CatalogPackageItem[] = rawPackages.map((pkg) => {
    const access = accessList.find((a) => a.package_id === pkg.id);
    const notExpired = isTimestampFutureOrNull(access?.expires_at);
    const isUnlocked =
      isAdmin || !pkg.is_paid || Boolean(access?.is_unlocked && notExpired);

    return {
      ...pkg,
      questionCount: countsMap[pkg.id] ?? 0,
      isUnlocked,
      expiresAt: access?.expires_at ?? null,
      hasPendingPayment: pendingSet.has(pkg.id),
    };
  });

  const unlockedCount = catalogPackages.filter((p) => p.isUnlocked).length;
  const avgScore =
    finishedAttempts.length > 0
      ? Math.round(
          (finishedAttempts.reduce((acc, a) => acc + Number(a.score), 0) /
            finishedAttempts.length) *
            10
        ) / 10
      : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-[#0A2558] p-6 text-white sm:p-7">
        <h1 className="text-xl font-extrabold sm:text-2xl">
          Halo, {profile.full_name}
        </h1>
        <p className="mt-1 text-sm text-blue-100">
          Pilih paket soal gratis atau premium untuk mulai berlatih dan evaluasi
          hasil belajarmu.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Card className="border-white/10 bg-white/10 text-white shadow-none">
            <CardContent className="flex items-center gap-3 p-4">
              <div className="rounded-lg bg-white/15 p-2.5">
                <BookOpen className="h-5 w-5 text-blue-200" />
              </div>
              <div>
                <p className="text-xs text-blue-200">Paket Terbuka</p>
                <p className="text-xl font-extrabold">{unlockedCount} Paket</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-white/10 bg-white/10 text-white shadow-none">
            <CardContent className="flex items-center gap-3 p-4">
              <div className="rounded-lg bg-white/15 p-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-300" />
              </div>
              <div>
                <p className="text-xs text-blue-200">Ujian Selesai</p>
                <p className="text-xl font-extrabold">
                  {finishedAttempts.length} Kali
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-white/10 bg-white/10 text-white shadow-none">
            <CardContent className="flex items-center gap-3 p-4">
              <div className="rounded-lg bg-white/15 p-2.5">
                <Award className="h-5 w-5 text-amber-300" />
              </div>
              <div>
                <p className="text-xs text-blue-200">Rata-rata Skor</p>
                <p className="text-xl font-extrabold">{avgScore}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <PackageCatalog packages={catalogPackages} />
    </div>
  );
}
