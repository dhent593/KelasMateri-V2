import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isAuthRoute = pathname === "/login" || pathname === "/register";
  const isUserProtected = pathname.startsWith("/dashboard");
  const isAdminProtected = pathname.startsWith("/admin");

  // Halaman publik selain /login & /register tidak perlu pengecekan proxy
  if (!isAuthRoute && !isUserProtected && !isAdminProtected) {
    return NextResponse.next();
  }

  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-"));

  // Fast path: jika tidak ada cookie sesi sama sekali, tidak perlu memanggil Supabase
  if (!hasSupabaseCookie) {
    if (isUserProtected || isAdminProtected) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Baca session dari cookie lokal (~0ms tanpa network round-trip);
  // validasi ketat ke server Supabase dilakukan 1x per request oleh requireUser/requireAdmin (React.cache).
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session && (isUserProtected || isAdminProtected)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (session && isAuthRoute) {
    let role = session.user.app_metadata?.role as string | undefined;
    if (!role) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .single();
      role = profile?.role ?? "user";
    }

    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = role === "admin" ? "/admin/dashboard" : "/dashboard";
    targetUrl.search = "";
    return NextResponse.redirect(targetUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
