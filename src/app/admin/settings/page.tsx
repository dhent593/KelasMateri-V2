import { createClient } from "@/lib/supabase/server";
import { PaymentSettingsForm } from "@/components/admin/PaymentSettingsForm";
import type { PaymentSettings } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("payment_settings")
    .select("*")
    .eq("id", 1)
    .single();

  const hasEwalletColumns = Boolean(
    data && Object.prototype.hasOwnProperty.call(data, "ewallet_number")
  );

  const settings: PaymentSettings = (data as PaymentSettings) ?? {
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0A2558]">
          Pengaturan Pembayaran
        </h1>
        <p className="text-sm text-slate-600">
          Kelola tujuan transfer dan kontak WhatsApp konfirmasi.
        </p>
      </div>
      <PaymentSettingsForm
        initialSettings={settings}
        hasEwalletColumns={hasEwalletColumns}
      />
    </div>
  );
}
