import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isTimestampFutureOrNull } from "@/lib/utils";
import {
  PaymentSubmissionClient,
  type UserPaymentHistoryItem,
} from "@/components/user/PaymentSubmissionClient";
import type {
  Package,
  PaymentSettings,
  PaymentStatus,
  UserPackageAccess,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function UserPaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ package?: string }>;
}) {
  const { package: initialPackageId = "" } = await searchParams;
  const { userId, profile } = await requireUser();
  const supabase = await createClient();

  const [packagesRes, accessRes, settingsRes, historyRes] = await Promise.all([
    supabase
      .from("packages")
      .select("*")
      .eq("is_published", true)
      .eq("is_paid", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("user_package_access")
      .select("*")
      .eq("user_id", userId)
      .eq("is_unlocked", true),
    supabase.from("payment_settings").select("*").eq("id", 1).single(),
    supabase
      .from("payment_proofs")
      .select(
        `
        id,
        package_id,
        amount,
        sender_name,
        status,
        admin_note,
        created_at,
        packages:package_id (title)
      `
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
  ]);

  const unlockedPackageIds = ((accessRes.data as UserPackageAccess[]) ?? [])
    .filter((a) => isTimestampFutureOrNull(a.expires_at))
    .map((a) => a.package_id);

  const settings: PaymentSettings = (settingsRes.data as PaymentSettings) ?? {
    id: 1,
    bank_name: "Bank BRI",
    account_number: "663401036059531",
    account_holder: "Arif Setiawan",
    ewallet_name: "DANA",
    ewallet_number: "089632321244",
    ewallet_holder: "Arif Setiawan",
    qris_image_url: null,
    whatsapp_number: "6289632321244",
    updated_at: new Date().toISOString(),
  };

  const history: UserPaymentHistoryItem[] = (
    (historyRes.data ?? []) as unknown as Array<{
      id: string;
      package_id: string;
      amount: number;
      sender_name: string;
      status: PaymentStatus;
      admin_note: string | null;
      created_at: string;
      packages: { title: string } | null;
    }>
  ).map((h) => ({
    id: h.id,
    package_id: h.package_id,
    package_title: h.packages?.title || "Paket",
    amount: h.amount,
    sender_name: h.sender_name,
    status: h.status,
    admin_note: h.admin_note,
    created_at: h.created_at,
  }));

  return (
    <PaymentSubmissionClient
      userId={userId}
      userName={profile.full_name}
      userEmail={profile.email}
      paidPackages={(packagesRes.data as Package[]) ?? []}
      unlockedPackageIds={unlockedPackageIds}
      initialPackageId={initialPackageId}
      settings={settings}
      initialHistory={history}
    />
  );
}
