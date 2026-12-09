import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CatExamClient } from "@/components/user/CatExamClient";
import { isExamDurationExpired } from "@/lib/utils";
import type { OptionKey, Package, Question } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ExamPage({
  params,
}: {
  params: Promise<{ packageId: string }>;
}) {
  const { packageId } = await params;
  const { userId } = await requireUser();
  const supabase = await createClient();

  const { data: pkgData } = await supabase
    .from("packages")
    .select("*")
    .eq("id", packageId)
    .single();

  if (!pkgData) {
    redirect("/dashboard");
  }

  const pkg = pkgData as Package;

  // Validasi akses di sisi server via RLS helper RPC
  const { data: hasAccess } = await supabase.rpc("has_package_access", {
    p_package_id: packageId,
  });

  if (!hasAccess) {
    return (
      <Card className="mx-auto max-w-lg mt-8">
        <CardContent className="p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#0A2558]">
            Paket Soal Terkunci
          </h1>
          <p className="text-sm text-slate-600">
            Paket <strong>{pkg.title}</strong> merupakan paket berbayar dan
            akses Anda belum aktif atau telah berakhir.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link href="/dashboard">
              <Button variant="outline">Kembali ke Katalog</Button>
            </Link>
            <Link href={`/dashboard/payment?package=${pkg.id}`}>
              <Button>Buka Akses Sekarang</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Ambil butir soal (tanpa tabel question_answers!)
  const { data: questionsData } = await supabase
    .from("questions")
    .select(
      "id, package_id, order_num, question_text, image_url, option_a, option_b, option_c, option_d, option_e, option_a_image_url, option_b_image_url, option_c_image_url, option_d_image_url, option_e_image_url, created_at"
    )
    .eq("package_id", packageId)
    .order("order_num", { ascending: true });

  const questions = (questionsData as Question[]) ?? [];

  if (questions.length === 0) {
    return (
      <Card className="mx-auto max-w-lg mt-8">
        <CardContent className="p-8 text-center space-y-4">
          <h1 className="text-xl font-extrabold text-[#0A2558]">
            Soal Belum Tersedia
          </h1>
          <p className="text-sm text-slate-600">
            Admin belum menambahkan butir soal untuk paket{" "}
            <strong>{pkg.title}</strong>.
          </p>
          <Link href="/dashboard">
            <Button>Kembali ke Katalog</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  // Cek apakah ada attempt yang belum selesai agar refresh tidak mengulang timer dari awal
  const { data: activeAttempt } = await supabase
    .from("exam_attempts")
    .select("*")
    .eq("user_id", userId)
    .eq("package_id", packageId)
    .is("finished_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let attemptId = activeAttempt?.id as string | undefined;
  let startedAt = activeAttempt?.started_at as string | undefined;
  let initialAnswers =
    (activeAttempt?.answers_json as Record<string, OptionKey> | undefined) ??
    {};

  // Jika attempt sebelumnya sudah melewati durasi timer, tutup otomatis & buat baru
  if (
    activeAttempt &&
    pkg.use_timer &&
    isExamDurationExpired(activeAttempt.started_at, pkg.duration_minutes)
  ) {
    const admin = createAdminClient();
    await admin
      .from("exam_attempts")
      .update({
        finished_at: new Date().toISOString(),
        total_questions: questions.length,
      })
      .eq("id", activeAttempt.id);
    attemptId = undefined;
    initialAnswers = {};
  }

  if (!attemptId || !startedAt) {
    const { data: newAttempt, error: createErr } = await supabase
      .from("exam_attempts")
      .insert({
        user_id: userId,
        package_id: packageId,
        total_questions: questions.length,
      })
      .select("id, started_at")
      .single();

    if (createErr || !newAttempt) {
      redirect("/dashboard");
    }
    attemptId = newAttempt.id as string;
    startedAt = newAttempt.started_at as string;
    initialAnswers = {};
  }

  return (
    <CatExamClient
      attemptId={attemptId as string}
      startedAt={startedAt as string}
      pkg={pkg}
      questions={questions}
      initialAnswers={initialAnswers}
    />
  );
}
