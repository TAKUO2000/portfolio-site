import Link from "next/link";

interface OutlineLinkProps {
  href: string;
  children: React.ReactNode;
}

/**
 * 白地に灰色の 2px の枠のリンク（NormalButton の white と同じ見た目）。
 *
 * http(s) で始まる外のサイトは新しいタブで開き「↗」を、サイトの中は Link で「▶」を添える。
 * 矢印は飾りなので読み上げない
 */
export default function OutlineLink({ href, children }: OutlineLinkProps) {
  const className =
    "pixel-border-2 pixel-press-sm inline-block whitespace-nowrap bg-white px-4 py-1.5 text-sm leading-5 text-gray-700 [--pixel-c:var(--color-gray-300)]";

  if (/^https?:\/\//.test(href)) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {children}
        <span aria-hidden="true"> ↗</span>
      </a>
    );
  }

  return (
    <Link href={href} className={className}>
      {children}
      <span aria-hidden="true"> ▶</span>
    </Link>
  );
}
