"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Loader2, Save, User } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTimeID } from "@/lib/utils";
import type { Profile } from "@/types/database";

export interface ProfileAttemptItem {
  id: string;
  package_id: string;
  package_title: string;
  passing_grade: number;
  score: number;
  correct_count: number;
  total_questions: number;
  finished_at: string;
}

export function ProfileClient({
  profile,
  attempts,
}: {
  profile: Profile;
  attempts: ProfileAttemptItem[];
}) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(profile.full_name);
  const [savingName, setSavingName] = React.useState(false);

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [savingPassword, setSavingPassword] = React.useState(false);

  async function handleUpdateName(e: React.FormEvent) {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error("Nama lengkap minimal 2 karakter.");
      return;
    }

    setSavingName(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: fullName.trim() })
        .eq("id", profile.id);

      if (error) throw error;
      toast.success("Nama profil berhasil diperbarui.");
      router.refresh();
    } catch {
      toast.error("Gagal memperbarui nama profil.");
    } finally {
      setSavingName(false);
    }
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Password baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi password baru tidak cocok.");
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;

      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password berhasil diperbarui.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengubah password."
      );
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A2558]">
            Profil &amp; Riwayat Nilai
          </h1>
          <p className="text-sm text-slate-600">
            Kelola informasi akun dan lihat seluruh hasil pengerjaan soal
            Anda.
          </p>
        </div>

        <LogoutButton variant="destructive" size="default" label="Keluar Akun" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Update Profile Name */}
        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#1D63EC]" />
              Informasi Akun
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleUpdateName} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input value={profile.email} disabled />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fullName">Nama Lengkap</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" disabled={savingName}>
                {savingName ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Simpan Nama
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#1D63EC]" />
              Ubah Password
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="newPassword">Password Baru</Label>
                <Input
                  id="newPassword"
                  type="password"
                  placeholder="Minimal 6 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Konfirmasi Password Baru</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="Ulangi password baru"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" variant="outline" disabled={savingPassword}>
                {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                Perbarui Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Attempt History */}
      <Card>
        <CardHeader className="border-b border-slate-100">
          <CardTitle>Riwayat Nilai Ujian</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {attempts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Anda belum menyelesaikan paket soal apa pun.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Paket Soal</th>
                    <th className="px-4 py-3">Benar / Total</th>
                    <th className="px-4 py-3">Skor</th>
                    <th className="px-4 py-3">Tanggal Selesai</th>
                    <th className="px-5 py-3 text-right">Pembahasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attempts.map((a) => {
                    const passed = Number(a.score) >= a.passing_grade;
                    return (
                      <tr key={a.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3.5 font-semibold text-[#0A2558]">
                          {a.package_title}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {a.correct_count} / {a.total_questions}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={passed ? "success" : "warning"}>
                            {Number(a.score)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">
                          {formatDateTimeID(a.finished_at)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            href={`/dashboard/exam/${a.package_id}/result/${a.id}`}
                          >
                            <Button variant="outline" size="sm">
                              Lihat Hasil
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
