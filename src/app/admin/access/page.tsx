import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AccessControlManager } from "@/components/admin/AccessControlManager";
import type { Package, Profile, UserPackageAccess } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminAccessPage() {
  const { userId } = await requireAdmin();
  const supabase = await createClient();

  const [usersRes, packagesRes, accessRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("packages")
      .select("*")
      .eq("is_paid", true)
      .order("created_at", { ascending: false }),
    supabase.from("user_package_access").select("*"),
  ]);

  return (
    <AccessControlManager
      currentAdminId={userId}
      users={(usersRes.data as Profile[]) ?? []}
      paidPackages={(packagesRes.data as Package[]) ?? []}
      initialAccessList={(accessRes.data as UserPackageAccess[]) ?? []}
    />
  );
}
