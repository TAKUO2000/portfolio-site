"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";

export interface CommentAction {
  /** ボタンの文字 */
  text: string;
  /** 読み上げの名前。同じ文字のボタンが並ぶので、どのコメントの操作かも伝える */
  label: string;
  onSelect: () => void;
  isDanger?: boolean;
}

interface CommentMenuProps {
  /** 「…」のボタンの読み上げの名前 */
  label: string;
  actions: CommentAction[];
}

/**
 * コメントの操作（返信・編集・削除）を畳んでおく「…」のボタン。押すと、下に操作を開く。
 * 外側を押す・Esc・ほかの場所へのフォーカスの移動で閉じる
 */
export default function CommentMenu({ label, actions }: CommentMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnOutside = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      toggleRef.current?.focus();
    };

    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("focusin", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("focusin", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={toggleRef}
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
        // 指で押しやすいよう、md未満は押せる範囲を 44px にする。名前の行の高さは変えない
        className={clsx(
          "-my-2 flex size-11 cursor-pointer items-center justify-center md:my-0 md:size-8",
          isOpen
            ? "bg-gray-200 text-foreground"
            : "text-gray-600 hover:bg-gray-100 hover:text-foreground",
        )}
      >
        {/* 「…」のドット絵。1マス 3px */}
        <svg
          viewBox="0 0 7 1"
          shapeRendering="crispEdges"
          aria-hidden="true"
          className="h-[3px] w-[21px]"
        >
          <path fill="currentColor" d="M0 0h1v1H0zM3 0h1v1H3zM6 0h1v1H6z" />
        </svg>
      </button>

      {isOpen && (
        <ul className="pixel-border-2 absolute top-full right-0.5 z-10 mt-2 w-28 bg-white [--pixel-c:var(--color-foreground)] md:mt-1.5">
          {actions.map(({ text, label: actionLabel, onSelect, isDanger }) => (
            <li
              key={text}
              className="not-first:border-t-2 not-first:border-dotted not-first:border-gray-300"
            >
              <button
                type="button"
                aria-label={actionLabel}
                onClick={() => {
                  setIsOpen(false);
                  // 押したボタンは消えるので、先に「…」へ戻しておく（削除の確認をやめたときに、ここへ戻れる）
                  toggleRef.current?.focus();
                  onSelect();
                }}
                className={clsx(
                  "flex h-11 w-full cursor-pointer items-center px-4 text-left text-sm hover:bg-gray-100 md:h-10",
                  isDanger ? "text-red-700" : "text-gray-700",
                )}
              >
                {text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
