import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import SignUp from "@/app/auth/sign-up/SignUp";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

afterEach(() => {
  cleanup();
});

describe("サインアップ", () => {
  it.each([
    ["利用規約", "/terms"],
    ["プライバシーポリシー", "/privacy"],
  ])(
    "同意の案内に、%s へのリンクを新しいタブで開くように出す（入力した内容を消さないため）",
    (name, href) => {
      render(<SignUp />);

      const link = screen.getByRole("link", { name });
      expect(link.getAttribute("href")).toBe(href);
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.closest("p")?.textContent).toBe(
        "登録すると、利用規約とプライバシーポリシーに同意したことになります。",
      );
    },
  );
});
