"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateTimeID, formatRupiah } from "@/lib/utils";
import type { PaymentStatus } from "@/types/database";

export interface AdminPaymentItem {
  id: string;
  user_id: string;
  package_id: string;
  amount: number;
  sender_name: string;
  proof_image_url: string;
  signedUrl: string | null;
  status: PaymentStatus;
  admin_note: string | null;
  created_at: string;
  user_name: string;
  user_email: string;
  package_title: string;
}

export function PaymentsManager({
  initialPayments,
}: {
  initialPayments: AdminPaymentItem[];
}) {
  const router = useRouter();
  const [payments, setPayments] =
    React.useState<AdminPaymentItem[]>(initialPayments);
  const [filter, setFilter] = React.useState<"all" | PaymentStatus>("pending");
  const [selected, setSelected] = React.useState<AdminPaymentItem | null>(null);
  const [rejectMode, setRejectMode] = React.useState(false);
  const [adminNote, setAdminNote] = React.useState("");
  const [processing, setProcessing] = React.useState(false);

  const counts = {
    pending: payments.filter((p) => p.status === "pending").length,
    approved: payments.filter((p) => p.status === "approved").length,
    rejected: payments.filter((p) => p.status === "rejected").length,
    all: payments.length,
  };

  const filtered =
    filter === "all" ? payments : payments.filter((p) => p.status === filter);

  function openPreview(item: AdminPaymentItem) {
    setSelected(item);
    setRejectMode(false);
    setAdminNote(item.admin_note || "");
  }

  async function handleApprove() {
    if (!selected) return;
    setProcessing(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("approve_payment_proof", {
        p_proof_id: selected.id,
        p_note: adminNote.trim() || null,
      });

      if (error) throw error;

      setPayments((prev) =>
        prev.map((p) =>
          p.id === selected.id
            ? {
                ...p,
                status: "approved",
                admin_note: adminNote.trim() || p.admin_note,
              }
            : p
        )
      );
      toast.success(
        `Pembayaran disetujui dan akses paket "${selected.package_title}" telah dibuka untuk ${selected.user_name}.`
      );
      setSelected(null);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyetujui pembayaran."
      );
    } finally {
      setProcessing(false);
    }
  }

  async function handleReject() {
    if (!selected) return;
    if (!adminNote.trim()) {
      toast.error("Mohon isi alasan penolakan agar user dapat memperbaikinya.");
      return;
    }

    setProcessing(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("reject_payment_proof", {
        p_proof_id: selected.id,
        p_note: adminNote.trim(),
      });

      if (error) throw error;

      setPayments((prev) =>
        prev.map((p) =>
          p.id === selected.id
            ? { ...p, status: "rejected", admin_note: adminNote.trim() }
            : p
        )
      );
      toast.success("Bukti pembayaran ditolak dengan catatan.");
      setSelected(null);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menolak pembayaran."
      );
    } finally {
      setProcessing(false);
    }
  }

  const isPdf = (path: string) => path.toLowerCase().endsWith(".pdf");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0A2558]">
          Verifikasi Pembayaran
        </h1>
        <p className="text-sm text-slate-600">
          Periksa bukti transfer yang diunggah user dan buka akses paket secara
          otomatis.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "pending", label: `Pending (${counts.pending})` },
            { key: "approved", label: `Disetujui (${counts.approved})` },
            { key: "rejected", label: `Ditolak (${counts.rejected})` },
            { key: "all", label: `Semua (${counts.all})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              filter === tab.key
                ? "bg-[#1D63EC] text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Tidak ada pengajuan pembayaran pada filter ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-4 py-3.5">Paket Soal</th>
                    <th className="px-4 py-3.5">Pengirim &amp; Nominal</th>
                    <th className="px-4 py-3.5">Tanggal</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => openPreview(item)}
                      className="cursor-pointer hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#0A2558]">
                          {item.user_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.user_email}
                        </p>
                      </td>
                      <td className="px-4 py-4 font-medium text-slate-800">
                        {item.package_title}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-semibold text-[#0A2558]">
                          {formatRupiah(item.amount)}
                        </p>
                        <p className="text-xs text-slate-500">
                          a.n. {item.sender_name}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500">
                        {formatDateTimeID(item.created_at)}
                      </td>
                      <td className="px-4 py-4">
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
                      <td className="px-5 py-4 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPreview(item);
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Periksa
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview & Action Dialog */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent
          onClose={() => setSelected(null)}
          className="max-w-xl"
        >
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>Detail Bukti Pembayaran</DialogTitle>
                <DialogDescription>
                  {selected.user_name} ({selected.user_email}) &bull;{" "}
                  {selected.package_title}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">Nama Pengirim</p>
                    <p className="font-semibold text-[#0A2558]">
                      {selected.sender_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Nominal Paket</p>
                    <p className="font-bold text-[#1D63EC]">
                      {formatRupiah(selected.amount)}
                    </p>
                  </div>
                </div>

                {/* Bukti Image / PDF */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  {selected.signedUrl ? (
                    isPdf(selected.proof_image_url) ? (
                      <div className="space-y-2 py-4">
                        <FileText className="mx-auto h-10 w-10 text-[#1D63EC]" />
                        <p className="text-xs text-slate-600">
                          Bukti transfer berupa file PDF.
                        </p>
                        <a
                          href={selected.signedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button variant="outline" size="sm">
                            Buka File PDF
                          </Button>
                        </a>
                      </div>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selected.signedUrl}
                        alt="Bukti Transfer"
                        className="mx-auto max-h-[42vh] w-auto rounded-lg object-contain"
                      />
                    )
                  ) : (
                    <p className="py-6 text-xs text-slate-500">
                      Gagal memuat preview bukti transfer.
                    </p>
                  )}
                </div>

                {/* Admin Note */}
                <div className="space-y-1.5">
                  <Label htmlFor="admin_note">
                    {rejectMode
                      ? "Alasan Penolakan (Wajib)"
                      : "Catatan Admin (Opsional)"}
                  </Label>
                  <Textarea
                    id="admin_note"
                    rows={2}
                    placeholder={
                      rejectMode
                        ? "Contoh: Nominal transfer tidak sesuai atau gambar buram."
                        : "Catatan tambahan untuk user..."
                    }
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                  />
                </div>

                <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                  {!rejectMode ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                        disabled={processing}
                        onClick={() => setRejectMode(true)}
                      >
                        <XCircle className="h-4 w-4" />
                        Tolak
                      </Button>
                      <Button
                        type="button"
                        disabled={processing}
                        onClick={handleApprove}
                      >
                        {processing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Setujui &amp; Buka Akses
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={processing}
                        onClick={() => setRejectMode(false)}
                      >
                        Batal
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={processing}
                        onClick={handleReject}
                      >
                        {processing && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        Konfirmasi Tolak Pembayaran
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
