import Image from "next/image";

import NumberedHeading from "@/app/components/ui/NumberedHeading";
import OutlineLink from "@/app/components/ui/OutlineLink";
import TagBox from "@/app/components/ui/TagBox";
import WindowTitleBar from "@/app/components/ui/WindowTitleBar";
import type { Work } from "@/app/constants/siteData";

interface WorkSectionProps {
  work: Work;
  /** 見出しの前に添える番号（1から） */
  index: number;
  /** 最初に見える画像は先に読み込む */
  priority?: boolean;
}

/**
 * Works のページの制作物1件。見出し・画像・説明・リンク・期間などの順に並べる。
 *
 * md以上は、画像を横長の枠（12:5）に収め、その下に「説明とリンク」と「期間・体制・技術」を2列に並べる。
 * md未満は、画像を元の縦横比のまま出し（切らない）、すべてを縦に並べる
 */
export default function WorkSection({
  work,
  index,
  priority = false,
}: WorkSectionProps) {
  const headingId = `work-${index}`;
  const fitClassName =
    work.imageFit === "contain" ? "object-contain" : "object-cover";

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-5 md:gap-6"
    >
      <NumberedHeading number={String(index).padStart(2, "0")} id={headingId}>
        {work.name}
      </NumberedHeading>

      {/* 枠と影は外側にはみ出すので、md未満は左右に余白を取る */}
      <div className="pixel-window mx-1 bg-white [--pixel-c:var(--color-foreground)] md:mx-0">
        <WindowTitleBar />
        <Image
          src={work.image}
          alt={work.imageAlt}
          width={2560}
          height={1520}
          sizes="(min-width: 1024px) 992px, 100vw"
          priority={priority}
          className={`block aspect-[2560/1520] h-auto w-full md:aspect-[12/5] ${fitClassName} ${work.imageBgClassName ?? ""}`}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-10 md:pt-2">
        <div className="flex flex-col gap-5">
          <p className="text-sm leading-[1.8] text-gray-700 md:text-[15px]">
            {work.description}
          </p>
          {work.links.length > 0 && (
            // 枠は外側に 2px はみ出すので、左に余白を取る
            <div className="flex flex-wrap gap-3 px-0.5">
              {work.links.map((link) => (
                <OutlineLink key={link.href} href={link.href}>
                  {link.label}
                </OutlineLink>
              ))}
            </div>
          )}
        </div>

        <dl className="grid grid-cols-[60px_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-sm md:grid-cols-[88px_minmax(0,1fr)] md:gap-x-4">
          <dt className="pt-0.5 font-pixel text-xs text-gray-600">TERM</dt>
          <dd>{work.period}</dd>
          <dt className="pt-0.5 font-pixel text-xs text-gray-600">TEAM</dt>
          <dd>{work.team}</dd>
          <dt className="pt-1.5 font-pixel text-xs text-gray-600">STACK</dt>
          <dd>
            {/* TagBox は右に余白を持つので、横の gap は付けない */}
            <ul
              aria-label="使った技術"
              className="flex flex-wrap gap-y-2 px-0.5 py-0.5"
            >
              {work.stack.map((tech) => (
                <li key={tech}>
                  <TagBox tag={tech} />
                </li>
              ))}
            </ul>
          </dd>
        </dl>
      </div>
    </section>
  );
}
