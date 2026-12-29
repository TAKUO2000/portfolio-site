import { Noto_Sans_JP } from "next/font/google";

import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import OutlineLink from "@/app/components/ui/OutlineLink";
import { PageTocBox, PageTocRail } from "@/app/components/ui/PageToc";
import { SITE_DATA } from "@/app/constants/siteData";

// 長い文章を正確に読んでもらうページなので、本文だけはドット文字にせず、普通のゴシック体にする。
// ここで読み込むと、このページを使うルート（/privacy・/terms）だけで読み込まれる
const notoSansJp = Noto_Sans_JP({
  weight: ["400", "700"],
  subsets: ["latin"],
});

export interface PolicySection {
  id: string;
  title: string;
  content: React.ReactNode;
}

interface PolicyPageProps {
  title: string;
  /** 見出しの下に添える英字 */
  titleEn: string;
  lead: string;
  sections: PolicySection[];
  /** いちばん下に置く、もう一方のページへのリンク */
  next: { label: string; href: string };
}

/**
 * プライバシーポリシーと利用規約のページの枠組み（見出し・目次・番号つきのセクション）。
 * 読みやすさを優先し、1行が全角44文字ほどに収まる幅にする
 */
export default function PolicyPage({
  title,
  titleEn,
  lead,
  sections,
  next,
}: PolicyPageProps) {
  const { enactedOn } = SITE_DATA.policies;
  const numbered = sections.map((section, index) => ({
    ...section,
    number: String(index + 1).padStart(2, "0"),
  }));
  const tocGroups = numbered.map(({ id, title: label, number }) => ({
    id,
    label,
    number,
  }));

  return (
    <>
      <Header />
      <main className="relative w-full">
        {/* xl以上は、本文の右の空きに目次を置き、スクロールしても画面に残す */}
        <div className="pointer-events-none absolute inset-y-0 right-6 hidden w-43 xl:block">
          <div className="pointer-events-auto sticky top-24 mt-35">
            <PageTocRail groups={tocGroups} />
          </div>
        </div>

        <div className="mx-auto max-w-188 px-5 pt-8 pb-18 md:px-6 md:pb-26">
          <h1 className="text-2xl leading-tight font-bold md:text-3xl">
            {title}
          </h1>
          <p lang="en" className="mt-2 font-pixel text-sm text-[#7a6348]">
            {titleEn}
          </p>
          <div className={`${notoSansJp.className} mt-4 text-gray-700 md:mt-5`}>
            <p className="text-sm leading-[1.8] md:text-base">{lead}</p>
            {enactedOn && (
              <p className="mt-2 text-[13px] text-gray-600">
                制定日：{enactedOn}
              </p>
            )}
          </div>

          {/* xl未満は、本文の上に開け閉めできる目次を置く */}
          <div className="mt-8 xl:hidden">
            <PageTocBox groups={tocGroups} />
          </div>

          <div className="mt-14 flex flex-col gap-14 md:gap-18">
            {numbered.map(({ id, number, title: sectionTitle, content }) => (
              <section
                key={id}
                id={id}
                aria-labelledby={`${id}-heading`}
                className="flex scroll-mt-8 flex-col gap-4 md:gap-5"
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-3 md:gap-x-3.5">
                  <span
                    aria-hidden="true"
                    className="font-pixel text-[15px] font-bold text-[#7a6348] md:text-lg"
                  >
                    {number}
                  </span>
                  <h2
                    id={`${id}-heading`}
                    className="text-[19px] leading-tight font-bold md:text-[22px]"
                  >
                    {sectionTitle}
                  </h2>
                  {/* ドットの点線。md未満は見出しの下に、md以上は見出しの右の残りの幅に引く */}
                  <div
                    aria-hidden="true"
                    className="h-1 basis-full bg-[repeating-linear-gradient(90deg,var(--color-foreground)_0_4px,transparent_4px_8px)] md:min-w-12 md:flex-1 md:basis-0"
                  />
                </div>
                <div
                  className={`${notoSansJp.className} flex flex-col gap-4 text-sm text-gray-700 md:gap-5 md:text-base`}
                >
                  {content}
                </div>
              </section>
            ))}
            <div className="p-0.5">
              <OutlineLink href={next.href}>{next.label}</OutlineLink>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
