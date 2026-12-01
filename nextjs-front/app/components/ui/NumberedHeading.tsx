interface NumberedHeadingProps {
  /** 見出しの前に添える番号（「01」など）。飾りなので読み上げない */
  number: string;
  id?: string;
  /** 英字の見出し */
  children: React.ReactNode;
  /** 見出しの下に添える日本語 */
  subtitle?: string;
}

/**
 * Works・About のページの見出し。番号・英字の見出し・ドットの点線を1行に並べる。
 *
 * 点線は残りの幅を埋める。見出しが長くて点線の最小の幅（48px）が入らないときは、点線だけ次の行に回る
 */
export default function NumberedHeading({
  number,
  id,
  children,
  subtitle,
}: NumberedHeadingProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <span
          aria-hidden="true"
          className="font-pixel text-base font-bold text-pixel-shadow md:text-lg"
        >
          {number}
        </span>
        {/* 英字の書体（Silkscreen）は1文字が広い。md未満は画面の幅に合わせて小さくする */}
        <h2
          id={id}
          className="scroll-mt-8 font-pixel text-[clamp(20px,6.5vw,26px)] leading-tight font-bold md:text-[32px]"
        >
          {children}
        </h2>
        <div
          aria-hidden="true"
          className="h-1 min-w-12 flex-1 bg-[repeating-linear-gradient(90deg,var(--color-foreground)_0_4px,transparent_4px_8px)]"
        />
      </div>
      {subtitle && <p className="text-sm text-gray-600">{subtitle}</p>}
    </div>
  );
}
