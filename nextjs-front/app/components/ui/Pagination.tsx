import Link from "next/link";

export type PageItem = number | "ellipsis";

/**
 * ページ送りに並べるページ番号を決める。
 *
 * 先頭・末尾と、今のページの前後1ページを出し、間は「…」で詰める。
 * 端にいるときも3ページ分は並ぶよう、表示範囲を内側へずらす（例: 1 2 3 … 12）。
 * 「…」が1ページ分しか隠さない場合は、記号より番号を出した方が短いので番号にする。
 */
export function getPageItems(current: number, last: number): PageItem[] {
  const start = Math.max(1, Math.min(current - 1, last - 2));
  const end = Math.min(last, Math.max(current + 1, 3));

  const pages = new Set([1, last]);
  for (let page = start; page <= end; page++) pages.add(page);
  const sorted = [...pages].sort((a, b) => a - b);

  const items: PageItem[] = [];
  sorted.forEach((page, index) => {
    const prev = sorted[index - 1];
    if (prev !== undefined) {
      if (page - prev === 2) items.push(prev + 1);
      else if (page - prev > 2) items.push("ellipsis");
    }
    items.push(page);
  });

  return items;
}

interface PaginationBaseProps {
  currentPage: number;
  lastPage: number;
}

/**
 * ページの変え方は2通り。どちらか一方だけを渡す。
 *
 * このファイルに "use client" は付けない。付けると、サーバーコンポーネントから
 * 関数（hrefFor）を渡せなくなる。
 */
type PaginationProps = PaginationBaseProps &
  (
    | {
        /** ページごとのURLを返す。リンク（<a href>）として描くので、クローラーもたどれる */
        hrefFor: (page: number) => string;
        onChange?: never;
      }
    | {
        hrefFor?: never;
        /** 画面を移らずに中身だけ差し替えるとき（記事管理など）。ボタンとして描く */
        onChange: (page: number) => void;
      }
  );

const ARROW_CLASS = "px-2 py-1.5 text-sm text-gray-700";
const ARROW_ENABLED_CLASS = "cursor-pointer hover:text-foreground";

export default function Pagination({
  currentPage,
  lastPage,
  hrefFor,
  onChange,
}: PaginationProps) {
  /** 前へ・次へ。行き先が無い端では、押せない見た目にする */
  const renderArrow = (page: number, label: string, symbol: string) => {
    const enabled = page >= 1 && page <= lastPage;

    if (hrefFor === undefined) {
      return (
        <button
          type="button"
          className={`${ARROW_CLASS} ${ARROW_ENABLED_CLASS} disabled:cursor-not-allowed disabled:opacity-30`}
          disabled={!enabled}
          onClick={() => onChange(page)}
          aria-label={label}
        >
          {symbol}
        </button>
      );
    }
    if (!enabled) {
      // リンクには disabled が無いので、行き先の無い端はリンクにしない（並びがずれないよう、記号だけ残す）
      return (
        <span
          className={`${ARROW_CLASS} cursor-not-allowed opacity-30`}
          aria-hidden="true"
        >
          {symbol}
        </span>
      );
    }
    return (
      <Link
        href={hrefFor(page)}
        className={`${ARROW_CLASS} ${ARROW_ENABLED_CLASS}`}
        aria-label={label}
      >
        {symbol}
      </Link>
    );
  };

  return (
    <nav
      aria-label="ページ送り"
      // ページ番号の枠は外側に 2px ずつはみ出すので、その分より広く間を空ける
      className="flex items-center justify-center gap-2 sm:gap-2.5"
    >
      {renderArrow(currentPage - 1, "前のページ", "◀")}

      {getPageItems(currentPage, lastPage).map((item, index) => {
        if (item === "ellipsis") {
          return (
            // 「…」は位置で決まるので、indexをkeyにしても入れ替わりは起きない
            <span
              key={`ellipsis-${index}`}
              className="px-1 text-sm text-gray-500"
            >
              …
            </span>
          );
        }

        const isCurrent = item === currentPage;
        const className = `pixel-border-2 h-8 min-w-8 cursor-pointer px-2 text-sm ${
          isCurrent
            ? "bg-green-600 text-white [--pixel-c:var(--color-green-600)]"
            : "pixel-press-sm bg-white text-gray-700 [--pixel-c:var(--color-gray-300)]"
        }`;

        return hrefFor === undefined ? (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-current={isCurrent ? "page" : undefined}
            className={className}
          >
            {item}
          </button>
        ) : (
          <Link
            key={item}
            href={hrefFor(item)}
            aria-current={isCurrent ? "page" : undefined}
            // button と違って中身が中央に寄らないので、flex で寄せる
            className={`${className} inline-flex items-center justify-center`}
          >
            {item}
          </Link>
        );
      })}

      {renderArrow(currentPage + 1, "次のページ", "▶")}
    </nav>
  );
}
