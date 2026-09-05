"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CloseIcon, HeartIcon } from "@/components/Icons";
import { Mascot } from "@/components/Mascot";
import {
  FeedbackFooter,
  type Feedback,
} from "@/components/lesson/FeedbackFooter";
import {
  LessonComplete,
  type CompleteResult,
} from "@/components/lesson/LessonComplete";
import { FillBlank } from "@/components/lesson/exercises/FillBlank";
import { MatchingPairs } from "@/components/lesson/exercises/MatchingPairs";
import { PictureSelection } from "@/components/lesson/exercises/PictureSelection";
import { WordBank } from "@/components/lesson/exercises/WordBank";
import { Button } from "@/components/ui/Button";
import { ApiClientError, api } from "@/lib/client/api";
import { playCorrect, playFinish, playWrong } from "@/lib/client/sound";
import type { ClientAnswer, ClientExercise, HeartsState } from "@/types/api";

interface StartResponse {
  session: { id: number; totalExercises: number; mode: string };
  exercises: ClientExercise[];
  answeredExerciseIds: number[];
  hearts: HeartsState;
}

interface AnswerResponse {
  correct: boolean;
  expected: string | null;
  explanation: string | null;
  progress: { correct: number; total: number };
  hearts: HeartsState;
  sessionState: "active" | "failed" | "completed" | "abandoned";
  finished: boolean;
}

type Phase = "loading" | "playing" | "done" | "outOfHearts" | "error";

/**
 * Bộ điều phối một buổi học.
 *
 * Vòng lặp: hiện câu hỏi -> người dùng chọn -> "Kiểm tra" (server chấm) ->
 * hiện phản hồi -> "Tiếp tục". Câu trả lời SAI được đẩy xuống cuối hàng đợi để
 * làm lại — bài chỉ kết thúc khi mọi câu đều đã đúng ít nhất một lần, đúng như
 * ràng buộc mà API /complete kiểm tra.
 */
export function LessonRunner({
  startPath,
  startBody,
  title,
}: {
  startPath: string;
  startBody: Record<string, unknown>;
  title: string;
}) {
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [hearts, setHearts] = useState<HeartsState | null>(null);

  const [queue, setQueue] = useState<ClientExercise[]>([]);
  const [cursor, setCursor] = useState(0);
  const [solved, setSolved] = useState(0);

  const [answer, setAnswer] = useState<ClientAnswer | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [pending, setPending] = useState(false);
  const [shake, setShake] = useState(false);
  const [result, setResult] = useState<CompleteResult | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);

  // React 18+ ở chế độ dev gọi effect hai lần; cờ này chặn việc mở hai phiên.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    (async () => {
      try {
        const data = await api<StartResponse>(startPath, {
          method: "POST",
          body: { idempotencyKey: crypto.randomUUID(), ...startBody },
        });

        // Khôi phục bài đang dở: bỏ qua những câu đã trả lời đúng
        const answered = new Set(data.answeredExerciseIds);
        const remaining = data.exercises.filter((e) => !answered.has(e.id));

        setSessionId(data.session.id);
        setTotal(data.session.totalExercises);
        setHearts(data.hearts);
        setSolved(data.session.totalExercises - remaining.length);
        setQueue(remaining.length > 0 ? remaining : data.exercises);
        setPhase("playing");
      } catch (error) {
        if (error instanceof ApiClientError && error.code === "NO_HEARTS") {
          setPhase("outOfHearts");
          return;
        }
        setErrorMessage(
          error instanceof ApiClientError ? error.message : "Không kết nối được máy chủ",
        );
        setPhase("error");
      }
    })();
  }, [startPath, startBody]);

  const current = queue[cursor];
  const isLast = solved + 1 >= total;

  const handleAnswerChange = useCallback((value: ClientAnswer | null) => {
    setAnswer(value);
  }, []);

  async function check() {
    if (!sessionId || !current || !answer) return;
    setPending(true);

    try {
      const data = await api<AnswerResponse>(`/api/sessions/${sessionId}/answer`, {
        method: "POST",
        body: { exerciseId: current.id, answer },
      });

      setHearts(data.hearts);
      setSolved(data.progress.correct);
      setFeedback({
        correct: data.correct,
        expected: data.expected,
        explanation: data.explanation,
      });

      if (data.correct) {
        playCorrect();
      } else {
        playWrong();
        setShake(true);
        setTimeout(() => setShake(false), 420);
        // Hết tim giữa chừng: phiên đã bị server đánh dấu failed
        if (data.sessionState === "failed") {
          setTimeout(() => setPhase("outOfHearts"), 900);
        }
      }
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError ? error.message : "Không gửi được câu trả lời",
      );
      setPhase("error");
    } finally {
      setPending(false);
    }
  }

  async function next() {
    if (!feedback || !sessionId) return;

    // Câu sai được đẩy xuống cuối hàng đợi để làm lại
    if (!feedback.correct && current) {
      setQueue((list) => [...list, current]);
    }

    setFeedback(null);
    setAnswer(null);

    if (feedback.correct && solved >= total) {
      setPending(true);
      try {
        const data = await api<CompleteResult>(`/api/sessions/${sessionId}/complete`, {
          method: "POST",
        });
        playFinish();
        setResult(data);
        setPhase("done");
        router.refresh(); // làm mới chỉ số ở header khi quay lại /learn
      } catch (error) {
        setErrorMessage(
          error instanceof ApiClientError ? error.message : "Không chốt được bài học",
        );
        setPhase("error");
      } finally {
        setPending(false);
      }
      return;
    }

    setCursor((value) => value + 1);
  }

  async function exit() {
    if (sessionId) {
      await api(`/api/sessions/${sessionId}/abandon`, { method: "POST" }).catch(() => {});
    }
    router.push("/learn");
    router.refresh();
  }

  /* ---------------------------------------------------------------------- */

  if (phase === "loading") {
    return (
      <div className="grid min-h-dvh place-items-center">
        <div className="flex flex-col items-center gap-3">
          <Mascot mood="think" size={96} className="ht-bounce" />
          <p className="text-sm font-extrabold uppercase tracking-widest text-ink-faint">
            Đang mở bài học…
          </p>
        </div>
      </div>
    );
  }

  if (phase === "outOfHearts") {
    return (
      <div className="grid min-h-dvh place-items-center px-5">
        <div className="ht-pop w-full max-w-sm rounded-3xl border-2 border-danger bg-surface p-7 text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-danger-soft text-danger">
            <HeartIcon width={36} height={36} />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-ink">Bạn đã hết tim</h1>
          <p className="mt-2 text-sm font-bold text-ink-muted">
            Chờ tim hồi lại, hoặc làm một bài luyện tập để được thêm 1 tim ngay. Bài
            luyện tập không trừ tim khi trả lời sai.
          </p>

          <div className="mt-6 flex flex-col gap-2">
            <Link href="/practice" className="block">
              <Button size="lg" variant="info" fullWidth>
                Luyện tập để hồi tim
              </Button>
            </Link>
            <Link href="/learn" className="block">
              <Button size="md" variant="ghost" fullWidth>
                Về trang học
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="grid min-h-dvh place-items-center px-5">
        <div className="w-full max-w-sm rounded-3xl border-2 border-line bg-surface p-7 text-center">
          <Mascot mood="sad" size={104} />
          <h1 className="mt-3 text-xl font-extrabold text-ink">Có lỗi xảy ra</h1>
          <p className="mt-2 text-sm font-bold text-ink-muted">{errorMessage}</p>
          <Link href="/learn" className="mt-6 block">
            <Button size="lg" fullWidth>
              Về trang học
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (phase === "done" && result) {
    return <LessonComplete result={result} />;
  }

  if (!current) {
    return (
      <div className="grid min-h-dvh place-items-center px-5 text-center">
        <p className="font-extrabold text-ink-muted">Bài học này chưa có câu hỏi nào.</p>
      </div>
    );
  }

  const progress = total === 0 ? 0 : Math.round((solved / total) * 100);

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Thanh đầu: thoát + tiến độ + tim */}
      <div className="sticky top-0 z-20 bg-canvas px-4 pt-4 pb-3">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button
            type="button"
            onClick={() => setConfirmExit(true)}
            aria-label="Thoát bài học"
            className="grid size-9 shrink-0 place-items-center rounded-xl text-ink-faint transition-colors hover:bg-surface-alt hover:text-ink"
          >
            <CloseIcon width={22} height={22} />
          </button>

          <div
            className="h-4 flex-1 overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Tiến độ bài học: ${solved} trên ${total} câu`}
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div
            className={`flex shrink-0 items-center gap-1 font-extrabold ${
              hearts && hearts.hearts === 0 ? "text-ink-faint" : "text-danger"
            }`}
          >
            <HeartIcon width={22} height={22} />
            <span className="tabular-nums">{hearts?.hearts ?? "–"}</span>
          </div>
        </div>
      </div>

      {/* Khu vực câu hỏi */}
      <main className="flex-1 px-4 py-4">
        {/* `key` trên mỗi component bài tập khiến React dựng lại nó khi sang câu
            mới — trạng thái chọn/xếp tự sạch, không cần effect dọn dẹp. */}
        <div className={`mx-auto max-w-2xl ${shake ? "ht-shake" : ""}`}>
          <p className="mb-4 text-xs font-extrabold uppercase tracking-widest text-ink-faint">
            {title}
          </p>

          {current.type === "word_bank" && (
            <WordBank
              key={current.id}
              exercise={current}
              disabled={feedback !== null}
              onChange={handleAnswerChange}
            />
          )}
          {current.type === "matching_pairs" && (
            <MatchingPairs
              key={current.id}
              exercise={current}
              disabled={feedback !== null}
              onChange={handleAnswerChange}
            />
          )}
          {current.type === "picture_selection" && (
            <PictureSelection
              key={current.id}
              exercise={current}
              disabled={feedback !== null}
              onChange={handleAnswerChange}
            />
          )}
          {current.type === "fill_blank" && (
            <FillBlank
              key={current.id}
              exercise={current}
              disabled={feedback !== null}
              onChange={handleAnswerChange}
            />
          )}
        </div>
      </main>

      <FeedbackFooter
        feedback={feedback}
        canCheck={answer !== null}
        pending={pending}
        isLast={isLast}
        onCheck={check}
        onContinue={next}
      />

      {confirmExit && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div className="ht-pop w-full max-w-sm rounded-3xl border-2 border-line bg-surface p-6 text-center">
            <Mascot mood="sad" size={88} />
            <h2 className="mt-2 text-xl font-extrabold text-ink">Thoát bài học?</h2>
            <p className="mt-1 text-sm font-bold text-ink-muted">
              Tiến độ của bài này sẽ không được lưu.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Button size="lg" variant="danger" fullWidth onClick={exit}>
                Thoát
              </Button>
              <Button
                size="md"
                variant="ghost"
                fullWidth
                onClick={() => setConfirmExit(false)}
              >
                Học tiếp
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
