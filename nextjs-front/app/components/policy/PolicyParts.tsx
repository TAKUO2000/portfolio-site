import Link from "next/link";
import { Fragment } from "react";

/** 段落 */
export function PolicyText({ children }: { children: React.ReactNode }) {
  return <p className="leading-[1.85]">{children}</p>;
}

/** 箇条書き。行の頭に、茶色の四角（ドット）を付ける */
export function PolicyList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-3 leading-[1.75]">
          <span
            aria-hidden="true"
            className="mt-2 size-2 shrink-0 bg-pixel-shadow md:mt-2.5"
          />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** 項目と説明の表。枠は付けず、行の間に点線を引く。md未満は縦に積む */
export function PolicyTable({
  rows,
}: {
  rows: { label: string; content: string }[];
}) {
  return (
    <dl className="border-t-2 border-dotted border-[#b8ab95] leading-[1.75]">
      {rows.map(({ label, content }) => (
        <div
          key={label}
          className="flex flex-col gap-1.5 border-b-2 border-dotted border-[#b8ab95] py-3.5 md:grid md:grid-cols-[176px_minmax(0,1fr)] md:gap-x-6 md:py-4"
        >
          <dt className="font-bold text-foreground">{label}</dt>
          <dd>{content}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 「項目：内容」を、1行ずつ並べる */
export function PolicyLines({
  lines,
}: {
  lines: { label: string; content: React.ReactNode }[];
}) {
  return (
    <p className="leading-[1.85]">
      {lines.map(({ label, content }, index) => (
        <Fragment key={label}>
          {index > 0 && <br />}
          {label}：{content}
        </Fragment>
      ))}
    </p>
  );
}

/** 文中のリンク。サイトの中は Link、メール（mailto:）は a で出す */
export function PolicyLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  const className =
    "text-[#2c5aa0] underline decoration-2 underline-offset-4 hover:no-underline";

  return href.startsWith("/") ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} className={className}>
      {children}
    </a>
  );
}
