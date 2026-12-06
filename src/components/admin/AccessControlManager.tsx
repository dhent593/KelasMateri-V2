"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  KeyRound,
  Lock,
  LockOpen,
  Search,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatDateID, formatRupiah, isTimestampExpired } from "@/lib/utils";
import type {
  Package,
  Profile,
  UserPackageAccess,
} from "@/types/database";

interface AccessControlManagerProps {
  currentAdminId: string;
  users: Profile[];
  paidPackages: Package[];
  initialAccessList: UserPackageAccess[];
}

export function AccessControlManager({
  currentAdminId,
  users,
  paidPackages,
  initialAccessList,
}: AccessControlManagerProps) {
  const router = useRouter();
  const [userList, setUserList] = React.useState<Profile[]>(users);
  const [accessList, setAccessList] =
    React.useState<UserPackageAccess[]>(initialAccessList);
  const [search, setSearch] = React.useState("");
  const [selectedUserId, setSelectedUserId] = React.useState<string>(
    users.find((u) => u.role === "user")?.id || users[0]?.id || ""
  );
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

  const filteredUsers = userList.filter((u) => {
    const q = search.toLowerCase();
    return (
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const selectedUser = userList.find((u) => u.id === selectedUserId) || null;

  function getAccessRecord(userId: string, packageId: string) {
    return accessList.find(
      (a) => a.user_id === userId && a.package_id === packageId
    );
  }

  function countUnlockedForUser(userId: string) {
    return accessList.filter(
      (a) => a.user_id === userId && a.is_unlocked
    ).length;
  }

  async function handleToggleAccess(pkg: Package, nextUnlocked: boolean) {
    if (!selectedUser) return;
    const key = `${selectedUser.id}:${pkg.id}`;
    setBusyKey(key);

    try {
      const supabase = createClient();
      const existing = getAccessRecord(selectedUser.id, pkg.id);

      let nextExpiresAt: string | null = existing?.expires_at ?? null;
      if (nextUnlocked && !nextExpiresAt && pkg.access_duration_days) {
        const d = new Date();
        d.setDate(d.getDate() + pkg.access_duration_days);
        nextExpiresAt = d.toISOString();
      }

      const { data, error } = await supabase
        .from("user_package_access")
        .upsert(
          {
            user_id: selectedUser.id,
            package_id: pkg.id,
            is_unlocked: nextUnlocked,
            expires_at: nextUnlocked ? nextExpiresAt : existing?.expires_at ?? null,
            updated_by: currentAdminId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,package_id" }
        )
        .select("*")
        .single();

      if (error) throw error;

      const updatedRow = data as UserPackageAccess;
      setAccessList((prev) => {
        const exists = prev.some((r) => r.id === updatedRow.id);
        if (exists) {
          return prev.map((r) => (r.id === updatedRow.id ? updatedRow : r));
        }
        return [...prev, updatedRow];
      });

      toast.success(
        nextUnlocked
          ? `Akses "${pkg.title}" dibuka untuk ${selectedUser.full_name}.`
          : `Akses "${pkg.title}" dikunci untuk ${selectedUser.full_name}.`
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengubah hak akses paket."
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUpdateExpiry(pkg: Package, dateValue: string) {
    if (!selectedUser) return;
    const key = `exp:${selectedUser.id}:${pkg.id}`;
    setBusyKey(key);

    try {
      const supabase = createClient();
      const existing = getAccessRecord(selectedUser.id, pkg.id);
      const nextExpiresAt = dateValue
        ? new Date(`${dateValue}T23:59:59`).toISOString()
        : null;

      const { data, error } = await supabase
        .from("user_package_access")
        .upsert(
          {
            user_id: selectedUser.id,
            package_id: pkg.id,
            is_unlocked: existing?.is_unlocked ?? true,
            expires_at: nextExpiresAt,
            updated_by: currentAdminId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,package_id" }
        )
        .select("*")
        .single();

      if (error) throw error;

      const updatedRow = data as UserPackageAccess;
      setAccessList((prev) => {
        const exists = prev.some((r) => r.id === updatedRow.id);
        if (exists) {
          return prev.map((r) => (r.id === updatedRow.id ? updatedRow : r));
        }
        return [...prev, updatedRow];
      });

      toast.success(
        nextExpiresAt
          ? `Masa aktif paket "${pkg.title}" diatur hingga ${formatDateID(nextExpiresAt)}.`
          : `Masa aktif paket "${pkg.title}" diatur menjadi Selamanya.`
      );
      router.refresh();
    } catch {
      toast.error("Gagal memperbarui masa aktif.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRoleChange(user: Profile) {
    if (user.id === currentAdminId) {
      toast.error("Anda tidak dapat menurunkan role akun Anda sendiri.");
      return;
    }

    const nextRole = user.role === "admin" ? "user" : "admin";
    const confirmed = window.confirm(
      `Ubah role ${user.full_name} (${user.email}) menjadi ${nextRole.toUpperCase()}?`
    );
    if (!confirmed) return;

    setBusyKey(`role:${user.id}`);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ role: nextRole })
        .eq("id", user.id);

      if (error) throw error;
      setUserList((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, role: nextRole } : u))
      );
      toast.success(`Role ${user.full_name} diubah menjadi ${nextRole}.`);
      router.refresh();
    } catch {
      toast.error("Gagal mengubah role user.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0A2558]">
          Kontrol Akses Soal User
        </h1>
        <p className="text-sm text-slate-600">
          Cari user dan geser toggle switch untuk membuka atau mengunci paket
          soal berbayar secara real-time.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: User Search & Selector */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-base">Pilih User</CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Cari nama atau email user..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto p-0">
            {filteredUsers.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                User tidak ditemukan.
              </div>
            ) : (
              filteredUsers.map((u) => {
                const isSelected = u.id === selectedUserId;
                const unlockedCount = countUnlockedForUser(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedUserId(u.id)}
                    className={`flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-blue-50/90 border-l-4 border-[#1D63EC]"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-[#0A2558]">
                          {u.full_name}
                        </p>
                        {u.role === "admin" && (
                          <Badge variant="navy" className="text-[10px]">
                            Admin
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {u.email}
                      </p>
                    </div>
                    <Badge
                      variant={unlockedCount > 0 ? "success" : "secondary"}
                      className="shrink-0"
                    >
                      {unlockedCount} Terbuka
                    </Badge>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Right: Selected User's Package Access Toggles */}
        <Card className="lg:col-span-7">
          {!selectedUser ? (
            <CardContent className="p-10 text-center text-sm text-slate-500">
              Pilih user di sebelah kiri untuk mengatur akses paket soalnya.
            </CardContent>
          ) : (
            <>
              <CardHeader className="flex flex-col justify-between gap-3 border-b border-slate-100 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-5 w-5 text-[#1D63EC]" />
                    <CardTitle>{selectedUser.full_name}</CardTitle>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {selectedUser.email}
                  </p>
                </div>

                {selectedUser.id !== currentAdminId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyKey === `role:${selectedUser.id}`}
                    onClick={() => handleRoleChange(selectedUser)}
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {selectedUser.role === "admin"
                      ? "Ubah ke User"
                      : "Jadikan Admin"}
                  </Button>
                )}
              </CardHeader>

              <CardContent className="divide-y divide-slate-100 p-0">
                {paidPackages.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Belum ada paket soal berbayar. Paket gratis otomatis terbuka
                    untuk semua user.
                  </div>
                ) : (
                  paidPackages.map((pkg) => {
                    const access = getAccessRecord(selectedUser.id, pkg.id);
                    const isUnlocked = Boolean(access?.is_unlocked);
                    const isExpired = isTimestampExpired(access?.expires_at);
                    const dateInputValue = access?.expires_at
                      ? access.expires_at.slice(0, 10)
                      : "";

                    return (
                      <div
                        key={pkg.id}
                        className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-[#0A2558]">
                              {pkg.title}
                            </p>
                            <Badge variant="secondary">
                              {formatRupiah(pkg.price)}
                            </Badge>
                            {isUnlocked && !isExpired && (
                              <Badge variant="success">
                                <LockOpen className="h-3 w-3" />
                                Terbuka
                              </Badge>
                            )}
                            {isUnlocked && isExpired && (
                              <Badge variant="destructive">Kedaluwarsa</Badge>
                            )}
                            {!isUnlocked && (
                              <Badge variant="secondary">
                                <Lock className="h-3 w-3" />
                                Terkunci
                              </Badge>
                            )}
                          </div>

                          {isUnlocked && (
                            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                Berlaku s.d.:
                              </span>
                              <input
                                type="date"
                                value={dateInputValue}
                                disabled={
                                  busyKey ===
                                  `exp:${selectedUser.id}:${pkg.id}`
                                }
                                onChange={(e) =>
                                  handleUpdateExpiry(pkg, e.target.value)
                                }
                                className="rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-700"
                              />
                              {dateInputValue ? (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateExpiry(pkg, "")}
                                  className="font-semibold text-[#1D63EC] hover:underline cursor-pointer"
                                >
                                  Set Selamanya
                                </button>
                              ) : (
                                <span className="font-medium text-emerald-700">
                                  Selamanya
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-3 self-end sm:self-center">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                            <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                            {isUnlocked ? "Terbuka" : "Terkunci"}
                          </span>
                          <Switch
                            checked={isUnlocked}
                            disabled={
                              busyKey === `${selectedUser.id}:${pkg.id}`
                            }
                            onCheckedChange={(val) =>
                              handleToggleAccess(pkg, val)
                            }
                            aria-label={`Toggle akses ${pkg.title}`}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
