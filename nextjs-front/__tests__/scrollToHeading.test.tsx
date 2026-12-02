import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { scrollToHeading } from "@/app/lib/scrollToHeading";

const scrollIntoViewMock = vi.fn();

/** 目次のリンクと、その行き先の見出しを描く */
function renderLink() {
  render(
    <>
      <a href="#profile" onClick={scrollToHeading}>
        プロフィール
      </a>
      <h3 id="profile">プロフィール</h3>
    </>,
  );
  return screen.getByRole("link");
}

beforeEach(() => {
  // jsdom には scrollIntoView と matchMedia が無い
  Element.prototype.scrollIntoView = scrollIntoViewMock;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false })),
  );
  history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  scrollIntoViewMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("scrollToHeading", () => {
  it("普通のクリックでは、リンクの移動を止めて、見出しまでなめらかにスクロールする", () => {
    const link = renderLink();

    // fireEvent.click は、preventDefault されると false を返す
    expect(fireEvent.click(link)).toBe(false);
    expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: "smooth" });
    expect(window.location.hash).toBe("#profile");
  });

  // 新しいタブ・ウィンドウで開く操作は、ブラウザに任せる
  it.each([
    ["Ctrl", { ctrlKey: true }],
    ["Cmd", { metaKey: true }],
    ["Shift", { shiftKey: true }],
    ["Alt", { altKey: true }],
    ["中クリック", { button: 1 }],
  ])("%s を使ったクリックでは、リンクの移動を止めない", (_, init) => {
    const link = renderLink();

    expect(fireEvent.click(link, init)).toBe(true);
    expect(scrollIntoViewMock).not.toHaveBeenCalled();
  });

  // 増やすと「戻る」で前のページに戻れなくなる
  it("URL がすでに同じ見出しなら、履歴を増やさない", () => {
    history.replaceState(null, "", "/#profile");
    const pushState = vi.spyOn(history, "pushState");
    const link = renderLink();

    fireEvent.click(link);

    expect(scrollIntoViewMock).toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
  });
});
