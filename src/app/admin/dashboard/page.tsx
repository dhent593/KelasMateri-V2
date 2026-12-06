import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Clock,
  KeyRound,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTimeID, formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const [
    usersRes,
    packagesRes,
    pendingRes,
    activeAccessRes,
    recentPendingRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "user"),
    supabase.from("packages").select("*", { count: "exact", head: true }),
    supabase
      .from("payment_proofs")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("user_package_access")
      .select("*", { count: "exact", head: true })
      .eq("is_unlocked", true),
    supabase
      .from("payment_proofs")
      .select(
        `
        id,
        amount,
        sender_name,
        created_at,
        profiles:user_id (full_name, email),
        packages:package_id (title)
      `
      )
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const metrics = [
    {
      label: "Total User",
      value: usersRes.count ?? 0,
      icon: Users,
      color: "bg-blue-50 text-[#1D63EC]",
      href: "/admin/access",
    },
    {
      label: "Total Paket Soal",
      value: packagesRes.count ?? 0,
      icon: BookOpen,
      color: "bg-indigo-50 text-indigo-600",
      href: "/admin/packages",
    },
    {
      label: "Bukti Bayar Pending",
      value: pendingRes.count ?? 0,
      icon: Clock,
      color: "bg-amber-50 text-amber-600",
      href: "/admin/payments",
    },
    {
      label: "Total Akses Aktif",
      value: activeAccessRes.count ?? 0,
      icon: KeyRound,
      color: "bg-emerald-50 text-emerald-600",
      href: "/admin/access",
    },
  ];

  const recentPending = (recentPendingRes.data ?? []) as unknown as Array<{
    id: string;
    amount: number;
    sender_name: string;
    created_at: string;
    profiles: { full_name: string; email: string } | null;
    packages: { title: string } | null;
  }>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A2558]">
            Dashboard Admin
          </h1>
          <p className="text-sm text-slate-600">
            Pantau aktivitas pengguna, paket soal, dan verifikasi pembayaran.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/admin/packages">
            <Button>Kelola Paket Soal</Button>
          </Link>
          <Link href="/admin/access">
            <Button variant="outline">Buka / Kunci Akses</Button>
          </Link>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <Link key={metric.label} href={metric.href}>
            <Card className="transition-colors hover:border-blue-200">
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {metric.label}
                  </p>
                  <p className="mt-1.5 text-3xl font-extrabold text-[#0A2558]">
                    {metric.value}
                  </p>
                </div>
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${metric.color}`}
                >
                  <metric.icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Pending Payment Proofs Preview */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <CardTitle>Bukti Pembayaran Menunggu Verifikasi</CardTitle>
            <p className="mt-0.5 text-xs text-slate-500">
              Periksa bukti transfer user dan aktifkan akses paket soal.
            </p>
          </div>
          <Link href="/admin/payments">
            <Button variant="outline" size="sm">
              Lihat Semua
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {recentPending.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada bukti pembayaran yang menunggu verifikasi saat ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">User</th>
                    <th className="px-5 py-3">Paket</th>
                    <th className="px-5 py-3">Pengirim</th>
                    <th className="px-5 py-3">Nominal</th>
                    <th className="px-5 py-3">Waktu</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentPending.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#0A2558]">
                          {item.profiles?.full_name || "User"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.profiles?.email}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-700">
                        {item.packages?.title || "-"}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {item.sender_name}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-[#0A2558]">
                        {formatRupiah(item.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTimeID(item.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Badge variant="warning">Pending</Badge>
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
