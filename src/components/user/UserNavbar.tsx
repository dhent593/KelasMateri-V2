"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CreditCard,
  Menu,
  Radio,
  Shield,
  User,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";

export function UserNavbar({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navItems = [
    { href: "/dashboard", label: "Katalog Soal", icon: BookOpen },
    { href: "/dashboard/live", label: "Live Quiz", icon: Radio },
    { href: "/dashboard/payment", label: "Pembayaran", icon: CreditCard },
    { href: "/dashboard/profile", label: "Profil & Nilai", icon: User },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <BrandLogo href="/dashboard" showTagline={false} />

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard" ||
                  pathname.startsWith("/dashboard/exam")
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-blue-50 text-[#1D63EC] font-semibold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-[#0A2558]"
                )}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="hidden md:flex items-center gap-3">
          {profile.role === "admin" && (
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#1D63EC] hover:bg-blue-100"
            >
              <Shield className="h-3.5 w-3.5" />
              Panel Admin
            </Link>
          )}
          <div className="text-right leading-tight">
            <p className="text-xs font-bold text-[#0A2558]">
              {profile.full_name}
            </p>
            <p className="text-[11px] text-slate-500">{profile.email}</p>
          </div>
          <LogoutButton />
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg border border-slate-200 p-2 text-slate-700 md:hidden cursor-pointer"
          aria-label="Toggle menu"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 space-y-2 md:hidden">
          {navItems.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium",
                  isActive
                    ? "bg-blue-50 text-[#1D63EC] font-semibold"
                    : "text-slate-700 hover:bg-slate-50"
                )}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {profile.role === "admin" && (
            <Link
              href="/admin/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2.5 text-sm font-semibold text-[#1D63EC]"
            >
              <Shield className="h-4 w-4" />
              <span>Buka Panel Admin</span>
            </Link>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <div className="min-w-0 pr-3">
              <p className="truncate text-xs font-bold text-[#0A2558]">
                {profile.full_name}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {profile.email}
              </p>
            </div>
            <LogoutButton />
          </div>
        </div>
      )}
    </header>
  );
}
