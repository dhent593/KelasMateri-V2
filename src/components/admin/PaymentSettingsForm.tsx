"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PaymentSettings } from "@/types/database";

export function PaymentSettingsForm({
  initialSettings,
  hasEwalletColumns = false,
}: {
  initialSettings: PaymentSettings;
  hasEwalletColumns?: boolean;
}) {
  const router = useRouter();
  const [bankName, setBankName] = React.useState(initialSettings.bank_name);
  const [accountNumber, setAccountNumber] = React.useState(
    initialSettings.account_number
  );
  const [accountHolder, setAccountHolder] = React.useState(
    initialSettings.account_holder
  );
  const [ewalletName, setEwalletName] = React.useState(
    initialSettings.ewallet_name ?? "DANA"
  );
  const [ewalletNumber, setEwalletNumber] = React.useState(
    initialSettings.ewallet_number ?? "089632321244"
  );
  const [ewalletHolder, setEwalletHolder] = React.useState(
    initialSettings.ewallet_holder ?? "Arif Setiawan"
  );
  const [whatsappNumber, setWhatsappNumber] = React.useState(
    initialSettings.whatsapp_number
  );
  const [qrisUrl, setQrisUrl] = React.useState(
    initialSettings.qris_image_url || ""
  );
  const [uploadingQris, setUploadingQris] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  async function handleQrisUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("File QRIS harus berupa gambar (PNG/JPG/WEBP).");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Ukuran gambar QRIS maksimal 2MB.");
      return;
    }

    setUploadingQris(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop() || "png";
      const filePath = `settings/qris-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("question-images")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: pub } = supabase.storage
        .from("question-images")
        .getPublicUrl(filePath);

      setQrisUrl(pub.publicUrl);
      toast.success("Gambar QRIS berhasil diunggah. Jangan lupa klik Simpan.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengunggah gambar QRIS."
      );
    } finally {
      setUploadingQris(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();
      const basePayload = {
        id: 1,
        bank_name: bankName.trim(),
        account_number: accountNumber.trim(),
        account_holder: accountHolder.trim(),
        whatsapp_number: whatsappNumber.trim(),
        qris_image_url: qrisUrl.trim() || null,
      };

      const { error } = await supabase.from("payment_settings").upsert({
        ...basePayload,
        ewallet_name: ewalletName.trim() || null,
        ewallet_number: ewalletNumber.trim() || null,
        ewallet_holder: ewalletHolder.trim() || null,
      });

      if (error) {
        if (error.message?.includes("ewallet_")) {
          const { error: fallbackErr } = await supabase
            .from("payment_settings")
            .upsert(basePayload);
          if (fallbackErr) throw fallbackErr;
          toast.warning(
            "Data Bank/WA/QRIS disimpan, namun kolom E-Wallet belum ada di Supabase sehingga E-Wallet belum tersimpan."
          );
          router.refresh();
          return;
        } else {
          throw error;
        }
      }

      toast.success("Pengaturan pembayaran berhasil disimpan.");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan pengaturan pembayaran."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader className="border-b border-slate-100">
        <CardTitle>Rekening Transfer, QRIS &amp; Kontak WhatsApp</CardTitle>
        <p className="text-sm text-slate-600">
          Informasi ini akan ditampilkan ke user pada halaman submit bukti
          pembayaran.
        </p>
      </CardHeader>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bankName">Nama Bank / E-Wallet</Label>
              <Input
                id="bankName"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="accountNumber">Nomor Rekening</Label>
              <Input
                id="accountNumber"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="accountHolder">Atas Nama</Label>
              <Input
                id="accountHolder"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="whatsappNumber">
                Nomor WhatsApp Admin (awal 62)
              </Label>
              <Input
                id="whatsappNumber"
                placeholder="6289632321244"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            {!hasEwalletColumns && (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Kolom E-Wallet belum ditambahkan ke tabel{" "}
                <code>payment_settings</code> di Supabase. Jalankan SQL{" "}
                <code>ALTER TABLE</code> agar perubahan E-Wallet tersimpan.
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="ewalletName">Nama E-Wallet</Label>
                <Input
                  id="ewalletName"
                  placeholder="DANA"
                  value={ewalletName}
                  onChange={(e) => setEwalletName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ewalletNumber">Nomor E-Wallet</Label>
                <Input
                  id="ewalletNumber"
                  placeholder="089632321244"
                  value={ewalletNumber}
                  onChange={(e) => setEwalletNumber(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ewalletHolder">Atas Nama E-Wallet</Label>
                <Input
                  id="ewalletHolder"
                  placeholder="Arif Setiawan"
                  value={ewalletHolder}
                  onChange={(e) => setEwalletHolder(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <Label>Gambar QRIS (Opsional)</Label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                {uploadingQris ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>Upload QRIS</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleQrisUpload}
                  className="hidden"
                />
              </label>

              {qrisUrl && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setQrisUrl("")}
                  className="text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus QRIS
                </Button>
              )}
            </div>

            {qrisUrl && (
              <div className="mt-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrisUrl}
                  alt="QRIS KelasMateri"
                  className="h-44 w-44 rounded-lg border border-slate-200 bg-white object-contain p-2"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Simpan Pengaturan
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
