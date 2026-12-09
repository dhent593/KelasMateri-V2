"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { buildStorageFileName, getQuestionOptions } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  OptionKey,
  Package,
  QuestionWithAnswer,
} from "@/types/database";

interface QuestionsManagerProps {
  pkg: Package;
  initialQuestions: QuestionWithAnswer[];
}

interface QuestionFormState {
  order_num: number;
  question_text: string;
  image_url: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e: string;
  option_a_image_url: string;
  option_b_image_url: string;
  option_c_image_url: string;
  option_d_image_url: string;
  option_e_image_url: string;
  correct_option: OptionKey;
  explanation: string;
}

const OPTION_FIELDS: Array<{
  key: OptionKey;
  textField: "option_a" | "option_b" | "option_c" | "option_d" | "option_e";
  imageField:
    | "option_a_image_url"
    | "option_b_image_url"
    | "option_c_image_url"
    | "option_d_image_url"
    | "option_e_image_url";
  required: boolean;
}> = [
  { key: "A", textField: "option_a", imageField: "option_a_image_url", required: true },
  { key: "B", textField: "option_b", imageField: "option_b_image_url", required: true },
  { key: "C", textField: "option_c", imageField: "option_c_image_url", required: true },
  { key: "D", textField: "option_d", imageField: "option_d_image_url", required: true },
  { key: "E", textField: "option_e", imageField: "option_e_image_url", required: false },
];

function createEmptyFormState(orderNum: number): QuestionFormState {
  return {
    order_num: orderNum,
    question_text: "",
    image_url: "",
    option_a: "",
    option_b: "",
    option_c: "",
    option_d: "",
    option_e: "",
    option_a_image_url: "",
    option_b_image_url: "",
    option_c_image_url: "",
    option_d_image_url: "",
    option_e_image_url: "",
    correct_option: "A",
    explanation: "",
  };
}

export function QuestionsManager({
  pkg,
  initialQuestions,
}: QuestionsManagerProps) {
  const router = useRouter();
  const [questions, setQuestions] =
    React.useState<QuestionWithAnswer[]>(initialQuestions);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [uploadingOptionKey, setUploadingOptionKey] =
    React.useState<OptionKey | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const nextOrder =
    questions.length > 0
      ? Math.max(...questions.map((q) => q.order_num)) + 1
      : 1;

  const [form, setForm] = React.useState<QuestionFormState>(() =>
    createEmptyFormState(nextOrder)
  );

  function openCreateModal() {
    setEditingId(null);
    setForm(createEmptyFormState(nextOrder));
    setModalOpen(true);
  }

  function openEditModal(q: QuestionWithAnswer) {
    setEditingId(q.id);
    setForm({
      order_num: q.order_num,
      question_text: q.question_text,
      image_url: q.image_url || "",
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      option_e: q.option_e || "",
      option_a_image_url: q.option_a_image_url || "",
      option_b_image_url: q.option_b_image_url || "",
      option_c_image_url: q.option_c_image_url || "",
      option_d_image_url: q.option_d_image_url || "",
      option_e_image_url: q.option_e_image_url || "",
      correct_option: q.question_answers?.correct_option || "A",
      explanation: q.question_answers?.explanation || "",
    });
    setModalOpen(true);
  }

  async function uploadImageToStorage(
    file: File,
    filePrefix: string
  ): Promise<string | null> {
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar (PNG/JPG/WEBP).");
      return null;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Ukuran gambar maksimal 3MB.");
      return null;
    }

    const supabase = createClient();
    const ext = file.name.split(".").pop() || "png";
    const filePath = `${pkg.id}/${filePrefix}-${buildStorageFileName(ext)}`;

    const { error } = await supabase.storage
      .from("question-images")
      .upload(filePath, file, { upsert: true });

    if (error) throw error;

    const { data: pub } = supabase.storage
      .from("question-images")
      .getPublicUrl(filePath);

    return pub.publicUrl;
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingImage(true);
    try {
      const publicUrl = await uploadImageToStorage(file, "q");
      if (publicUrl) {
        setForm((prev) => ({ ...prev, image_url: publicUrl }));
        toast.success("Gambar soal berhasil diunggah.");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengunggah gambar soal."
      );
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleOptionImageUpload(
    optionMeta: (typeof OPTION_FIELDS)[number],
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingOptionKey(optionMeta.key);
    try {
      const publicUrl = await uploadImageToStorage(
        file,
        `opt-${optionMeta.key.toLowerCase()}`
      );
      if (publicUrl) {
        setForm((prev) => ({ ...prev, [optionMeta.imageField]: publicUrl }));
        toast.success(`Gambar Opsi ${optionMeta.key} berhasil diunggah.`);
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : `Gagal mengunggah gambar Opsi ${optionMeta.key}.`
      );
    } finally {
      setUploadingOptionKey(null);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();

    if (!form.question_text.trim()) {
      toast.error("Teks pertanyaan wajib diisi.");
      return;
    }

    for (const opt of OPTION_FIELDS) {
      const hasText = Boolean(form[opt.textField].trim());
      const hasImage = Boolean(form[opt.imageField].trim());
      if (opt.required && !hasText && !hasImage) {
        toast.error(
          `Opsi ${opt.key} wajib diisi (minimal teks atau gambar opsi).`
        );
        return;
      }
    }

    const hasOptionE = Boolean(
      form.option_e.trim() || form.option_e_image_url.trim()
    );
    if (form.correct_option === "E" && !hasOptionE) {
      toast.error("Kunci jawaban E tidak valid jika Opsi E dikosongkan.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const optionEText = form.option_e.trim();
      const optionEImage = form.option_e_image_url.trim();
      const questionPayload = {
        package_id: pkg.id,
        order_num: Math.max(1, Number(form.order_num) || 1),
        question_text: form.question_text.trim(),
        image_url: form.image_url.trim() || null,
        option_a: form.option_a.trim(),
        option_b: form.option_b.trim(),
        option_c: form.option_c.trim(),
        option_d: form.option_d.trim(),
        option_e: optionEText || null,
        option_a_image_url: form.option_a_image_url.trim() || null,
        option_b_image_url: form.option_b_image_url.trim() || null,
        option_c_image_url: form.option_c_image_url.trim() || null,
        option_d_image_url: form.option_d_image_url.trim() || null,
        option_e_image_url: optionEImage || null,
      };

      let savedQuestionId = editingId;

      if (editingId) {
        const { error: qErr } = await supabase
          .from("questions")
          .update(questionPayload)
          .eq("id", editingId);
        if (qErr) throw qErr;
      } else {
        const { data: inserted, error: qErr } = await supabase
          .from("questions")
          .insert(questionPayload)
          .select("id")
          .single();
        if (qErr) throw qErr;
        savedQuestionId = inserted.id;
      }

      if (savedQuestionId) {
        const { error: ansErr } = await supabase
          .from("question_answers")
          .upsert({
            question_id: savedQuestionId,
            correct_option: form.correct_option,
            explanation: form.explanation.trim(),
          });
        if (ansErr) throw ansErr;

        const updatedItem: QuestionWithAnswer = {
          id: savedQuestionId,
          ...questionPayload,
          created_at: new Date().toISOString(),
          question_answers: {
            question_id: savedQuestionId,
            correct_option: form.correct_option,
            explanation: form.explanation.trim(),
          },
        };

        setQuestions((prev) => {
          const exists = prev.some((q) => q.id === savedQuestionId);
          const nextList = exists
            ? prev.map((q) => (q.id === savedQuestionId ? updatedItem : q))
            : [...prev, updatedItem];
          return nextList.sort((a, b) => a.order_num - b.order_num);
        });
      }

      toast.success(
        editingId ? "Soal berhasil diperbarui." : "Soal baru berhasil disimpan."
      );
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan soal."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(q: QuestionWithAnswer) {
    const confirmed = window.confirm(
      `Hapus soal nomor ${q.order_num}? Tindakan ini tidak dapat dibatalkan.`
    );
    if (!confirmed) return;

    setDeletingId(q.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("questions")
        .delete()
        .eq("id", q.id);

      if (error) throw error;
      setQuestions((prev) => prev.filter((item) => item.id !== q.id));
      toast.success("Soal berhasil dihapus.");
      router.refresh();
    } catch {
      toast.error("Gagal menghapus soal.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            href="/admin/packages"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D63EC] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Daftar Paket
          </Link>
          <h1 className="text-2xl font-extrabold text-[#0A2558]">
            Kelola Soal: {pkg.title}
          </h1>
          <p className="text-sm text-slate-600">
            Total {questions.length} butir soal &bull;{" "}
            {pkg.package_type === "latihan" ? "Mode Latihan" : "Mode Simulasi"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/packages/${pkg.id}/import`}>
            <Button variant="outline">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Import Excel / CSV
            </Button>
          </Link>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Tambah Soal
          </Button>
        </div>
      </div>

      {questions.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <p className="font-bold text-[#0A2558]">
              Belum ada soal di paket ini
            </p>
            <p className="text-sm text-slate-600">
              Tambahkan soal satu per satu atau gunakan fitur Import Excel/CSV
              untuk mengunggah banyak soal sekaligus.
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <Link href={`/admin/packages/${pkg.id}/import`}>
                <Button variant="outline">Import Excel / CSV</Button>
              </Link>
              <Button onClick={openCreateModal}>Tambah Soal Pertama</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {questions.map((q) => {
            const answer = q.question_answers;
            const options = getQuestionOptions(q);
            const hasOptionE = options.some((opt) => opt.key === "E");

            return (
              <Card key={q.id}>
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="navy">No. {q.order_num}</Badge>
                      {answer && (
                        <Badge variant="success">
                          Kunci: {answer.correct_option}
                        </Badge>
                      )}
                      {!hasOptionE && (
                        <Badge variant="secondary">4 Opsi (A–D)</Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditModal(q)}
                        title="Edit soal"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={deletingId === q.id}
                        onClick={() => handleDelete(q)}
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        title="Hapus soal"
                      >
                        {deletingId === q.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-slate-900">
                    {q.question_text}
                  </p>

                  {q.image_url && (
                    <div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={q.image_url}
                        alt={`Gambar soal ${q.order_num}`}
                        className="max-h-56 rounded-lg border border-slate-200 object-contain"
                      />
                    </div>
                  )}

                  <div className="grid gap-2 sm:grid-cols-2">
                    {options.map((opt) => {
                      const isCorrect = answer?.correct_option === opt.key;
                      return (
                        <div
                          key={opt.key}
                          className={`space-y-2 rounded-lg border px-3 py-2 text-xs sm:text-sm ${
                            isCorrect
                              ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-950"
                              : "border-slate-200 bg-slate-50/50 text-slate-700"
                          }`}
                        >
                          <div>
                            <span className="mr-1.5 font-bold">{opt.key}.</span>
                            {opt.text?.trim() ? (
                              opt.text
                            ) : (
                              <span className="italic text-slate-400">
                                (Gambar)
                              </span>
                            )}
                          </div>
                          {opt.imageUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={opt.imageUrl}
                              alt={`Gambar opsi ${opt.key}`}
                              className="max-h-28 rounded-md border border-slate-200 bg-white object-contain"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {answer?.explanation && (
                    <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-3 text-xs leading-relaxed text-slate-700">
                      <span className="font-bold text-[#0A2558]">
                        Pembahasan:{" "}
                      </span>
                      <span className="whitespace-pre-line">
                        {answer.explanation}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Add / Edit Question */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          onClose={() => setModalOpen(false)}
          className="max-w-2xl"
        >
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit Butir Soal" : "Tambah Soal Baru"}
            </DialogTitle>
            <DialogDescription>
              Isi opsi A–D (teks atau gambar). Opsi E boleh dikosongkan jika
              soal hanya 4 pilihan.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="order_num">Nomor Urut</Label>
                <Input
                  id="order_num"
                  type="number"
                  min={1}
                  value={form.order_num}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      order_num: Number(e.target.value),
                    }))
                  }
                  required
                />
              </div>

              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="correct_option">Kunci Jawaban</Label>
                <Select
                  id="correct_option"
                  value={form.correct_option}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      correct_option: e.target.value as OptionKey,
                    }))
                  }
                >
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="C">C</option>
                  <option value="D">D</option>
                  <option value="E">E</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="question_text">Pertanyaan</Label>
              <Textarea
                id="question_text"
                rows={4}
                placeholder="Tulis teks pertanyaan di sini..."
                value={form.question_text}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    question_text: e.target.value,
                  }))
                }
                required
              />
            </div>

            {/* Image Upload */}
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <Label>Gambar Pendukung Soal (Opsional)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  {uploadingImage ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImagePlus className="h-4 w-4 text-[#1D63EC]" />
                  )}
                  <span>Upload Gambar</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>

                {form.image_url && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, image_url: "" }))
                    }
                    className="text-red-600"
                  >
                    <X className="h-3.5 w-3.5" />
                    Hapus Gambar
                  </Button>
                )}
              </div>

              {form.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.image_url}
                  alt="Preview soal"
                  className="mt-2 max-h-40 rounded-lg border border-slate-200 bg-white object-contain"
                />
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {OPTION_FIELDS.map((opt) => {
                const imgUrl = form[opt.imageField];
                const isUploading = uploadingOptionKey === opt.key;
                return (
                  <div
                    key={opt.key}
                    className={`space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3 ${
                      !opt.required ? "sm:col-span-2" : ""
                    }`}
                  >
                    <Label htmlFor={opt.textField}>
                      Opsi {opt.key}{" "}
                      {opt.required ? "* (Teks atau Gambar)" : "(Opsional)"}
                    </Label>
                    <Input
                      id={opt.textField}
                      placeholder={
                        opt.required
                          ? `Teks opsi ${opt.key} (kosongkan jika hanya gambar)`
                          : "Kosongkan jika soal hanya A sampai D"
                      }
                      value={form[opt.textField]}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          [opt.textField]: e.target.value,
                        }))
                      }
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        {isUploading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="h-3.5 w-3.5 text-[#1D63EC]" />
                        )}
                        <span>
                          {imgUrl ? "Ganti Gambar" : "Upload Gambar"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isUploading}
                          onChange={(e) => handleOptionImageUpload(opt, e)}
                          className="hidden"
                        />
                      </label>

                      {imgUrl && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              [opt.imageField]: "",
                            }))
                          }
                          className="h-7 px-2 text-xs text-red-600"
                        >
                          <X className="h-3.5 w-3.5" />
                          Hapus
                        </Button>
                      )}
                    </div>

                    {imgUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imgUrl}
                        alt={`Preview opsi ${opt.key}`}
                        className="max-h-24 rounded-md border border-slate-200 bg-white object-contain"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="explanation">Pembahasan</Label>
              <Textarea
                id="explanation"
                rows={3}
                placeholder="Jelaskan mengapa kunci jawaban tersebut benar..."
                value={form.explanation}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, explanation: e.target.value }))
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
                {editingId ? "Simpan Perubahan" : "Simpan Soal"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
