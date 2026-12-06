"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  FileCheck2,
  Hourglass,
  Lock,
  LockOpen,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatDateID, formatRupiah } from "@/lib/utils";
import type { Package } from "@/types/database";

export interface CatalogPackageItem extends Package {
  questionCount: number;
  isUnlocked: boolean;
  expiresAt: string | null;
  hasPendingPayment: boolean;
}

type FilterTab = "all" | "free" | "paid" | "mine";

export function PackageCatalog({
  packages,
}: {
  packages: CatalogPackageItem[];
}) {
  const [tab, setTab] = React.useState<FilterTab>("all");
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");

  const categories = Array.from(
    new Set(packages.map((p) => p.category).filter(Boolean))
  );

  const filtered = packages.filter((pkg) => {
    if (tab === "free" && pkg.is_paid) return false;
    if (tab === "paid" && !pkg.is_paid) return false;
    if (tab === "mine" && !pkg.isUnlocked) return false;

    if (categoryFilter !== "all" && pkg.category !== categoryFilter) {
      return false;
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        pkg.title.toLowerCase().includes(q) ||
        pkg.description.toLowerCase().includes(q) ||
        pkg.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const tabs: Array<{ key: FilterTab; label: string; count: number }> = [
    { key: "all", label: "Semua", count: packages.length },
    {
      key: "free",
      label: "Soal Gratis",
      count: packages.filter((p) => !p.is_paid).length,
    },
    {
      key: "paid",
      label: "Soal Berbayar",
      count: packages.filter((p) => p.is_paid).length,
    },
    {
      key: "mine",
      label: "Soal Saya (Terbuka)",
      count: packages.filter((p) => p.isUnlocked).length,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Filter Tabs + Search */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === item.key
                  ? "bg-[#1D63EC] text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Cari paket soal..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-white"
            />
          </div>
          {categories.length > 1 && (
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="sm:w-44"
            >
              <option value="all">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          )}
        </div>
      </div>

      {/* Package Grid */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <p className="font-bold text-[#0A2558]">
              Tidak ada paket soal ditemukan
            </p>
            <p className="text-sm text-slate-600">
              Coba ubah tab filter atau kata kunci pencarian Anda.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((pkg) => (
            <Card
              key={pkg.id}
              className="flex flex-col justify-between transition-colors hover:border-blue-200"
            >
              <CardContent className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={pkg.is_paid ? "default" : "success"}>
                        {pkg.is_paid ? formatRupiah(pkg.price) : "Gratis"}
                      </Badge>
                      <Badge variant="secondary">
                        {pkg.package_type === "latihan"
                          ? "Latihan"
                          : "Simulasi"}
                      </Badge>
                    </div>

                    {pkg.is_paid && pkg.isUnlocked && (
                      <Badge variant="success">
                        <LockOpen className="h-3 w-3" />
                        Terbuka
                      </Badge>
                    )}
                    {pkg.is_paid && !pkg.isUnlocked && pkg.hasPendingPayment && (
                      <Badge variant="warning">
                        <Hourglass className="h-3 w-3" />
                        Dicek Admin
                      </Badge>
                    )}
                    {pkg.is_paid && !pkg.isUnlocked && !pkg.hasPendingPayment && (
                      <Badge variant="secondary">
                        <Lock className="h-3 w-3" />
                        Terkunci
                      </Badge>
                    )}
                  </div>

                  <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {pkg.category}
                  </p>
                  <h3 className="mt-0.5 text-lg font-bold text-[#0A2558]">
                    {pkg.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                    {pkg.description ||
                      "Paket soal pilihan ganda lengkap dengan skor dan pembahasan."}
                  </p>
                </div>

                <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <FileCheck2 className="h-3.5 w-3.5 text-[#1D63EC]" />
                      {pkg.questionCount} Soal
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#1D63EC]" />
                      {pkg.use_timer
                        ? `${pkg.duration_minutes} Menit`
                        : "Tanpa Timer"}
                    </span>
                  </div>

                  {pkg.is_paid && pkg.isUnlocked && pkg.expiresAt && (
                    <p className="text-[11px] font-medium text-emerald-700">
                      Masa aktif hingga {formatDateID(pkg.expiresAt)}
                    </p>
                  )}

                  {pkg.isUnlocked ? (
                    <Link
                      href={`/dashboard/exam/${pkg.id}`}
                      className="block"
                    >
                      <Button
                        className="w-full"
                        disabled={pkg.questionCount === 0}
                      >
                        {pkg.questionCount === 0
                          ? "Soal Belum Tersedia"
                          : "Mulai Kerjakan"}
                        {pkg.questionCount > 0 && (
                          <ArrowRight className="h-4 w-4" />
                        )}
                      </Button>
                    </Link>
                  ) : pkg.hasPendingPayment ? (
                    <Link href="/dashboard/payment" className="block">
                      <Button variant="outline" className="w-full">
                        <Hourglass className="h-4 w-4 text-amber-600" />
                        Menunggu Verifikasi
                      </Button>
                    </Link>
                  ) : (
                    <Link
                      href={`/dashboard/payment?package=${pkg.id}`}
                      className="block"
                    >
                      <Button variant="outline" className="w-full">
                        <Lock className="h-4 w-4" />
                        Buka Akses / Beli
                      </Button>
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
