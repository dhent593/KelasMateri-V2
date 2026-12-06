import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { UserNavbar } from "@/components/user/UserNavbar";
import { WhatsAppFloatingButton } from "@/components/WhatsAppFloatingButton";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const [session, settingsRes] = await Promise.all([
    getCurrentSession(),
    supabase
      .from("payment_settings")
      .select("whatsapp_number")
      .eq("id", 1)
      .single(),
  ]);

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <UserNavbar profile={session.profile} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <WhatsAppFloatingButton
        phoneNumber={settingsRes.data?.whatsapp_number}
      />
    </div>
  );
}
