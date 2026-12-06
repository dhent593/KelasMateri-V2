import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminSidebar } from "@/components/admin/AdminSidebar";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const [session, pendingRes] = await Promise.all([
    getCurrentSession(),
    supabase
      .from("payment_proofs")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
  ]);

  if (!session) {
    redirect("/login");
  }
  if (session.profile.role !== "admin") {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <AdminSidebar
        profile={session.profile}
        pendingPaymentsCount={pendingRes.count ?? 0}
      />
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
