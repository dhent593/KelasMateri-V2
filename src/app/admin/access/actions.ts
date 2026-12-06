"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function verifyAdminCaller(): Promise<
  { ok: true; adminId: string } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Sesi login berakhir. Silakan masuk ulang." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return { ok: false, error: "Akses ditolak. Hanya admin yang diizinkan." };
  }

  return { ok: true, adminId: user.id };
}

export async function adminUpdateUserPasswordAction(input: {
  targetUserId: string;
  newPassword: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const authCheck = await verifyAdminCaller();
  if (!authCheck.ok) {
    return authCheck;
  }

  if (!input.targetUserId) {
    return { ok: false, error: "User tidak valid." };
  }

  if (!input.newPassword || input.newPassword.length < 6) {
    return { ok: false, error: "Password baru minimal 6 karakter." };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(
    input.targetUserId,
    {
      password: input.newPassword,
    }
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function adminDeleteUserAction(input: {
  targetUserId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const authCheck = await verifyAdminCaller();
  if (!authCheck.ok) {
    return authCheck;
  }

  if (!input.targetUserId) {
    return { ok: false, error: "User tidak valid." };
  }

  if (input.targetUserId === authCheck.adminId) {
    return {
      ok: false,
      error: "Anda tidak dapat menghapus akun Anda sendiri.",
    };
  }

  const admin = createAdminClient();

  // Best-effort hapus file bukti bayar user di storage sebelum user dihapus
  try {
    const { data: files } = await admin.storage
      .from("payment-proofs")
      .list(input.targetUserId);
    if (files && files.length > 0) {
      const paths = files.map((f) => `${input.targetUserId}/${f.name}`);
      await admin.storage.from("payment-proofs").remove(paths);
    }
  } catch {
    // Abaikan jika folder kosong atau tidak ada
  }

  const { error } = await admin.auth.admin.deleteUser(input.targetUserId);
  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}
