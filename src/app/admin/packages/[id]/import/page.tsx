import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { QuestionImportManager } from "@/components/admin/QuestionImportManager";
import type { Package } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminPackageImportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [pkgRes, maxOrderRes] = await Promise.all([
    supabase.from("packages").select("*").eq("id", id).single(),
    supabase
      .from("questions")
      .select("order_num")
      .eq("package_id", id)
      .order("order_num", { ascending: false })
      .limit(1),
  ]);

  if (!pkgRes.data) {
    notFound();
  }

  const maxOrder = maxOrderRes.data?.[0]?.order_num ?? 0;

  return (
    <QuestionImportManager
      pkg={pkgRes.data as Package}
      startingOrderNum={maxOrder + 1}
    />
  );
}
