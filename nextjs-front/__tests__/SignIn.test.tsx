import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import SignIn from "@/app/auth/sign-in/SignIn";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
}));

beforeEach(() => {
  render(<SignIn />);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  push.mockReset();
  window.history.replaceState(null, "", "/");
});

describe("SignIn", () => {
  // アカウントを持っていない人が、サインインのページから登録の場所へ移れるように
  it("サインアップのページへのリンクがある", () => {
    const link = screen.getByRole("link", { name: "サインアップ" });

    expect(link.getAttribute("href")).toBe("/auth/sign-up");
  });

  it("パスワードの再設定のページへのリンクがある", () => {
    const link = screen.getByRole("link", {
      name: "パスワードを忘れた方はこちら",
    });

    expect(link.getAttribute("href")).toBe("/auth/forgot-password");
  });

  // コメント欄の案内から来た人が、読んでいた記事へ戻れるように
  it.each([
    ["?next=%2Farticles%2F12%23comments", "/articles/12#comments"],
    ["", "/"],
    ["?next=%2F%2Fevil.example", "/"],
  ])("クエリが「%s」のとき、サインインすると %s へ移る", async (search, to) => {
    window.history.replaceState(null, "", `/auth/sign-in${search}`);
    document.cookie = "XSRF-TOKEN=token";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    fireEvent.submit(
      screen.getByRole("button", { name: "サインイン" }).closest("form")!,
    );

    await waitFor(() => expect(push).toHaveBeenCalledWith(to));
  });
});
