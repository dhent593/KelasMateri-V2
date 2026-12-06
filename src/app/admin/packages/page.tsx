import { createClient } from "@/lib/supabase/server";
import { PackagesManager } from "@/components/admin/PackagesManager";
import type { Package } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminPackagesPage() {
  const supabase = await createClient();

  const [pkgRes, countRes] = await Promise.all([
    supabase
      .from("packages")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.rpc("get_package_question_counts"),
  ]);

  const packages = (pkgRes.data as Package[]) ?? [];
  const questionCounts: Record<string, number> = {};
  if (Array.isArray(countRes.data)) {
    for (const row of countRes.data as Array<{
      package_id: string;
      question_count: number;
    }>) {
      questionCounts[row.package_id] = Number(row.question_count);
    }
  }

  return (
    <PackagesManager
      initialPackages={packages}
      questionCounts={questionCounts}
    />
  );
}
