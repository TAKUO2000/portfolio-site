"use client";

import clsx from "clsx";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";

import { COMMENT_MAX_LENGTH, countCharacters } from "@/app/lib/comments";

interface CommentFormProps {
  /** 入力欄の名前。画面には、見出しか、呼び出し側の文で出す */
  label: string;
  submitLabel: string;
  /** 失敗したら Error を投げる。message をそのまま画面に出す */
  onSubmit: (body: string) => Promise<void>;
  /** 渡すと、返信・編集用の小さいフォームになる（キャンセルを出し、開いたときに入力欄へ移る） */
  onCancel?: () => void;
  initialBody?: string;
  rows?: number;
  /** 入力した内容が変わるたびに呼ぶ */
  onDraftChange?: (body: string) => void;
  /** 入力欄の下の注意書き */
  note?: React.ReactNode;
}

const SMALL_BUTTON =
  "pixel-border-2 pixel-press-sm cursor-pointer px-4 py-3 text-sm leading-5 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 md:py-2";

/** コメントの投稿・返信・編集で使う入力欄 */
export default function CommentForm({
  label,
  submitLabel,
  onSubmit,
  onCancel,
  initialBody = "",
  rows = 5,
  onDraftChange,
  note,
}: CommentFormProps) {
  const [body, setBody] = useState(initialBody);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const errorId = useId();
  const isInline = onCancel !== undefined;

  // 返信・編集は、押したらすぐ書けるように入力欄の末尾へ移る
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!isInline || !textarea) return;
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }, [isInline]);

  const length = countCharacters(body.trim());
  const isTooLong = length > COMMENT_MAX_LENGTH;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmed = body.trim();
    if (!trimmed || isTooLong) {
      setError(
        trimmed
          ? `${COMMENT_MAX_LENGTH}文字以内で入力してください。`
          : "内容を入力してください。",
      );
      textareaRef.current?.focus();
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      await onSubmit(trimmed);
      // 返信・編集は、成功すると呼び出し側がフォームごと閉じる
      if (!isInline) setBody("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "うまく処理できませんでした。");
    } finally {
      setIsSubmitting(false);
    }
  }

  const counter = (
    <span
      className={clsx(
        "shrink-0 text-xs",
        isTooLong ? "text-red-700" : "text-gray-600",
      )}
    >
      {length} / {COMMENT_MAX_LENGTH}
    </span>
  );

  return (
    <form
      onSubmit={handleSubmit}
      className={clsx("flex flex-col px-0.5", isInline ? "gap-2.5" : "gap-3")}
    >
      <textarea
        ref={textareaRef}
        aria-label={label}
        aria-invalid={Boolean(error) || isTooLong}
        aria-describedby={error ? errorId : undefined}
        rows={rows}
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
          setError("");
          onDraftChange?.(event.target.value);
        }}
        className={clsx(
          "pixel-border-2 block w-full resize-y bg-white px-3 py-2.5 text-base leading-[1.75] outline-offset-4 focus-visible:outline-2 focus-visible:outline-[#2c5aa0]",
          error || isTooLong
            ? "[--pixel-c:var(--color-red-700)]"
            : "[--pixel-c:#8a8a8a]",
        )}
      />
      {!isInline && (
        <div className="flex justify-between gap-3 text-xs leading-relaxed text-gray-600">
          <span>{note}</span>
          {counter}
        </div>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="pixel-border-2 bg-red-50 px-3.5 py-2.5 text-sm leading-relaxed text-red-800 [--pixel-c:var(--color-red-700)]"
        >
          {error}
        </p>
      )}
      {isInline ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {counter}
          <div className="flex gap-3.5">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className={`${SMALL_BUTTON} bg-white text-gray-700 [--pixel-c:var(--color-gray-300)]`}
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`${SMALL_BUTTON} bg-neutral-950 text-white [--pixel-c:var(--color-neutral-950)]`}
            >
              {isSubmitting ? "送信中..." : submitLabel}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="submit"
          disabled={isSubmitting}
          className="pixel-card pixel-press mx-0.5 mt-1.5 flex h-11 cursor-pointer items-center justify-center bg-neutral-950 px-5 text-sm text-white [--pixel-c:var(--color-neutral-950)] disabled:cursor-not-allowed disabled:bg-neutral-400 disabled:[--pixel-c:var(--color-neutral-400)] md:w-50"
        >
          {isSubmitting ? "送信中..." : submitLabel}
        </button>
      )}
    </form>
  );
}
