import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import Header from "@/app/components/Header";

// ログイン状態の表示は HeaderAuthStatus のテストで確かめる。ここでは API を呼ばないよう空にする
vi.mock("@/app/components/HeaderAuthStatus", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
});

describe("Header", () => {
  it.each([
    ["Articles", "/articles"],
    ["Works", "/works"],
    ["About", "/about"],
  ])("%s へのリンクを出す", (name, href) => {
    render(<Header />);

    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
  });

  it("スマホ幅のメニューを開くと、ページへのリンクを押したときに閉じる", () => {
    render(<Header />);
    const toggle = screen.getByRole("button", { name: "メニューを開く" });

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(screen.getByRole("link", { name: "Works" }));
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });
});
