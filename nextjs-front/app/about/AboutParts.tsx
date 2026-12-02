import Image from "next/image";

import { CATEGORY_ICON_MAP } from "@/app/components/ui/CategoryBox";
import WindowTitleBar from "@/app/components/ui/WindowTitleBar";
import {
  CATEGORY_COLORS,
  CATEGORY_DEFAULT_COLOR,
} from "@/app/constants/colorsData";
import type {
  CareerItem,
  CategoryIntro,
  Certification,
} from "@/app/constants/siteData";
import ThreeDots from "@/public/ThreeDots.svg";

/** 見出しの下の小見出し（茶色の四角＋文字）。目次から飛べるよう id を付ける */
export function SubHeading({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  return (
    <h3
      id={id}
      className="flex scroll-mt-8 items-center gap-2.5 text-lg font-bold md:gap-3 md:text-xl"
    >
      <span aria-hidden="true" className="size-2 shrink-0 bg-pixel-shadow" />
      {children}
    </h3>
  );
}

/** 黒いタイトルバーの付いたウィンドウ。枠と影は外側にはみ出すので、md未満は左右に余白を取る */
export function InfoWindow({
  children,
  className = "px-4 md:px-6",
}: {
  children: React.ReactNode;
  /** 中身の余白 */
  className?: string;
}) {
  return (
    <div className="pixel-window mx-1 bg-white [--pixel-c:var(--color-foreground)] md:mx-0">
      <WindowTitleBar />
      <div className={className}>{children}</div>
    </div>
  );
}

/**
 * 見出しと中身の表（dl）。md以上は見出しを左の列に、md未満は中身の上に置く。
 * 行の間はドットの点線で区切る
 */
export function InfoList({
  rows,
}: {
  rows: { label: string; content: React.ReactNode }[];
}) {
  return (
    <dl>
      {rows.map(({ label, content }) => (
        <div
          key={label}
          className="flex flex-col gap-1.5 py-4 not-last:border-b-2 not-last:border-dotted not-last:border-gray-300 md:grid md:grid-cols-[128px_minmax(0,1fr)] md:gap-x-6 md:py-4.5"
        >
          <dt className="text-sm font-bold md:text-base">{label}</dt>
          <dd className="text-sm leading-[1.75] text-gray-700 md:text-base">
            {content}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * セクションの最初の、画像と紹介文。画像は茶色の枠のウィンドウ（トップの About と同じ）。
 * md以上は画像の右に文章を、md未満は画像の下に文章を置く
 */
export function Intro({
  icon,
  iconAlt,
  priority = false,
  children,
}: {
  icon: string;
  iconAlt: string;
  priority?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-center md:gap-10">
      <div className="pixel-window mx-1 w-32 shrink-0 bg-white [--pixel-c:var(--color-pixel-shadow)] [--pixel-s:var(--color-foreground)] md:mx-0 md:w-50">
        <WindowTitleBar color="brown" size="responsive" />
        {/* 小さなドット絵を拡大して出す。ぼかさずに拡大して、ドットの角を残す */}
        <Image
          src={icon}
          alt={iconAlt}
          width={200}
          height={200}
          unoptimized
          priority={priority}
          className="block aspect-square w-full [image-rendering:pixelated]"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3.5 text-sm leading-[1.85] text-pretty text-gray-700 [word-break:auto-phrase] md:text-base">
        {children}
      </div>
    </div>
  );
}

/** 記事のカテゴリ。アイコンの四角と、名前・説明・例を1行ずつ並べる */
export function CategoryList({ categories }: { categories: CategoryIntro[] }) {
  return (
    <ul>
      {categories.map((category) => {
        const color = CATEGORY_COLORS[category.id] ?? CATEGORY_DEFAULT_COLOR;
        const Icon = CATEGORY_ICON_MAP[category.id] ?? ThreeDots;
        return (
          <li
            key={category.id}
            className="grid grid-cols-[56px_minmax(0,1fr)] items-start gap-x-4 py-4.5 not-last:border-b-2 not-last:border-dotted not-last:border-gray-300 md:grid-cols-[88px_minmax(0,1fr)] md:gap-x-6 md:py-5.5"
          >
            {/* 地と枠を同じ色で塗る（カテゴリのラベルと同じ色）。枠が外側に 2px はみ出すので、左に余白を取る */}
            <div
              aria-hidden="true"
              className={`pixel-fill-2 ml-0.5 flex size-14 items-center justify-center md:size-22 ${color.fill}`}
            >
              <Icon className={`size-8 md:size-12 ${color.icon}`} />
            </div>
            <div className="flex flex-col gap-1.5 md:gap-2">
              <div className="flex items-baseline gap-2.5 md:gap-3">
                <h4 className={`text-lg font-bold md:text-xl ${color.text}`}>
                  {category.name}
                </h4>
                <span className="font-pixel text-[11px] text-gray-600 uppercase md:text-xs">
                  {category.label}
                </span>
              </div>
              <p className="text-sm leading-[1.75] text-gray-700 md:text-[15px]">
                {category.description}
              </p>
              <p className="text-xs text-gray-600 md:text-[13px]">
                {category.examples}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** 資格のメダル（ドット絵）。取得予定のものは、色の無い枠だけにする */
function Medal({ planned }: { planned?: boolean }) {
  return (
    <svg
      viewBox="0 0 8 10"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="h-10 w-8 shrink-0"
    >
      {planned ? (
        <>
          <path fill="#c9bfae" d="M1 0h2v3H1zM5 0h2v3H5z" />
          <path
            fill="#9ca3af"
            d="M2 3h4v1H2zM1 4h1v4H1zM6 4h1v4H6zM2 8h4v1H2z"
          />
        </>
      ) : (
        <>
          <path fill="#8b7355" d="M1 0h2v3H1zM5 0h2v3H5z" />
          <path fill="#d9a53c" d="M2 3h4v1H2zM1 4h6v4H1zM2 8h4v1H2z" />
          <path fill="#fbf6ea" d="M3 5h2v2H3z" />
        </>
      )}
    </svg>
  );
}

/** 資格のカード。md以上は2列、md未満は1列に並べる */
export function CertificationList({
  certifications,
}: {
  certifications: Certification[];
}) {
  return (
    // 枠と影は外側にはみ出すので、周りに余白を取る
    <ul className="grid gap-5.5 px-1 md:grid-cols-2 md:gap-7">
      {certifications.map((certification) => (
        <li
          key={certification.name}
          className="pixel-window flex items-center gap-3.5 bg-white px-4 py-3.5 [--pixel-c:var(--color-foreground)] md:p-4.5"
        >
          <Medal planned={certification.planned} />
          <div className="min-w-0">
            <p className="text-[15px] leading-normal font-bold md:text-base">
              {certification.name}
            </p>
            <p className="mt-0.5 text-xs text-gray-600 md:text-[13px]">
              {certification.date}
              {certification.planned && (
                <span className="pixel-fill-2 ml-2 inline-block px-1.5 text-xs text-gray-700 [--pixel-c:var(--color-gray-200)]">
                  取得予定
                </span>
              )}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * 経歴の年表（古い順）。左に年と月、真ん中に四角を点線でつなぎ、右に所属と内容を置く。
 * 同じ年が続くときは、2つ目からは年を薄くして目立たせない（読み上げでは年を省かない）。
 * 今も続いているものは、四角を大きくして「NOW」を添える
 */
export function CareerTimeline({ career }: { career: CareerItem[] }) {
  return (
    <ol aria-label="経歴（古い順）">
      {career.map((item, index) => {
        const isLast = index === career.length - 1;
        const isSameYear = index > 0 && career[index - 1].year === item.year;
        return (
          <li
            key={`${item.year}-${item.month}-${item.place}`}
            className={`grid grid-cols-[52px_24px_minmax(0,1fr)] gap-x-2.5 md:grid-cols-[96px_40px_minmax(0,1fr)] md:gap-x-4 ${
              isLast ? "" : "pb-7 md:pb-9"
            }`}
          >
            <div className="pt-0.5 text-right">
              <span
                className={`block font-pixel text-lg leading-none font-bold md:text-[26px] ${
                  isSameYear ? "text-[#c9bfae]" : ""
                }`}
              >
                {item.year}
              </span>
              <span className="mt-1 block text-xs text-gray-600 md:mt-1.5 md:text-sm">
                {item.month}
              </span>
            </div>

            <div className="relative flex justify-center pt-1.5">
              <span
                aria-hidden="true"
                className={`relative z-1 ${
                  item.current
                    ? "size-3.5 bg-pixel-shadow shadow-[0_0_0_3px_#fff,0_0_0_6px_var(--color-pixel-shadow)] md:size-5 md:shadow-[0_0_0_4px_#fff,0_0_0_8px_var(--color-pixel-shadow)]"
                    : "size-3 bg-foreground md:size-4"
                }`}
              />
              {/* 次の項目の四角まで、点線を引く */}
              {!isLast && (
                <span
                  aria-hidden="true"
                  className="absolute top-6 -bottom-1.5 left-1/2 -ml-0.5 w-1 bg-[repeating-linear-gradient(180deg,var(--color-pixel-shadow)_0_4px,transparent_4px_8px)] md:top-7.5"
                />
              )}
            </div>

            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] leading-normal font-bold md:text-[17px]">
                {item.place}
                {item.current && (
                  <span className="pixel-fill-2 px-1.5 font-pixel text-[11px] leading-4.5 text-white uppercase [--pixel-c:var(--color-pixel-shadow)]">
                    Now
                  </span>
                )}
              </p>
              <p className="mt-1.5 text-sm leading-[1.75] text-gray-700 md:text-[15px] md:leading-[1.8]">
                {item.text}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
