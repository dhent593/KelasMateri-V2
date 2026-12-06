import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export const getCurrentSession = cache(
  async (): Promise<{
    userId: string;
    profile: Profile;
  } | null> => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return null;
    }

    const cookieStore = await cookies();
    const hasSupabaseCookie = cookieStore
      .getAll()
      .some((c) => c.name.startsWith("sb-"));
    if (!hasSupabaseCookie) {
      return null;
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (!profile) {
      return {
        userId: user.id,
        profile: {
          id: user.id,
          full_name:
            (user.user_metadata?.full_name as string) ||
            user.email?.split("@")[0] ||
            "Pengguna",
          email: user.email ?? "",
          role: "user",
          created_at: new Date().toISOString(),
        },
      };
    }

    return {
      userId: user.id,
      profile: profile as Profile,
    };
  }
);

export async function requireUser() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireAdmin() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.profile.role !== "admin") {
    redirect("/dashboard");
  }
  return session;
}
