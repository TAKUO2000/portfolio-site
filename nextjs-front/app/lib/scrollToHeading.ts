/**
 * 目次のリンク（href="#見出しのid"）を押したときに、見出しまでなめらかにスクロールする。
 *
 * CSS の scroll-behavior をページ全体に付けると、リロードで位置が戻るときまでアニメーションするので、
 * 目次を押したときだけ自分でスクロールする。止まる位置は、見出しの scroll-margin（scroll-mt-*）に従う
 */
export function scrollToHeading(event: React.MouseEvent<HTMLAnchorElement>) {
  // 新しいタブで開く操作（Ctrl・Cmd・中クリックなど）は、ブラウザに任せる
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  const hash = event.currentTarget.hash;
  const target = document.getElementById(decodeURIComponent(hash.slice(1)));
  if (!target) return;

  event.preventDefault();
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  target.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth" });
  // リンクを普通にたどったときと同じく、URL に見出しを残す（見出しの位置を共有できるように）。
  // 同じ見出しを続けて押しても履歴は増やさない（増やすと「戻る」で前のページに戻れなくなる）
  if (window.location.hash !== hash) {
    history.pushState(null, "", hash);
  }
}
