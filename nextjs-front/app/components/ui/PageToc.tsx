"use client";

import { useEffect, useState } from "react";

import { scrollToHeading } from "@/app/lib/scrollToHeading";

export interface TocGroup {
  id: string;
  label: string;
  /** セクションの中の小見出し。無いとき（ポリシーなど）は、セクションだけを小さい四角で並べる */
  items?: { id: string; label: string }[];
  /** xl未満の目次で、四角の代わりに添える番号（「01」など）。小見出しが無いときだけ使う */
  number?: string;
}

/** 見出しの上端がこの位置（画面の上から px）より上に来たら、その見出しを「読んでいるところ」にする */
const ACTIVE_OFFSET = 120;

/**
 * 今読んでいる見出しの id を返す。画面の上端近くを過ぎた見出しのうち、いちばん下のもの。
 * ページの最後までスクロールしたら、最後の見出しにする（短い最後の見出しが選ばれないことがあるため）
 */
function useActiveId(ids: string[]): string {
  const [activeId, setActiveId] = useState(ids[0]);
  const idsKey = ids.join(" ");

  useEffect(() => {
    const targetIds = idsKey.split(" ");
    let frame = 0;

    const update = () => {
      frame = 0;
      const scrolledToBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      if (scrolledToBottom) {
        setActiveId(targetIds[targetIds.length - 1]);
        return;
      }

      let current = targetIds[0];
      for (const id of targetIds) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= ACTIVE_OFFSET) {
          current = id;
        }
      }
      setActiveId(current);
    };

    // スクロールのたびに測らず、1コマに1回だけ測る
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [idsKey]);

  return activeId;
}

interface PageTocProps {
  groups: TocGroup[];
}

/**
 * xl以上の目次。本文の右の空きに置き、スクロールしても画面に残す。
 * セクションは大きい四角、その中の見出しは小さい四角をドットの点線でつなぎ、読んでいる見出しに枠を付ける。
 *
 * 親の main に relative が要る。下の端は、本文の下の余白（pb-26）と同じだけ空ける。
 * main の下の端まで下がれるようにすると、最後の項目がフッターの境目の模様に隠れる
 */
export function PageTocRail({ groups }: PageTocProps) {
  const items = groups.flatMap((group) => [
    { id: group.id, label: group.label, isGroup: Boolean(group.items) },
    ...(group.items ?? []).map((item) => ({ ...item, isGroup: false })),
  ]);
  const activeId = useActiveId(items.map((item) => item.id));

  return (
    <div className="pointer-events-none absolute top-0 right-6 bottom-26 hidden w-43 xl:block">
      <div className="pointer-events-auto sticky top-24 mt-35">
        <nav aria-label="このページの目次">
          <p className="mb-2.5 font-pixel text-xs tracking-widest text-gray-600 uppercase">
            Contents
          </p>
          <div className="relative">
            {/* 四角をつなぐ点線。最初と最後の四角の中心の間に引く */}
            <div
              aria-hidden="true"
              className="absolute inset-y-4.5 left-1 w-1 bg-[repeating-linear-gradient(180deg,#c9bfae_0_4px,transparent_4px_8px)]"
            />
            <ol className="relative">
              {items.map((item) => {
                const isActive = item.id === activeId;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={scrollToHeading}
                      aria-current={isActive ? "location" : undefined}
                      className={`flex min-h-9 items-center gap-3 hover:underline ${
                        item.isGroup ? "text-sm font-bold" : "text-[13px]"
                      } ${item.isGroup || isActive ? "text-foreground" : "text-gray-600"} ${
                        isActive ? "font-bold" : ""
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`shrink-0 ${
                          item.isGroup ? "size-3" : "mx-0.5 size-2"
                        } ${item.isGroup || isActive ? "bg-foreground" : "bg-[#c9bfae]"} ${
                          isActive
                            ? "shadow-[0_0_0_3px_var(--color-background),0_0_0_5px_var(--color-foreground)]"
                            : ""
                        }`}
                      />
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ol>
          </div>
        </nav>
      </div>
    </div>
  );
}

/**
 * xl未満の目次。本文の上に、開け閉めできるウィンドウで置く（初めは開いておく）。
 * 指で押しやすいよう、リンクの高さは 44px にする
 */
export function PageTocBox({ groups }: PageTocProps) {
  return (
    <details
      open
      className="group pixel-window mx-1 bg-white [--pixel-c:var(--color-foreground)]"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between bg-foreground pr-3 pl-3.5 text-sm text-white [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="font-pixel text-xs tracking-widest text-[#d9a53c] uppercase"
          >
            Contents
          </span>
          目次
        </span>
        {/* 開いているときは上向き、閉じているときは下向きの三角（ドット絵） */}
        <svg
          viewBox="0 0 5 3"
          shapeRendering="crispEdges"
          aria-hidden="true"
          className="h-2.25 w-3.75 group-open:rotate-180"
        >
          <path fill="currentColor" d="M0 0h5v1H0zM1 1h3v1H1zM2 2h1v1H2z" />
        </svg>
      </summary>
      <nav aria-label="このページの目次">
        <ol className="px-4 pt-2 pb-2.5">
          {groups.map((group) =>
            group.items ? (
              <li
                key={group.id}
                className="not-first:mt-1.5 not-first:border-t-2 not-first:border-dotted not-first:border-gray-300 not-first:pt-1.5"
              >
                <a
                  href={`#${group.id}`}
                  onClick={scrollToHeading}
                  className="flex min-h-11 items-center gap-2.5 text-[15px] font-bold hover:underline"
                >
                  <span aria-hidden="true" className="size-2.5 bg-foreground" />
                  {group.label}
                </a>
                <ul className="pl-5">
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        onClick={scrollToHeading}
                        className="flex min-h-11 items-center gap-2.5 text-sm text-gray-600 hover:underline"
                      >
                        <span
                          aria-hidden="true"
                          className="size-1.5 bg-[#c9bfae]"
                        />
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            ) : (
              <li key={group.id}>
                <a
                  href={`#${group.id}`}
                  onClick={scrollToHeading}
                  className="flex min-h-11 items-center gap-3 text-sm hover:underline"
                >
                  {group.number && (
                    <span
                      aria-hidden="true"
                      className="font-pixel text-xs text-[#7a6348]"
                    >
                      {group.number}
                    </span>
                  )}
                  {group.label}
                </a>
              </li>
            ),
          )}
        </ol>
      </nav>
    </details>
  );
}
