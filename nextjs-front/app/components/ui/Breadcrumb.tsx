import Link from "next/link";

import JsonLd from "@/app/components/JsonLd";
import { getSiteUrl } from "@/app/lib/site";

export interface BreadcrumbItem {
  name: string;
  /** サイトの中のパス（例: /articles）。最後の項目（今のページ）は、そのページの canonical と同じパスにする */
  href: string;
}

interface BreadcrumbProps {
  /** トップから今のページまでを順に並べる。最後の項目が今のページになる */
  items: BreadcrumbItem[];
}

/**
 * パンくずリストと、その構造化データ（BreadcrumbList）を出す。
 *
 * Googleは構造化データを画面に見えている内容と一致させるよう求めているので、
 * 同じ items から両方を作り、ずれないようにする。最後の項目（今のページ）はリンクにしない
 */
export default function Breadcrumb({ items }: BreadcrumbProps) {
  const siteUrl = getSiteUrl();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            item: `${siteUrl}${item.href === "/" ? "" : item.href}`,
          })),
        }}
      />
      <nav aria-label="パンくずリスト" className="text-sm text-gray-600">
        <ol className="flex min-w-0 items-center">
          {items.map((item, index) => {
            const isCurrent = index === items.length - 1;

            return (
              <li
                key={item.href}
                // 長いタイトルは1行で切って「…」にする。前の項目は縮めず、今のページの項目だけを縮める
                className={isCurrent ? "min-w-0 truncate" : "shrink-0"}
              >
                {index > 0 && (
                  <span aria-hidden="true" className="mx-2 text-gray-400">
                    &gt;
                  </span>
                )}
                {isCurrent ? (
                  <span aria-current="page" className="text-foreground">
                    {item.name}
                  </span>
                ) : (
                  <Link
                    href={item.href}
                    className="hover:text-foreground hover:underline"
                  >
                    {item.name}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
