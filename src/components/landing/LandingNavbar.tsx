"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface LandingNavbarProps {
  isLoggedIn: boolean;
  dashboardHref: string;
}

const NAV_LINKS = [
  { href: "#keunggulan", label: "Keunggulan" },
  { href: "#simulasi", label: "Simulasi CAT" },
  { href: "#ambang-batas", label: "Ambang Batas" },
  { href: "#paket-soal", label: "Paket Soal" },
  { href: "#faq", label: "FAQ" },
];

export function LandingNavbar({
  isLoggedIn,
  dashboardHref,
}: LandingNavbarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [activeId, setActiveId] = React.useState<string>("");
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    let rafId = 0;

    const updateOnScroll = () => {
      rafId = 0;
      setScrolled(window.scrollY > 10);

      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 40;
      if (nearBottom) {
        setActiveId(NAV_LINKS[NAV_LINKS.length - 1].href);
        return;
      }

      let current = "";
      for (const link of NAV_LINKS) {
        const el = document.getElementById(link.href.slice(1));
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 130) {
          current = link.href;
        }
      }
      setActiveId(current);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateOnScroll);
      }
    };

    updateOnScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  function handleAnchorClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) {
    const targetId = href.slice(1);
    const el = document.getElementById(targetId);
    if (el) {
      e.preventDefault();
      setActiveId(href);
      setMobileOpen(false);
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", href);
    }
  }

  return (
    <>
      <header
        className={cn(
          "fixed top-0 inset-x-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md transition-shadow duration-200",
          scrolled && "shadow-[0_4px_20px_rgba(15,23,42,0.06)]"
        )}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo showTagline={false} />

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((item) => {
              const isActive = activeId === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleAnchorClick(e, item.href)}
                  className={cn(
                    "rounded-lg px-3.5 py-2 text-sm font-medium transition-all duration-200",
                    isActive
                      ? "bg-blue-50 text-[#1D63EC] font-semibold"
                      : "text-slate-600 hover:bg-blue-50/70 hover:text-[#1D63EC]"
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-2.5">
            {isLoggedIn ? (
              <Link href={dashboardHref}>
                <Button
                  size="sm"
                  className="h-10 rounded-xl px-5 shadow-[0_8px_20px_rgba(29,99,236,0.26)] hover:shadow-[0_10px_24px_rgba(29,99,236,0.34)]"
                >
                  Buka Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-10 rounded-xl border-slate-200 bg-white px-5 text-[#0F172A] shadow-[0_4px_14px_rgba(15,23,42,0.06)] hover:bg-slate-50"
                  >
                    Masuk
                  </Button>
                </Link>
                <Link href="/register">
                  <Button
                    size="sm"
                    className="h-10 rounded-xl px-5 shadow-[0_8px_20px_rgba(29,99,236,0.26)] hover:shadow-[0_10px_24px_rgba(29,99,236,0.34)]"
                  >
                    Daftar Gratis
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Right Actions + Hamburger */}
          <div className="flex items-center gap-2 md:hidden">
            <Link href={isLoggedIn ? dashboardHref : "/login"}>
              <Button
                size="sm"
                variant={isLoggedIn ? "default" : "outline"}
                className={
                  isLoggedIn
                    ? "rounded-xl shadow-[0_6px_16px_rgba(29,99,236,0.24)]"
                    : "rounded-xl border-slate-200 bg-white text-[#0F172A] shadow-[0_4px_12px_rgba(15,23,42,0.06)]"
                }
              >
                {isLoggedIn ? "Dashboard" : "Masuk"}
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
              aria-label="Buka menu navigasi"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Drawer */}
        {mobileOpen && (
          <div className="animate-menu-down border-t border-slate-200 bg-white px-4 py-4 shadow-lg md:hidden">
            <nav className="space-y-1">
              {NAV_LINKS.map((item) => {
                const isActive = activeId === item.href;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => handleAnchorClick(e, item.href)}
                    className={cn(
                      "block rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-blue-50 text-[#1D63EC] font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4">
              {isLoggedIn ? (
                <Link
                  href={dashboardHref}
                  onClick={() => setMobileOpen(false)}
                  className="col-span-2"
                >
                  <Button className="w-full rounded-xl shadow-[0_8px_20px_rgba(29,99,236,0.26)]">
                    Buka Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    <Button
                      variant="outline"
                      className="w-full rounded-xl border-slate-200 bg-white text-[#0F172A] shadow-[0_4px_14px_rgba(15,23,42,0.06)]"
                    >
                      Masuk
                    </Button>
                  </Link>
                  <Link href="/register" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full rounded-xl shadow-[0_8px_20px_rgba(29,99,236,0.26)]">
                      Daftar Gratis
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>
      <div aria-hidden="true" className="h-16 shrink-0" />
    </>
  );
}
