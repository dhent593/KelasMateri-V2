"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  MessageCircle,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  buildStorageFileName,
  formatDateTimeID,
  formatRupiah,
  normalizeWhatsAppNumber,
} from "@/lib/utils";
import type {
  Package,
  PaymentSettings,
  PaymentStatus,
} from "@/types/database";

export interface UserPaymentHistoryItem {
  id: string;
  package_id: string;
  package_title: string;
  amount: number;
  sender_name: string;
  status: PaymentStatus;
  admin_note: string | null;
  created_at: string;
}

interface PaymentSubmissionClientProps {
  userId: string;
  userName: string;
  userEmail: string;
  paidPackages: Package[];
  unlockedPackageIds: string[];
  initialPackageId: string;
  settings: PaymentSettings;
  initialHistory: UserPaymentHistoryItem[];
}

export function PaymentSubmissionClient({
  userId,
  userName,
  userEmail,
  paidPackages,
  unlockedPackageIds,
  initialPackageId,
  settings,
  initialHistory,
}: PaymentSubmissionClientProps) {
  const router = useRouter();
  const availableToBuy = paidPackages.filter(
    (p) => !unlockedPackageIds.includes(p.id)
  );
  const defaultPkg =
    paidPackages.find((p) => p.id === initialPackageId)?.id ||
    availableToBuy[0]?.id ||
    paidPackages[0]?.id ||
    "";

  const [selectedPkgId, setSelectedPkgId] = React.useState(defaultPkg);
  const [senderName, setSenderName] = React.useState(userName);
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState<"bank" | "ewallet" | null>(
    null
  );
  const [justSubmittedPkg, setJustSubmittedPkg] = React.useState<string | null>(
    null
  );

  const ewalletName =
    settings.ewallet_name === undefined
      ? "DANA"
      : settings.ewallet_name || "";
  const ewalletNumber =
    settings.ewallet_number === undefined
      ? "089632321244"
      : settings.ewallet_number || "";
  const ewalletHolder =
    settings.ewallet_holder === undefined
      ? "Arif Setiawan"
      : settings.ewallet_holder || "";

  const selectedPkg = paidPackages.find((p) => p.id === selectedPkgId) || null;
  const waDigits = normalizeWhatsAppNumber(settings.whatsapp_number);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    if (!allowed.includes(picked.type)) {
      toast.error("File bukti harus berupa JPG, PNG, WEBP, atau PDF.");
      return;
    }
    if (picked.size > 2 * 1024 * 1024) {
      toast.error("Ukuran file bukti maksimal 2MB.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    if (picked.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(picked));
    } else {
      setPreviewUrl(null);
    }
  }

  async function handleCopyText(
    value: string,
    key: "bank" | "ewallet",
    label: string
  ) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} disalin.`);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast.error(`Gagal menyalin ${label.toLowerCase()}.`);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPkg) {
      toast.error("Pilih paket soal yang ingin dibeli.");
      return;
    }
    if (!senderName.trim()) {
      toast.error("Masukkan nama pengirim transfer.");
      return;
    }
    if (!file) {
      toast.error("Unggah bukti pembayaran terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const safeExt = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const storagePath = `${userId}/${buildStorageFileName(safeExt)}`;

      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(storagePath, file, { upsert: false });

      if (uploadError) throw uploadError;

      const { error: insertError } = await supabase
        .from("payment_proofs")
        .insert({
          user_id: userId,
          package_id: selectedPkg.id,
          amount: selectedPkg.price,
          sender_name: senderName.trim(),
          proof_image_url: storagePath,
          status: "pending",
        });

      if (insertError) throw insertError;

      setJustSubmittedPkg(selectedPkg.title);
      setFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      toast.success(
        "Bukti pembayaran berhasil dikirim! Admin akan segera memverifikasi."
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal mengirim bukti pembayaran."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const waHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    `Halo Admin KelasMateri, saya sudah mengirim bukti pembayaran:\nNama: ${userName}\nEmail: ${userEmail}\nPaket: ${
      justSubmittedPkg || selectedPkg?.title || "-"
    }\nMohon bantuannya untuk verifikasi. Terima kasih.`
  )}`;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0A2558]">
          Pembayaran &amp; Konfirmasi Akses
        </h1>
        <p className="text-sm text-slate-600">
          Transfer sesuai nominal paket, unggah bukti transfer, lalu admin akan
          membuka akses paket Anda.
        </p>
      </div>

      {justSubmittedPkg && (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-bold text-emerald-950">
                Bukti Pembayaran Terkirim!
              </p>
              <p className="text-sm text-emerald-800">
                Pengajuan untuk paket <strong>{justSubmittedPkg}</strong> sedang
                menunggu verifikasi admin. Untuk proses lebih cepat, Anda bisa
                konfirmasi via WhatsApp.
              </p>
            </div>
          </div>
          <a href={waHref} target="_blank" rel="noopener noreferrer">
            <Button variant="whatsapp" className="shrink-0">
              <MessageCircle className="h-4 w-4" />
              Hubungi Admin via WA
            </Button>
          </a>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Payment Instructions */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100">
            <CardTitle>Instruksi Pembayaran</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#1D63EC]">
                Transfer Bank
              </p>
              <p className="text-base font-extrabold text-[#0A2558]">
                {settings.bank_name}
              </p>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2">
                <span className="font-mono text-base font-bold text-[#0A2558]">
                  {settings.account_number}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    handleCopyText(
                      settings.account_number,
                      "bank",
                      "Nomor rekening"
                    )
                  }
                >
                  {copiedKey === "bank" ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copiedKey === "bank" ? "Disalin" : "Salin"}
                </Button>
              </div>
              <p className="text-xs text-slate-600">
                a.n.{" "}
                <strong className="text-slate-900">
                  {settings.account_holder}
                </strong>
              </p>
            </div>

            {ewalletNumber && (
              <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                  Transfer E-Wallet
                </p>
                <p className="text-base font-extrabold text-[#0A2558]">
                  {ewalletName || "DANA"}
                </p>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-200 bg-white px-3 py-2">
                  <span className="font-mono text-base font-bold text-[#0A2558]">
                    {ewalletNumber}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      handleCopyText(ewalletNumber, "ewallet", "Nomor DANA")
                    }
                  >
                    {copiedKey === "ewallet" ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copiedKey === "ewallet" ? "Disalin" : "Salin"}
                  </Button>
                </div>
                {ewalletHolder && (
                  <p className="text-xs text-slate-600">
                    a.n.{" "}
                    <strong className="text-slate-900">{ewalletHolder}</strong>
                  </p>
                )}
              </div>
            )}

            {settings.qris_image_url && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-center space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Atau Scan QRIS KelasMateri
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={settings.qris_image_url}
                  alt="QRIS KelasMateri"
                  className="mx-auto max-h-56 rounded-lg object-contain"
                />
              </div>
            )}

            {selectedPkg && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">
                  Total Transfer untuk Paket Terpilih
                </p>
                <p className="mt-1 text-2xl font-extrabold text-[#1D63EC]">
                  {formatRupiah(selectedPkg.price)}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Upload Proof Form */}
        <Card className="lg:col-span-7">
          <CardHeader className="border-b border-slate-100">
            <CardTitle>Form Submit Bukti Pembayaran</CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            {paidPackages.length === 0 ? (
              <p className="text-sm text-slate-600">
                Belum ada paket berbayar yang tersedia saat ini.
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="packageSelect">Pilih Paket Soal</Label>
                  <Select
                    id="packageSelect"
                    value={selectedPkgId}
                    onChange={(e) => setSelectedPkgId(e.target.value)}
                    required
                  >
                    {paidPackages.map((pkg) => {
                      const alreadyOpen = unlockedPackageIds.includes(pkg.id);
                      return (
                        <option key={pkg.id} value={pkg.id}>
                          {pkg.title} — {formatRupiah(pkg.price)}
                          {alreadyOpen ? " (Sudah Terbuka)" : ""}
                        </option>
                      );
                    })}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="senderName">
                    Nama Pengirim (Sesuai Rekening / E-Wallet)
                  </Label>
                  <Input
                    id="senderName"
                    placeholder="Contoh: Budi Santoso"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label>Upload Bukti Transfer (JPG/PNG/PDF, maks. 2MB)</Label>
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center hover:border-blue-300">
                    <UploadCloud className="h-8 w-8 text-[#1D63EC]" />
                    <p className="mt-2 text-sm font-semibold text-[#0A2558]">
                      {file
                        ? file.name
                        : "Klik untuk memilih file bukti transfer"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Format JPG, PNG, WEBP, atau PDF (maks. 2MB)
                    </p>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>

                  {previewUrl && (
                    <div className="rounded-lg border border-slate-200 bg-white p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt="Preview bukti pembayaran"
                        className="mx-auto max-h-56 rounded object-contain"
                      />
                    </div>
                  )}

                  {file && file.type === "application/pdf" && (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
                      <FileText className="h-4 w-4 text-[#1D63EC]" />
                      <span>{file.name}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A] hover:underline"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Tanya Admin via WhatsApp
                  </a>

                  <Button type="submit" size="lg" disabled={submitting}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Kirim Bukti Pembayaran
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Payment History */}
      <Card>
        <CardHeader className="border-b border-slate-100">
          <CardTitle>Riwayat Pembayaran Anda</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {initialHistory.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Anda belum pernah mengirim bukti pembayaran.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Tanggal</th>
                    <th className="px-4 py-3">Paket Soal</th>
                    <th className="px-4 py-3">Pengirim</th>
                    <th className="px-4 py-3">Nominal</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3">Catatan Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {initialHistory.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTimeID(item.created_at)}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#0A2558]">
                        {item.package_title}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {item.sender_name}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-800">
                        {formatRupiah(item.amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        {item.status === "pending" && (
                          <Badge variant="warning">Pending</Badge>
                        )}
                        {item.status === "approved" && (
                          <Badge variant="success">Disetujui</Badge>
                        )}
                        {item.status === "rejected" && (
                          <Badge variant="destructive">Ditolak</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {item.admin_note || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
