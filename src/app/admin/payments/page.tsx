import { createClient } from "@/lib/supabase/server";
import {
  PaymentsManager,
  type AdminPaymentItem,
} from "@/components/admin/PaymentsManager";
import type { PaymentStatus } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const supabase = await createClient();

  const { data } = await supabase
    .from("payment_proofs")
    .select(
      `
      id,
      user_id,
      package_id,
      amount,
      sender_name,
      proof_image_url,
      status,
      admin_note,
      created_at,
      profiles:user_id (full_name, email),
      packages:package_id (title)
    `
    )
    .order("created_at", { ascending: false });

  const rawRows = (data ?? []) as unknown as Array<{
    id: string;
    user_id: string;
    package_id: string;
    amount: number;
    sender_name: string;
    proof_image_url: string;
    status: PaymentStatus;
    admin_note: string | null;
    created_at: string;
    profiles: { full_name: string; email: string } | null;
    packages: { title: string } | null;
  }>;

  const paymentsWithUrls: AdminPaymentItem[] = await Promise.all(
    rawRows.map(async (row) => {
      let signedUrl: string | null = null;
      if (row.proof_image_url) {
        const { data: signed } = await supabase.storage
          .from("payment-proofs")
          .createSignedUrl(row.proof_image_url, 3600);
        signedUrl = signed?.signedUrl ?? null;
      }

      return {
        id: row.id,
        user_id: row.user_id,
        package_id: row.package_id,
        amount: row.amount,
        sender_name: row.sender_name,
        proof_image_url: row.proof_image_url,
        signedUrl,
        status: row.status,
        admin_note: row.admin_note,
        created_at: row.created_at,
        user_name: row.profiles?.full_name || "User",
        user_email: row.profiles?.email || "-",
        package_title: row.packages?.title || "Paket Dihapus",
      };
    })
  );

  return <PaymentsManager initialPayments={paymentsWithUrls} />;
}
