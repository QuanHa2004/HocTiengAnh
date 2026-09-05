"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import {
  Card,
  ErrorBox,
  Field,
  Select,
  TextArea,
  TextInput,
  TYPE_LABELS,
} from "@/components/admin/ui";
import { api, ApiClientError } from "@/lib/client/api";

export interface MediaOption {
  id: number;
  url: string;
  altText: string | null;
}

export type ExerciseType = "word_bank" | "matching_pairs" | "picture_selection" | "fill_blank";

/** Hình dạng dữ liệu khi mở một câu hỏi cũ ra sửa (khớp GET /api/admin/exercises/:id). */
export interface ExerciseDraft {
  id?: number;
  type: ExerciseType;
  promptText?: string;
  promptTranslation?: string | null;
  instruction?: string | null;
  explanation?: string | null;
  difficulty?: number;
  tokens?: string[];
  distractors?: string[];
  pairs?: Array<{ left: string; right: string }>;
  choices?: Array<{ label: string; imageAssetId?: number; isCorrect: boolean }>;
}

const TYPE_HELP: Record<ExerciseType, string> = {
  word_bank: "Người học kéo các thẻ từ để ghép thành câu tiếng Anh đúng.",
  matching_pairs: "Người học nối từ tiếng Anh với nghĩa tiếng Việt.",
  picture_selection: "Người học chọn hình đúng trong 4 hình.",
  fill_blank: "Người học chọn từ điền vào chỗ trống.",
};

/**
 * Form soạn câu hỏi cho cả 4 dạng bài.
 *
 * Nguyên tắc: form hỏi theo cách người soạn NGHĨ, không theo cách database lưu.
 * Người soạn gõ nguyên câu tiếng Anh "I am a student"; server mới tách thành 4
 * hàng exercise_options role='token' đúng thứ tự. Nếu bắt họ tự nhập từng thẻ
 * kèm role và position thì chỉ cần một ô sai là câu hỏi không thể trả lời đúng.
 *
 * Xem src/lib/adminContent.ts để biết chiều khai triển ngược lại.
 */
export function ExerciseEditor({
  courseId,
  media,
  initial,
  backHref,
}: {
  courseId: number;
  media: MediaOption[];
  initial?: ExerciseDraft;
  backHref: string;
}) {
  const router = useRouter();
  const editing = initial?.id != null;

  const [type, setType] = useState<ExerciseType>(initial?.type ?? "word_bank");
  const [promptText, setPromptText] = useState(initial?.promptText ?? "");
  const [promptTranslation, setPromptTranslation] = useState(initial?.promptTranslation ?? "");
  const [instruction, setInstruction] = useState(initial?.instruction ?? "");
  const [explanation, setExplanation] = useState(initial?.explanation ?? "");
  const [difficulty, setDifficulty] = useState(initial?.difficulty ?? 2);

  // word_bank: nhập nguyên câu tiếng Anh, tách theo khoảng trắng khi gửi đi.
  const [sentence, setSentence] = useState(initial?.tokens?.join(" ") ?? "");
  const [distractors, setDistractors] = useState(initial?.distractors?.join(" ") ?? "");

  const [pairs, setPairs] = useState<Array<{ left: string; right: string }>>(
    initial?.pairs ?? [
      { left: "", right: "" },
      { left: "", right: "" },
      { left: "", right: "" },
    ],
  );

  const [choices, setChoices] = useState<Array<{ label: string; imageAssetId: number; isCorrect: boolean }>>(
    initial?.choices?.map((c) => ({
      label: c.label,
      imageAssetId: c.imageAssetId ?? media[0]?.id ?? 0,
      isCorrect: c.isCorrect,
    })) ?? [
      { label: "", imageAssetId: media[0]?.id ?? 0, isCorrect: true },
      { label: "", imageAssetId: media[0]?.id ?? 0, isCorrect: false },
      { label: "", imageAssetId: media[0]?.id ?? 0, isCorrect: false },
    ],
  );

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const tokens = sentence.trim().split(/\s+/).filter(Boolean);

  function buildBody() {
    const base = {
      courseId,
      promptTranslation: promptTranslation.trim() || undefined,
      instruction: instruction.trim() || undefined,
      explanation: explanation.trim() || undefined,
      difficulty,
    };

    switch (type) {
      case "word_bank":
        return {
          ...base,
          type,
          promptText: promptText.trim(),
          tokens,
          distractors: distractors.trim().split(/\s+/).filter(Boolean),
        };
      case "matching_pairs":
        return {
          ...base,
          type,
          pairs: pairs
            .map((p) => ({ left: p.left.trim(), right: p.right.trim() }))
            .filter((p) => p.left && p.right),
        };
      case "picture_selection":
        return {
          ...base,
          type,
          promptText: promptText.trim(),
          choices: choices.map((c) => ({
            label: c.label.trim(),
            imageAssetId: c.imageAssetId,
            isCorrect: c.isCorrect,
          })),
        };
      case "fill_blank":
        return {
          ...base,
          type,
          promptText: promptText.trim(),
          choices: choices.map((c) => ({ label: c.label.trim(), isCorrect: c.isCorrect })),
        };
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    try {
      if (editing) {
        await api(`/api/admin/exercises/${initial?.id}`, { method: "PUT", body: buildBody() });
      } else {
        await api("/api/admin/exercises", { method: "POST", body: buildBody() });
      }
      router.push(backHref);
      router.refresh();
    } catch (e) {
      // Lỗi 422 mang theo danh sách issue của zod — hiện luôn để người soạn biết
      // ô nào sai, thay vì chỉ nói chung chung "dữ liệu không hợp lệ".
      if (e instanceof ApiClientError) {
        const issues = (e.details as { issues?: Array<{ message: string }> } | undefined)?.issues;
        setError(issues?.length ? issues.map((i) => i.message).join(" · ") : e.message);
      } else {
        setError("Không lưu được, thử lại.");
      }
      setSaving(false);
    }
  }

  const setChoice = (index: number, patch: Partial<(typeof choices)[number]>) =>
    setChoices((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));

  /** Chỉ một đáp án đúng: chọn ô này thì bỏ chọn mọi ô khác. */
  const markCorrect = (index: number) =>
    setChoices((prev) => prev.map((c, i) => ({ ...c, isCorrect: i === index })));

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card className="space-y-4">
        <Field label="Dạng bài" hint={TYPE_HELP[type]}>
          <Select
            value={type}
            disabled={editing}
            onChange={(e) => setType(e.target.value as ExerciseType)}
          >
            {(Object.keys(TYPE_LABELS) as ExerciseType[]).map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </Field>

        {editing && (
          <p className="text-xs font-medium text-ink-faint">
            Không đổi được dạng bài của câu đã tạo. Hãy tạo câu mới và gỡ câu cũ khỏi bài học.
          </p>
        )}

        {/* ---------------- Xếp câu ---------------- */}
        {type === "word_bank" && (
          <>
            <Field label="Câu tiếng Việt" hint="Đề bài hiện phía trên các thẻ từ">
              <TextInput
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="Tôi là học sinh"
                maxLength={500}
                required
              />
            </Field>

            <Field
              label="Câu tiếng Anh đúng"
              hint={
                tokens.length
                  ? `${tokens.length} thẻ: ${tokens.join(" · ")}`
                  : "Mỗi từ cách nhau một khoảng trắng sẽ thành một thẻ"
              }
            >
              <TextInput
                value={sentence}
                onChange={(e) => setSentence(e.target.value)}
                placeholder="I am a student"
                maxLength={500}
                required
              />
            </Field>

            <Field
              label="Thẻ nhiễu"
              hint="Các từ sai trộn lẫn vào, cách nhau bằng khoảng trắng. Có thể bỏ trống."
            >
              <TextInput
                value={distractors}
                onChange={(e) => setDistractors(e.target.value)}
                placeholder="is are teacher"
                maxLength={500}
              />
            </Field>
          </>
        )}

        {/* ---------------- Nối cặp ---------------- */}
        {type === "matching_pairs" && (
          <Field label="Các cặp từ" hint="Từ 3 đến 6 cặp. Cột trái tiếng Anh, cột phải tiếng Việt.">
            <div className="space-y-2">
              {pairs.map((pair, i) => (
                <div key={i} className="flex items-center gap-2">
                  <TextInput
                    value={pair.left}
                    placeholder="apple"
                    maxLength={255}
                    onChange={(e) =>
                      setPairs((prev) =>
                        prev.map((p, j) => (j === i ? { ...p, left: e.target.value } : p)),
                      )
                    }
                  />
                  <span className="text-ink-faint" aria-hidden>
                    =
                  </span>
                  <TextInput
                    value={pair.right}
                    placeholder="quả táo"
                    maxLength={255}
                    onChange={(e) =>
                      setPairs((prev) =>
                        prev.map((p, j) => (j === i ? { ...p, right: e.target.value } : p)),
                      )
                    }
                  />
                  <button
                    type="button"
                    disabled={pairs.length <= 3}
                    onClick={() => setPairs((prev) => prev.filter((_, j) => j !== i))}
                    className="rounded-lg px-2 py-1 text-xs font-extrabold text-ink-faint transition-colors hover:bg-danger-soft hover:text-danger-ink disabled:opacity-30"
                    aria-label={`Xoá cặp ${i + 1}`}
                  >
                    ✕
                  </button>
                </div>
              ))}

              {pairs.length < 6 && (
                <button
                  type="button"
                  onClick={() => setPairs((prev) => [...prev, { left: "", right: "" }])}
                  className="rounded-xl px-2 py-1 text-sm font-extrabold text-ink-faint hover:text-info"
                >
                  + Thêm cặp
                </button>
              )}
            </div>
          </Field>
        )}

        {/* ---------------- Chọn hình / Điền từ ---------------- */}
        {(type === "picture_selection" || type === "fill_blank") && (
          <>
            <Field
              label={type === "fill_blank" ? "Câu có chỗ trống" : "Từ tiếng Việt cần hỏi"}
              hint={
                type === "fill_blank"
                  ? 'Dùng ba dấu gạch dưới "___" đánh dấu chỗ trống'
                  : 'Đề bài sẽ là: Đâu là "…"?'
              }
            >
              <TextInput
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder={type === "fill_blank" ? "She ___ my sister." : "quả táo"}
                maxLength={500}
                required
              />
            </Field>

            <Field label="Các lựa chọn" hint="Chấm tròn đánh dấu đáp án đúng (chỉ một)">
              <div className="space-y-2">
                {choices.map((choice, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correct-choice"
                      checked={choice.isCorrect}
                      onChange={() => markCorrect(i)}
                      className="h-5 w-5 shrink-0 accent-[var(--primary)]"
                      aria-label={`Lựa chọn ${i + 1} là đáp án đúng`}
                    />

                    <TextInput
                      value={choice.label}
                      placeholder={type === "fill_blank" ? "is" : "apple"}
                      maxLength={255}
                      onChange={(e) => setChoice(i, { label: e.target.value })}
                    />

                    {type === "picture_selection" && (
                      <>
                        <Select
                          value={choice.imageAssetId}
                          onChange={(e) => setChoice(i, { imageAssetId: Number(e.target.value) })}
                          className="max-w-[14rem]"
                        >
                          {media.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.altText ?? m.url}
                            </option>
                          ))}
                        </Select>
                        {/* eslint-disable-next-line @next/next/no-img-element -- ảnh SVG tĩnh trong public/, không cần tối ưu */}
                        <img
                          src={media.find((m) => m.id === choice.imageAssetId)?.url ?? ""}
                          alt=""
                          className="h-10 w-10 shrink-0 rounded-lg border-2 border-line object-contain"
                        />
                      </>
                    )}

                    <button
                      type="button"
                      disabled={choices.length <= 2}
                      onClick={() => setChoices((prev) => prev.filter((_, j) => j !== i))}
                      className="rounded-lg px-2 py-1 text-xs font-extrabold text-ink-faint transition-colors hover:bg-danger-soft hover:text-danger-ink disabled:opacity-30"
                      aria-label={`Xoá lựa chọn ${i + 1}`}
                    >
                      ✕
                    </button>
                  </div>
                ))}

                {choices.length < 4 && (
                  <button
                    type="button"
                    onClick={() =>
                      setChoices((prev) => [
                        ...prev,
                        { label: "", imageAssetId: media[0]?.id ?? 0, isCorrect: false },
                      ])
                    }
                    className="rounded-xl px-2 py-1 text-sm font-extrabold text-ink-faint hover:text-info"
                  >
                    + Thêm lựa chọn
                  </button>
                )}
              </div>
            </Field>
          </>
        )}
      </Card>

      {/* ---------------- Phần chung ---------------- */}
      <Card className="space-y-4">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-ink-muted">
          Tuỳ chọn
        </h2>

        {type !== "matching_pairs" && (
          <Field label="Bản dịch tham chiếu" hint="Hiện ở phần giải thích khi trả lời sai">
            <TextInput
              value={promptTranslation}
              onChange={(e) => setPromptTranslation(e.target.value)}
              maxLength={500}
              placeholder="Cô ấy là chị gái tôi."
            />
          </Field>
        )}

        <Field label="Dòng hướng dẫn" hint="Để trống thì dùng câu mặc định của dạng bài">
          <TextInput
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            maxLength={150}
            placeholder={
              type === "word_bank" ? "Sắp xếp các thẻ thành câu đúng" : "Chọn cặp tương ứng"
            }
          />
        </Field>

        <Field label="Giải thích" hint="Hiện ở thanh đỏ dưới đáy khi trả lời sai">
          <TextArea
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder='"She" là ngôi thứ ba số ít nên dùng "is".'
          />
        </Field>

        <Field label="Độ khó" hint="Dùng để chọn câu cho bài luyện tập">
          <Select value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))}>
            <option value={1}>1 — Rất dễ</option>
            <option value={2}>2 — Dễ</option>
            <option value={3}>3 — Trung bình</option>
            <option value={4}>4 — Khó</option>
            <option value={5}>5 — Rất khó</option>
          </Select>
        </Field>
      </Card>

      <ErrorBox message={error} />

      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Tạo câu hỏi"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.push(backHref)}>
          Huỷ
        </Button>
      </div>
    </form>
  );
}
