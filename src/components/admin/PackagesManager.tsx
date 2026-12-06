"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  FileSpreadsheet,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatRupiah } from "@/lib/utils";
import type { Package, PackageType } from "@/types/database";

interface PackagesManagerProps {
  initialPackages: Package[];
  questionCounts: Record<string, number>;
}

interface PackageFormState {
  title: string;
  description: string;
  category: string;
  package_type: PackageType;
  is_paid: boolean;
  price: number;
  use_timer: boolean;
  duration_minutes: number;
  passing_grade: number;
  access_duration_days: string;
  is_published: boolean;
}

const DEFAULT_FORM: PackageFormState = {
  title: "",
  description: "",
  category: "Umum",
  package_type: "simulasi",
  is_paid: false,
  price: 0,
  use_timer: true,
  duration_minutes: 60,
  passing_grade: 70,
  access_duration_days: "",
  is_published: false,
};

export function PackagesManager({
  initialPackages,
  questionCounts,
}: PackagesManagerProps) {
  const router = useRouter();
  const [packages, setPackages] = React.useState<Package[]>(initialPackages);
  const [search, setSearch] = React.useState("");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<PackageFormState>(DEFAULT_FORM);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);

  const filtered = packages.filter((pkg) => {
    const q = search.toLowerCase();
    return (
      pkg.title.toLowerCase().includes(q) ||
      pkg.category.toLowerCase().includes(q)
    );
  });

  function openCreateModal() {
    setEditingId(null);
    setForm(DEFAULT_FORM);
    setModalOpen(true);
  }

  function openEditModal(pkg: Package) {
    setEditingId(pkg.id);
    setForm({
      title: pkg.title,
      description: pkg.description,
      category: pkg.category,
      package_type: pkg.package_type,
      is_paid: pkg.is_paid,
      price: pkg.price,
      use_timer: pkg.use_timer,
      duration_minutes: pkg.duration_minutes,
      passing_grade: pkg.passing_grade,
      access_duration_days: pkg.access_duration_days
        ? String(pkg.access_duration_days)
        : "",
      is_published: pkg.is_published,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error("Judul paket wajib diisi.");
      return;
    }

    const parsedDurationDays = form.access_duration_days.trim()
      ? parseInt(form.access_duration_days.trim(), 10)
      : null;

    if (
      parsedDurationDays !== null &&
      (Number.isNaN(parsedDurationDays) || parsedDurationDays <= 0)
    ) {
      toast.error(
        "Masa aktif harus berupa angka hari lebih dari 0, atau kosongkan untuk selamanya."
      );
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim() || "Umum",
        package_type: form.package_type,
        is_paid: form.is_paid,
        price: form.is_paid ? Math.max(0, Number(form.price) || 0) : 0,
        use_timer: form.use_timer,
        duration_minutes: Math.max(1, Number(form.duration_minutes) || 60),
        passing_grade: Math.min(
          100,
          Math.max(0, Number(form.passing_grade) || 70)
        ),
        access_duration_days: form.is_paid ? parsedDurationDays : null,
        is_published: form.is_published,
      };

      if (editingId) {
        const { data, error } = await supabase
          .from("packages")
          .update(payload)
          .eq("id", editingId)
          .select("*")
          .single();

        if (error) throw error;
        setPackages((prev) =>
          prev.map((p) => (p.id === editingId ? (data as Package) : p))
        );
        toast.success("Paket soal berhasil diperbarui.");
      } else {
        const { data, error } = await supabase
          .from("packages")
          .insert(payload)
          .select("*")
          .single();

        if (error) throw error;
        setPackages((prev) => [data as Package, ...prev]);
        toast.success("Paket soal baru berhasil dibuat.");
      }

      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan paket soal."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish(pkg: Package) {
    setTogglingId(pkg.id);
    try {
      const supabase = createClient();
      const nextVal = !pkg.is_published;
      const { error } = await supabase
        .from("packages")
        .update({ is_published: nextVal })
        .eq("id", pkg.id);

      if (error) throw error;
      setPackages((prev) =>
        prev.map((p) =>
          p.id === pkg.id ? { ...p, is_published: nextVal } : p
        )
      );
      toast.success(
        nextVal ? "Paket dipublikasikan ke user." : "Paket dijadikan draft."
      );
      router.refresh();
    } catch {
      toast.error("Gagal mengubah status publikasi.");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete(pkg: Package) {
    const confirmed = window.confirm(
      `Hapus paket "${pkg.title}" beserta seluruh soal di dalamnya?`
    );
    if (!confirmed) return;

    setDeletingId(pkg.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("packages")
        .delete()
        .eq("id", pkg.id);

      if (error) throw error;
      setPackages((prev) => prev.filter((p) => p.id !== pkg.id));
      toast.success("Paket soal berhasil dihapus.");
      router.refresh();
    } catch {
      toast.error("Gagal menghapus paket soal.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A2558]">
            Manajemen Paket &amp; Soal
          </h1>
          <p className="text-sm text-slate-600">
            Atur paket gratis atau berbayar, mode latihan/simulasi, timer, dan
            import soal Excel/CSV.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Tambah Paket Baru
        </Button>
      </div>

      {/* Search bar */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Cari judul atau kategori paket..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Packages Table */}
      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {packages.length === 0
                ? "Belum ada paket soal. Klik 'Tambah Paket Baru' untuk memulai."
                : "Tidak ada paket soal yang sesuai dengan pencarian."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Paket Soal</th>
                    <th className="px-4 py-3.5">Jenis &amp; Harga</th>
                    <th className="px-4 py-3.5">Timer &amp; Soal</th>
                    <th className="px-4 py-3.5">Publish</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((pkg) => (
                    <tr key={pkg.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <p className="font-bold text-[#0A2558]">{pkg.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Kategori: {pkg.category}
                          {pkg.is_paid && pkg.access_duration_days
                            ? ` • Aktif ${pkg.access_duration_days} hari`
                            : pkg.is_paid
                            ? " • Akses Selamanya"
                            : ""}
                        </p>
                      </td>
                      <td className="px-4 py-4">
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
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        <div className="font-semibold text-slate-800">
                          {questionCounts[pkg.id] ?? 0} Soal
                        </div>
                        <div className="mt-0.5 inline-flex items-center gap-1 text-slate-500">
                          <Clock className="h-3.5 w-3.5" />
                          {pkg.use_timer
                            ? `${pkg.duration_minutes} menit`
                            : "Tanpa Timer"}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={pkg.is_published}
                            disabled={togglingId === pkg.id}
                            onCheckedChange={() => handleTogglePublish(pkg)}
                            aria-label={`Publish ${pkg.title}`}
                          />
                          <span className="text-xs font-medium text-slate-600">
                            {pkg.is_published ? "Publish" : "Draft"}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Link href={`/admin/packages/${pkg.id}/questions`}>
                            <Button variant="outline" size="sm">
                              <FileText className="h-3.5 w-3.5" />
                              Soal
                            </Button>
                          </Link>
                          <Link href={`/admin/packages/${pkg.id}/import`}>
                            <Button variant="outline" size="sm">
                              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                              Import
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditModal(pkg)}
                            title="Edit paket"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={deletingId === pkg.id}
                            onClick={() => handleDelete(pkg)}
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                            title="Hapus paket"
                          >
                            {deletingId === pkg.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Create / Edit Package */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          onClose={() => setModalOpen(false)}
          className="max-w-xl"
        >
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit Paket Soal" : "Buat Paket Soal Baru"}
            </DialogTitle>
            <DialogDescription>
              Konfigurasikan tipe akses, jenis pengerjaan, dan pengaturan timer
              paket.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="title">Judul Paket</Label>
              <Input
                id="title"
                placeholder="Contoh: Tryout SKD CPNS Paket 1"
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, title: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Deskripsi Singkat</Label>
              <Textarea
                id="description"
                placeholder="Materi yang diujikan pada paket ini..."
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="category">Kategori</Label>
                <Input
                  id="category"
                  placeholder="Contoh: SKD, PPPK, Matematika"
                  value={form.category}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, category: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="package_type">Jenis Pengerjaan</Label>
                <Select
                  id="package_type"
                  value={form.package_type}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      package_type: e.target.value as PackageType,
                    }))
                  }
                >
                  <option value="simulasi">
                    Simulasi (Pembahasan di akhir)
                  </option>
                  <option value="latihan">
                    Latihan (Bisa cek pembahasan per soal)
                  </option>
                </Select>
              </div>
            </div>

            {/* Pricing Toggle */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#0A2558]">
                    Paket Berbayar (Premium)
                  </p>
                  <p className="text-xs text-slate-500">
                    Jika aktif, soal terkunci sampai dibayar / dibuka admin.
                  </p>
                </div>
                <Switch
                  checked={form.is_paid}
                  onCheckedChange={(val) =>
                    setForm((prev) => ({ ...prev, is_paid: val }))
                  }
                />
              </div>

              {form.is_paid && (
                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="price">Harga (Rp)</Label>
                    <Input
                      id="price"
                      type="number"
                      min={0}
                      value={form.price}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          price: Number(e.target.value),
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="access_duration_days">
                      Masa Aktif (Hari, opsional)
                    </Label>
                    <Input
                      id="access_duration_days"
                      type="number"
                      min={1}
                      placeholder="Kosong = Selamanya"
                      value={form.access_duration_days}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          access_duration_days: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Timer Toggle */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#0A2558]">
                    Aktifkan Timer Hitung Mundur
                  </p>
                  <p className="text-xs text-slate-500">
                    Nonaktifkan jika paket boleh dikerjakan tanpa batas waktu.
                  </p>
                </div>
                <Switch
                  checked={form.use_timer}
                  onCheckedChange={(val) =>
                    setForm((prev) => ({ ...prev, use_timer: val }))
                  }
                />
              </div>

              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                {form.use_timer && (
                  <div className="space-y-1.5">
                    <Label htmlFor="duration_minutes">Durasi (Menit)</Label>
                    <Input
                      id="duration_minutes"
                      type="number"
                      min={1}
                      value={form.duration_minutes}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          duration_minutes: Number(e.target.value),
                        }))
                      }
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="passing_grade">Passing Grade (%)</Label>
                  <Input
                    id="passing_grade"
                    type="number"
                    min={0}
                    max={100}
                    value={form.passing_grade}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        passing_grade: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5">
              <div>
                <p className="text-sm font-semibold text-[#0A2558]">
                  Langsung Publikasikan
                </p>
                <p className="text-xs text-slate-500">
                  Tampilkan paket ini di katalog user.
                </p>
              </div>
              <Switch
                checked={form.is_published}
                onCheckedChange={(val) =>
                  setForm((prev) => ({ ...prev, is_published: val }))
                }
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingId ? "Simpan Perubahan" : "Buat Paket"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
