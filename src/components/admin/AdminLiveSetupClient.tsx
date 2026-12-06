"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckSquare,
  Clock,
  Loader2,
  Plus,
  Radio,
  Shuffle,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  createLiveSessionAction,
  deleteLiveSessionAction,
} from "@/app/live/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { formatDateTimeID } from "@/lib/utils";
import type {
  LiveMode,
  LiveScoringMode,
  LiveSession,
  Package,
} from "@/types/database";

export interface SimpleQuestionItem {
  id: string;
  package_id: string;
  order_num: number;
  question_text: string;
}

export interface AdminLiveSessionRow extends LiveSession {
  packageTitle: string;
  participantCount: number;
}

interface AdminLiveSetupClientProps {
  packages: Package[];
  questionsByPackage: Record<string, SimpleQuestionItem[]>;
  initialSessions: AdminLiveSessionRow[];
}

type QuestionPickMode = "all" | "count" | "manual";

export function AdminLiveSetupClient({
  packages,
  questionsByPackage,
  initialSessions,
}: AdminLiveSetupClientProps) {
  const router = useRouter();
  const [sessions, setSessions] =
    React.useState<AdminLiveSessionRow[]>(initialSessions);
  const [modalOpen, setModalOpen] = React.useState(false);

  const packagesWithQuestions = packages.filter(
    (p) => (questionsByPackage[p.id]?.length ?? 0) > 0
  );

  const [title, setTitle] = React.useState("");
  const [packageId, setPackageId] = React.useState(
    packagesWithQuestions[0]?.id || packages[0]?.id || ""
  );
  const [pickMode, setPickMode] = React.useState<QuestionPickMode>("all");
  const [pickCount, setPickCount] = React.useState(10);
  const [shuffleQuestions, setShuffleQuestions] = React.useState(true);
  const [manualIds, setManualIds] = React.useState<string[]>([]);
  const [mode, setMode] = React.useState<LiveMode>("host_paced");
  const [scoringMode, setScoringMode] =
    React.useState<LiveScoringMode>("speed_bonus");
  const [secondsPerQuestion, setSecondsPerQuestion] = React.useState(30);
  const [totalDurationMinutes, setTotalDurationMinutes] = React.useState(15);
  const [creating, setCreating] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const availableQuestions = questionsByPackage[packageId] ?? [];

  function handlePackageChange(nextPkgId: string) {
    setPackageId(nextPkgId);
    const list = questionsByPackage[nextPkgId] ?? [];
    setManualIds(list.map((q) => q.id));
    setPickCount(Math.min(10, list.length || 1));
  }

  function openCreateModal() {
    const defaultPkg = packagesWithQuestions[0]?.id || packages[0]?.id || "";
    setPackageId(defaultPkg);
    const list = questionsByPackage[defaultPkg] ?? [];
    setManualIds(list.map((q) => q.id));
    setPickCount(Math.min(10, list.length || 1));
    setTitle("");
    setPickMode("all");
    setModalOpen(true);
  }

  function toggleManualQuestion(id: string) {
    setManualIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function resolveSelectedQuestionIds(): string[] {
    if (pickMode === "all") {
      const ids = availableQuestions.map((q) => q.id);
      return shuffleQuestions ? [...ids].sort(() => Math.random() - 0.5) : ids;
    }
    if (pickMode === "count") {
      const safeCount = Math.min(
        availableQuestions.length,
        Math.max(1, Number(pickCount) || 1)
      );
      const pool = shuffleQuestions
        ? [...availableQuestions].sort(() => Math.random() - 0.5)
        : availableQuestions;
      return pool.slice(0, safeCount).map((q) => q.id);
    }
    // manual
    return availableQuestions
      .filter((q) => manualIds.includes(q.id))
      .map((q) => q.id);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const selectedIds = resolveSelectedQuestionIds();
    if (selectedIds.length === 0) {
      toast.error("Pilih minimal 1 soal untuk sesi Live Quiz.");
      return;
    }

    setCreating(true);
    try {
      const res = await createLiveSessionAction({
        title:
          title.trim() ||
          `Live Quiz ${
            packages.find((p) => p.id === packageId)?.title || ""
          }`.trim(),
        packageId,
        questionIds: selectedIds,
        mode,
        scoringMode,
        secondsPerQuestion,
        totalDurationMinutes,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(`Room Live Quiz ${res.session.room_code} berhasil dibuat!`);
      setModalOpen(false);
      router.push(`/admin/live/${res.session.id}`);
    } catch {
      toast.error("Gagal membuat room Live Quiz.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(row: AdminLiveSessionRow) {
    const ok = window.confirm(
      `Hapus sesi Live Quiz "${row.title}" (${row.room_code})?`
    );
    if (!ok) return;

    setDeletingId(row.id);
    try {
      const res = await deleteLiveSessionAction(row.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== row.id));
      toast.success("Sesi Live Quiz dihapus.");
      router.refresh();
    } catch {
      toast.error("Gagal menghapus sesi.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A2558]">
            Live Quiz (Real-Time)
          </h1>
          <p className="text-sm text-slate-600">
            Buat room kuis dengan kode unik, mulai serentak untuk semua peserta,
            dan pantau peringkat skor secara langsung.
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          disabled={packagesWithQuestions.length === 0}
        >
          <Plus className="h-4 w-4" />
          Buat Room Live Quiz
        </Button>
      </div>

      {packagesWithQuestions.length === 0 && (
        <Card className="border-amber-200 bg-amber-50/70">
          <CardContent className="p-5 text-sm text-amber-900">
            Belum ada paket yang memiliki butir soal. Tambahkan atau import soal
            di menu{" "}
            <Link href="/admin/packages" className="font-bold underline">
              Paket &amp; Soal
            </Link>{" "}
            terlebih dahulu sebelum membuat Live Quiz.
          </CardContent>
        </Card>
      )}

      {/* Sessions List */}
      <Card>
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2">
            <Radio className="h-5 w-5 text-[#1D63EC]" />
            Daftar Room Live Quiz
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {sessions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada room Live Quiz. Klik{" "}
              <strong>Buat Room Live Quiz</strong> untuk memulai sesi baru.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Kode &amp; Judul</th>
                    <th className="px-4 py-3.5">Mode &amp; Poin</th>
                    <th className="px-4 py-3.5">Soal &amp; Peserta</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessions.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-[#0A2558] px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider text-white">
                            {row.room_code}
                          </span>
                          <span className="font-bold text-[#0A2558]">
                            {row.title}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Paket: {row.packageTitle} &bull;{" "}
                          {formatDateTimeID(row.created_at)}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs">
                        <div className="font-semibold text-slate-800">
                          {row.mode === "host_paced"
                            ? `Per Soal (${row.seconds_per_question} dtk)`
                            : `Serentak (${row.total_duration_minutes} mnt)`}
                        </div>
                        <div className="text-slate-500">
                          {row.scoring_mode === "speed_bonus"
                            ? "Speed Bonus (Maks 1000)"
                            : "Skor Standar (100/benar)"}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        <div className="font-semibold text-slate-800">
                          {Array.isArray(row.question_ids)
                            ? row.question_ids.length
                            : 0}{" "}
                          Soal
                        </div>
                        <div className="inline-flex items-center gap-1 text-slate-500">
                          <Users className="h-3.5 w-3.5" />
                          {row.participantCount} Peserta
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        {row.status === "lobby" && (
                          <Badge variant="default">Lobby</Badge>
                        )}
                        {(row.status === "in_progress" ||
                          row.status === "question_review") && (
                          <Badge variant="warning">Sedang Berlangsung</Badge>
                        )}
                        {row.status === "finished" && (
                          <Badge variant="success">Selesai</Badge>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Link href={`/admin/live/${row.id}`}>
                            <Button size="sm" variant="outline">
                              {row.status === "finished" ? (
                                <>
                                  <Trophy className="h-3.5 w-3.5 text-amber-500" />
                                  Peringkat
                                </>
                              ) : (
                                <>
                                  Buka Ruang Host
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </>
                              )}
                            </Button>
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={deletingId === row.id}
                            onClick={() => handleDelete(row)}
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                            title="Hapus room"
                          >
                            {deletingId === row.id ? (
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

      {/* Modal Create Live Room */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          onClose={() => setModalOpen(false)}
          className="max-w-2xl"
        >
          <DialogHeader>
            <DialogTitle>Buat Room Live Quiz</DialogTitle>
            <DialogDescription>
              Pilih paket, tentukan butir soal yang dipakai, gaya live, dan
              aturan waktu &amp; poin.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="liveTitle">Judul Sesi Live</Label>
                <Input
                  id="liveTitle"
                  placeholder="Contoh: Live Quiz SKD Sesi 1"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="livePkg">Sumber Paket Soal</Label>
                <Select
                  id="livePkg"
                  value={packageId}
                  onChange={(e) => handlePackageChange(e.target.value)}
                >
                  {packagesWithQuestions.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.title} ({questionsByPackage[pkg.id]?.length ?? 0}{" "}
                      soal)
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Pilih Soal */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-sm font-bold text-[#0A2558]">
                  Pilih Soal ({availableQuestions.length} tersedia)
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: "all", label: "Semua Soal" },
                      { key: "count", label: "Ambil N Soal" },
                      { key: "manual", label: "Pilih Manual" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setPickMode(opt.key)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        pickMode === opt.key
                          ? "bg-[#1D63EC] text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {pickMode === "count" && (
                <div className="grid gap-3 pt-1 sm:grid-cols-2 sm:items-center">
                  <div className="space-y-1">
                    <Label htmlFor="pickCount" className="text-xs">
                      Jumlah Soal yang Dipakai
                    </Label>
                    <Input
                      id="pickCount"
                      type="number"
                      min={1}
                      max={Math.max(1, availableQuestions.length)}
                      value={pickCount}
                      onChange={(e) => setPickCount(Number(e.target.value))}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Shuffle className="h-3.5 w-3.5 text-[#1D63EC]" />
                      Acak Soal
                    </span>
                    <Switch
                      checked={shuffleQuestions}
                      onCheckedChange={setShuffleQuestions}
                    />
                  </div>
                </div>
              )}

              {pickMode === "all" && (
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Shuffle className="h-3.5 w-3.5 text-[#1D63EC]" />
                    Acak Urutan Soal
                  </span>
                  <Switch
                    checked={shuffleQuestions}
                    onCheckedChange={setShuffleQuestions}
                  />
                </div>
              )}

              {pickMode === "manual" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1D63EC]">
                      Terpilih: {manualIds.length} soal
                    </span>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setManualIds(availableQuestions.map((q) => q.id))
                        }
                        className="font-semibold text-[#1D63EC] hover:underline cursor-pointer"
                      >
                        Pilih Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualIds([])}
                        className="font-semibold text-slate-500 hover:underline cursor-pointer"
                      >
                        Kosongkan
                      </button>
                    </div>
                  </div>

                  <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2">
                    {availableQuestions.map((q) => {
                      const checked = manualIds.includes(q.id);
                      return (
                        <label
                          key={q.id}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-lg p-2 text-xs transition-colors ${
                            checked ? "bg-blue-50/70" : "hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleManualQuestion(q.id)}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1D63EC]"
                          />
                          <div className="min-w-0">
                            <span className="font-bold text-[#0A2558]">
                              No. {q.order_num}:{" "}
                            </span>
                            <span className="line-clamp-1 text-slate-600">
                              {q.question_text}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Gaya Live & Sistem Poin */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="liveMode">Gaya Pengerjaan Live</Label>
                <Select
                  id="liveMode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as LiveMode)}
                >
                  <option value="host_paced">
                    Kahoot Per Soal (Dipandu Admin)
                  </option>
                  <option value="self_paced">
                    Serentak Bebas (Lomba Cepat)
                  </option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="scoringMode">Sistem Poin Skor</Label>
                <Select
                  id="scoringMode"
                  value={scoringMode}
                  onChange={(e) =>
                    setScoringMode(e.target.value as LiveScoringMode)
                  }
                >
                  <option value="speed_bonus">
                    Speed Bonus (Maks 1000 poin/soal)
                  </option>
                  <option value="standard">
                    Skor Standar (100 poin per benar)
                  </option>
                </Select>
              </div>
            </div>

            {/* Durasi */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              {mode === "host_paced" ? (
                <div className="space-y-1.5">
                  <Label
                    htmlFor="secondsPerQ"
                    className="inline-flex items-center gap-1.5"
                  >
                    <Clock className="h-4 w-4 text-[#1D63EC]" />
                    Waktu per Soal (Detik)
                  </Label>
                  <Input
                    id="secondsPerQ"
                    type="number"
                    min={5}
                    max={300}
                    value={secondsPerQuestion}
                    onChange={(e) =>
                      setSecondsPerQuestion(Number(e.target.value))
                    }
                    required
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label
                    htmlFor="totalMinutes"
                    className="inline-flex items-center gap-1.5"
                  >
                    <Clock className="h-4 w-4 text-[#1D63EC]" />
                    Total Durasi Sesi (Menit)
                  </Label>
                  <Input
                    id="totalMinutes"
                    type="number"
                    min={1}
                    max={180}
                    value={totalDurationMinutes}
                    onChange={(e) =>
                      setTotalDurationMinutes(Number(e.target.value))
                    }
                    required
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckSquare className="h-4 w-4" />
                )}
                Buat &amp; Buka Lobby Host
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
