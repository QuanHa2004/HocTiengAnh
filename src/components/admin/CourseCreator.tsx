"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card, ErrorBox, Field, Select, TextArea, TextInput } from "@/components/admin/ui";
import { api, ApiClientError } from "@/lib/client/api";

interface Language {
  id: number;
  name: string;
  flag: string | null;
}

/** Bỏ dấu tiếng Việt rồi rút gọn thành slug — người soạn không phải tự nghĩ. */
function toSlug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function CourseCreator({ languages }: { languages: Language[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [fromLanguageId, setFromLanguageId] = useState(languages[0]?.id ?? 0);
  const [learningLanguageId, setLearningLanguageId] = useState(
    languages[1]?.id ?? languages[0]?.id ?? 0,
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Slug bám theo tiêu đề cho tới khi người soạn tự sửa nó lần đầu.
  const effectiveSlug = slugTouched ? slug : toSlug(title);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (fromLanguageId === learningLanguageId) {
      setError("Ngôn ngữ mẹ đẻ và ngôn ngữ học phải khác nhau.");
      return;
    }

    setSaving(true);
    try {
      const { id } = await api<{ id: number }>("/api/admin/courses", {
        method: "POST",
        body: {
          title: title.trim(),
          slug: effectiveSlug,
          description: description.trim() || undefined,
          fromLanguageId,
          learningLanguageId,
        },
      });
      router.push(`/admin/courses/${id}`);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Không lưu được, thử lại.");
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        + Tạo khoá học mới
      </Button>
    );
  }

  return (
    <Card>
      <form onSubmit={submit} className="space-y-4">
        <h2 className="text-lg font-extrabold text-ink">Khoá học mới</h2>

        <Field label="Tên khoá học">
          <TextInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tiếng Anh giao tiếp A2"
            maxLength={120}
            required
            autoFocus
          />
        </Field>

        <Field label="Slug" hint="Dùng trên đường dẫn. Chỉ chữ thường, số và gạch ngang.">
          <TextInput
            value={effectiveSlug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder="tieng-anh-giao-tiep-a2"
            pattern="[a-z0-9\-]+"
            maxLength={64}
            required
          />
        </Field>

        <Field label="Mô tả">
          <TextArea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Dành cho người đã học xong A1."
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ngôn ngữ mẹ đẻ" hint="Ngôn ngữ dùng để giải thích">
            <Select
              value={fromLanguageId}
              onChange={(e) => setFromLanguageId(Number(e.target.value))}
            >
              {languages.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.flag} {l.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Ngôn ngữ học">
            <Select
              value={learningLanguageId}
              onChange={(e) => setLearningLanguageId(Number(e.target.value))}
            >
              {languages.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.flag} {l.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <ErrorBox message={error} />

        <p className="text-xs font-medium text-ink-faint">
          Khoá mới được tạo ở trạng thái <b>nháp</b>. Học viên chỉ thấy nó sau khi bạn xuất bản.
        </p>

        <div className="flex gap-2">
          <Button type="submit" disabled={saving || !title.trim()}>
            {saving ? "Đang tạo…" : "Tạo khoá học"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Huỷ
          </Button>
        </div>
      </form>
    </Card>
  );
}
