"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CreditCard,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  Menu,
  Radio,
  Settings,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";

interface AdminSidebarProps {
  profile: Profile;
  pendingPaymentsCount: number;
}

export function AdminSidebar({
  profile,
  pendingPaymentsCount,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navItems = [
    {
      href: "/admin/dashboard",
      label: "Ringkasan",
      icon: LayoutDashboard,
    },
    {
      href: "/admin/packages",
      label: "Paket & Soal",
      icon: BookOpen,
    },
    {
      href: "/admin/live",
      label: "Live Quiz",
      icon: Radio,
    },
    {
      href: "/admin/payments",
      label: "Verifikasi Bayar",
      icon: CreditCard,
      badge: pendingPaymentsCount > 0 ? pendingPaymentsCount : undefined,
    },
    {
      href: "/admin/access",
      label: "Kontrol Akses",
      icon: KeyRound,
    },
    {
      href: "/admin/settings",
      label: "Pengaturan Bayar",
      icon: Settings,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200 p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <BrandLogo href="/admin/dashboard" showTagline={false} />
          <Badge variant="navy" className="text-[10px] px-2">
            Admin
          </Badge>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/admin/dashboard" &&
                pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-blue-50 text-[#1D63EC] font-semibold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-[#0A2558]"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4">
        <div className="px-2">
          <p className="truncate text-sm font-semibold text-[#0A2558]">
            {profile.full_name}
          </p>
          <p className="truncate text-xs text-slate-500">{profile.email}</p>
        </div>

        <Link
          href="/dashboard"
          className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <span>Tampilan User</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>

        <LogoutButton className="w-full justify-center" />
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <BrandLogo href="/admin/dashboard" showTagline={false} />
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg border border-slate-200 p-2 text-slate-700 cursor-pointer"
          aria-label="Toggle menu admin"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col">
        {sidebarContent}
      </aside>
    </>
  );
}
