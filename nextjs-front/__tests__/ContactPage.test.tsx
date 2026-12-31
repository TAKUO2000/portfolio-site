import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import ContactPage, { metadata } from "@/app/contact/page";

// ヘッダーとフッターは、それぞれのテストで確かめる
vi.mock("@/app/components/Header", () => ({ default: () => null }));
vi.mock("@/app/components/Footer", () => ({ default: () => null }));

const VALID = {
  名前: "山田 太郎",
  "メールアドレス（返信先）": "taro@example.com",
  内容: "はじめまして。\n質問です。",
};

/** CSRF の Cookie の取得は成功させ、問い合わせの応答だけを差し替える */
function stubApi(contactResponse: () => Response | Promise<Response>) {
  document.cookie = "XSRF-TOKEN=token";
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    void init;
    return url.endsWith("/sanctum/csrf-cookie")
      ? new Response(null, { status: 204 })
      : contactResponse();
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    contactCalls: () =>
      fetchMock.mock.calls.filter(([url]) => url.endsWith("/api/contact")),
  };
}

const noContent = () => new Response(null, { status: 204 });

function fill(values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: "送信する" }));

beforeEach(() => {
  render(<ContactPage />);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Contact のページ", () => {
  it("入力した内容を送り、完了の案内に切り替える", async () => {
    const api = stubApi(noContent);
    fill(VALID);
    submit();

    const heading = await screen.findByRole("heading", {
      name: "送信しました",
    });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(screen.queryByRole("button", { name: "送信する" })).toBeNull();
    expect(api.contactCalls()).toHaveLength(1);
    const init = api.contactCalls()[0][1]!;
    expect(JSON.parse(init.body as string)).toEqual({
      name: "山田 太郎",
      email: "taro@example.com",
      subject: "",
      body: "はじめまして。\n質問です。",
      website: "",
    });
    expect(init.headers).toMatchObject({ "X-XSRF-TOKEN": "token" });
  });

  it("前後の空白は、除いてから送る", async () => {
    const api = stubApi(noContent);
    fill({ ...VALID, 名前: " 山田 太郎　", 内容: "\n質問です。\n\n" });
    submit();

    await screen.findByText("送信しました");
    expect(JSON.parse(api.contactCalls()[0][1]!.body as string)).toMatchObject({
      name: "山田 太郎",
      body: "質問です。",
    });
  });

  it("空のまま送ると、送らずに誤りを出し、最初の誤りの欄へ移る", () => {
    const api = stubApi(noContent);
    submit();

    expect(screen.getByRole("alert").textContent).toBe(
      "入力を確かめてください。直すところが3つあります。",
    );
    const name = screen.getByLabelText("名前");
    expect(document.activeElement).toBe(name);
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(
      document.getElementById(name.getAttribute("aria-describedby")!)!
        .textContent,
    ).toBe("名前を入力してください");
    expect(api.contactCalls()).toHaveLength(0);
  });

  it.each([
    [
      "メールアドレス（返信先）",
      "taro@",
      "メールアドレスの形が正しくありません",
    ],
    ["名前", "あ".repeat(101), "名前は100文字以内で入力してください"],
    [
      "件名（なくてもかまいません）",
      "あ".repeat(101),
      "件名は100文字以内で入力してください",
    ],
    ["内容", "あ".repeat(5001), "内容は5000文字以内で入力してください"],
    ["内容", "   ", "内容を入力してください"],
  ])("%s の誤りを、送る前に見つける", (label, value, message) => {
    const api = stubApi(noContent);
    fill({ ...VALID, [label]: value });
    submit();

    expect(screen.getByText(message)).toBeTruthy();
    expect(api.contactCalls()).toHaveLength(0);
  });

  it("絵文字は、API と同じく1文字と数える", async () => {
    stubApi(noContent);
    fill({ ...VALID, 名前: "😀".repeat(100) });
    submit();

    expect(await screen.findByText("送信しました")).toBeTruthy();
  });

  it("直し始めたら、その項目の誤りの表示を消す", () => {
    submit();
    fill({ 名前: "山" });

    expect(screen.queryByText("名前を入力してください")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("2つ");
  });

  it("API が返した項目ごとの誤り（422）を、その欄に出す", async () => {
    stubApi(() =>
      Response.json(
        { message: "x", errors: { email: ["メールアドレスが無効です。"] } },
        { status: 422 },
      ),
    );
    fill(VALID);
    submit();

    expect(await screen.findByText("メールアドレスが無効です。")).toBeTruthy();
    expect(document.activeElement).toBe(
      screen.getByLabelText("メールアドレス（返信先）"),
    );
  });

  it.each([
    [
      "回数の制限（429）",
      () => Response.json({ message: "Too Many Attempts." }, { status: 429 }),
      "短い時間に何度も送信されました",
    ],
    [
      "サーバーの不具合（500）",
      () => Response.json({ message: "Server Error" }, { status: 500 }),
      "送信できませんでした",
    ],
    [
      "通信の失敗",
      () => Promise.reject(new TypeError("Failed to fetch")),
      "送信できませんでした",
    ],
  ])(
    "%s では、日本語の案内とメールの宛先を出し、入力した内容を残す",
    async (_name, response, message) => {
      stubApi(response);
      fill(VALID);
      submit();

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain(message);
      expect(alert.textContent).toContain("contact@takuosblog.com");
      expect((screen.getByLabelText("内容") as HTMLTextAreaElement).value).toBe(
        VALID["内容"],
      );
      expect(
        (screen.getByRole("button", { name: "送信する" }) as HTMLButtonElement)
          .disabled,
      ).toBe(false);
    },
  );

  it("送信中は、もう一度押しても送らない", async () => {
    let finish!: (response: Response) => void;
    const api = stubApi(
      () => new Promise<Response>((resolve) => (finish = resolve)),
    );
    fill(VALID);
    submit();

    const button = screen.getByRole("button", { name: "送信中..." });
    await waitFor(() => expect(api.contactCalls()).toHaveLength(1));
    fireEvent.click(button);
    fireEvent.submit(button.closest("form")!);
    finish(noContent());

    await screen.findByText("送信しました");
    expect(api.contactCalls()).toHaveLength(1);
  });

  it("ハニーポットは人から見えないようにし、値が入っていたらそのまま送る", async () => {
    const api = stubApi(noContent);
    const honeypot = document.querySelector<HTMLInputElement>("#website")!;
    expect(honeypot.closest('[aria-hidden="true"]')!.className).toBe("hidden");
    expect(honeypot.tabIndex).toBe(-1);

    fill(VALID);
    fireEvent.change(honeypot, { target: { value: "https://spam.example" } });
    submit();

    await screen.findByText("送信しました");
    expect(JSON.parse(api.contactCalls()[0][1]!.body as string).website).toBe(
      "https://spam.example",
    );
  });

  it("プライバシーポリシーは、入力した内容が消えないよう新しいタブで開く", () => {
    const link = screen.getByRole("link", { name: "プライバシーポリシー" });

    expect(link.getAttribute("href")).toBe("/privacy");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("canonical を付ける", () => {
    expect(metadata.alternates?.canonical).toBe("/contact");
  });
});
