import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import { getCurrentUser } from "@/app/auth/authClient";
import CommentSection from "@/app/components/comments/CommentSection";
import type { Comment, User } from "@/app/types/models";

vi.mock("@/app/auth/authClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/auth/authClient")>()),
  getCurrentUser: vi.fn(),
  getCsrfToken: vi.fn(async () => "token"),
}));
// vitestではSVGRが効かずSVGがURL文字列になるため、空のコンポーネントに置き換える
vi.mock("@/public/ThreeDots.svg", () => ({ default: () => null }));

const ME: User = {
  id: 2,
  name: "みかん",
  email: "mikan@example.com",
  role: "user",
  email_verified: true,
};
const AUTHOR = { id: 1, name: "TAKUO2000" };

function comment(id: number, overrides: Partial<Comment> = {}): Comment {
  return {
    id,
    parent_id: null,
    body: `コメント${id}`,
    user: { id: 3, name: "さくら" },
    created_at: "2026-12-28T12:04:00.000000Z",
    edited_at: null,
    ...(overrides.parent_id ? {} : { replies: [] }),
    ...overrides,
  };
}

const reply = (
  id: number,
  parentId: number,
  overrides: Partial<Comment> = {},
) => comment(id, { parent_id: parentId, body: `返信${id}`, ...overrides });

type Handler = (body: Record<string, unknown> | null) => {
  status?: number;
  json?: unknown;
};

/** 「メソッド パス」ごとに応答を決める。呼ばれた内容は calls で確かめる */
function stubApi(handlers: Record<string, Handler>) {
  const calls: { key: string; body: Record<string, unknown> | null }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const { pathname, search } = new URL(url);
      const key = `${init?.method ?? "GET"} ${pathname}${search}`;
      const body = init?.body ? JSON.parse(init.body as string) : null;
      calls.push({ key, body });
      const handler = handlers[key];
      if (!handler) throw new Error(`想定していない呼び出し: ${key}`);
      const { status = 200, json } = handler(body);
      return new Response(json === undefined ? null : JSON.stringify(json), {
        status,
      });
    }),
  );
  return calls;
}

const LIST = "GET /api/articles/12/comments";
const POST = "POST /api/articles/12/comments";

const list =
  (
    comments: Comment[],
    total = comments.reduce((n, c) => n + 1 + (c.replies?.length ?? 0), 0),
    next_after: number | null = null,
  ): Handler =>
  () => ({ json: { data: comments, meta: { next_after, total } } });

async function renderSection(user: User | null = ME) {
  vi.mocked(getCurrentUser).mockResolvedValue(user);
  render(<CommentSection articleId={12} articleAuthorId={AUTHOR.id} />);
  await waitFor(() =>
    expect(screen.queryByText("コメントを読み込んでいます...")).toBeNull(),
  );
}

const count = () =>
  screen
    .getByRole("heading", { level: 2 })
    .textContent!.replace("コメント", "");
const click = (name: string | RegExp, index = 0) =>
  fireEvent.click(screen.getAllByRole("button", { name })[index]);
/** 「…」を開いて、その中の操作を選ぶ。owner は「さくらさんのコメント」のように書く */
const choose = (owner: string, action: string) => {
  click(`${owner}の操作`);
  click(action);
};
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeAll(() => {
  // jsdom は dialog の showModal・close を持たない
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

beforeEach(() => {
  vi.mocked(getCurrentUser).mockReset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("コメントの一覧", () => {
  it("コメントと返信を、書いた人・日時（日本時間）・編集済みの印と一緒に出す", async () => {
    stubApi({
      [LIST]: list([
        comment(1, {
          replies: [
            reply(2, 1, { user: AUTHOR, edited_at: "2026-12-29T00:00:00Z" }),
          ],
        }),
        comment(3, { user: null }),
      ]),
    });
    await renderSection();

    expect(count()).toBe("3件");
    const first = screen.getByRole("article", { name: "さくらさんのコメント" });
    expect(first.textContent).toContain("2026.12.28 21:04");
    expect(first.textContent).not.toContain("編集済み");
    expect(first.textContent).not.toContain("筆者");
    const author = screen.getByRole("article", { name: "TAKUO2000さんの返信" });
    expect(author.textContent).toContain("筆者");
    expect(author.textContent).toContain("編集済み");
    expect(
      screen.getByRole("article", { name: "退会したユーザーさんのコメント" }),
    ).toBeTruthy();
  });

  it("本文は HTML として解釈させず、文字のまま出す", async () => {
    const body = "<script>alert(1)</script>\n<b>太字</b>";
    stubApi({ [LIST]: list([comment(1, { body })]) });
    await renderSection();

    const article = screen.getByRole("article");
    expect(article.querySelector("p")!.textContent).toBe(body);
    expect(article.querySelector("b, script")).toBeNull();
  });

  it("続きを読み込んで足す", async () => {
    stubApi({
      [LIST]: list([comment(1)], 3, 1),
      [`${LIST}?after=1`]: list([comment(2, { replies: [reply(3, 2)] })], 3),
    });
    await renderSection();

    click("続きのコメントを見る（あと2件）");

    expect(await screen.findByText("返信3")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /続きのコメント/ })).toBeNull();
  });

  it("0件のときは、そのことを伝える", async () => {
    stubApi({ [LIST]: list([]) });
    await renderSection();

    expect(count()).toBe("0件");
    expect(screen.getByText(/まだコメントはありません/)).toBeTruthy();
  });

  it("読み込めなかったら、もう一度読み込める", async () => {
    let status = 500;
    stubApi({
      [LIST]: () => (status === 500 ? { status } : list([comment(1)])(null)),
    });
    await renderSection();
    expect(screen.getByText("コメントを読み込めませんでした。")).toBeTruthy();

    status = 200;
    click("もう一度読み込む");

    expect(await screen.findByText("コメント1")).toBeTruthy();
  });
});

describe("書き込めない人", () => {
  it("未サインインの人には、元の記事へ戻れるサインインのリンクを出す", async () => {
    stubApi({ [LIST]: list([comment(1)]) });
    await renderSection(null);

    const link = await screen.findByRole("link", { name: "サインイン" });
    expect(link.getAttribute("href")).toBe(
      "/auth/sign-in?next=%2Farticles%2F12%23comments",
    );
    expect(screen.queryByLabelText("コメントを書く")).toBeNull();
    expect(screen.queryByRole("button", { name: /返信/ })).toBeNull();
  });

  it("メールアドレスが未確認の人には、確認への案内を出す", async () => {
    stubApi({ [LIST]: list([comment(1)]) });
    await renderSection({ ...ME, email_verified: false });

    const link = await screen.findByRole("link", {
      name: "メールアドレスを確認する",
    });
    expect(link.getAttribute("href")).toBe("/auth/verify-email");
    expect(screen.queryByRole("button", { name: /返信/ })).toBeNull();
  });
});

describe("投稿", () => {
  it("投稿したコメントを一覧に足し、そこへ移り、入力欄を空にする", async () => {
    const calls = stubApi({
      [LIST]: list([comment(1)]),
      [POST]: () => ({
        status: 201,
        json: { data: comment(9, { user: ME, body: "はじめまして" }) },
      }),
    });
    await renderSection();
    type("コメントを書く", "  はじめまして \n");
    click("投稿する");

    const posted = await screen.findByRole("article", {
      name: "みかんさんのコメント",
    });
    expect(calls.at(-1)!.body).toEqual({
      body: "はじめまして",
      parent_id: null,
    });
    await waitFor(() => expect(document.activeElement).toBe(posted));
    expect(count()).toBe("2件");
    expect(
      (screen.getByLabelText("コメントを書く") as HTMLTextAreaElement).value,
    ).toBe("");
    expect(screen.getByText("コメントを投稿しました。")).toBeTruthy();
  });

  it("続きを出していないときは、間が抜けないように続きも読み込む", async () => {
    stubApi({
      [LIST]: list([comment(1)], 3, 1),
      [POST]: () => ({
        status: 201,
        json: { data: comment(9, { user: ME, body: "最後" }) },
      }),
      [`${LIST}?after=1`]: list([comment(2)], 4, 2),
      [`${LIST}?after=2`]: list([comment(3), comment(9, { body: "最後" })], 4),
    });
    await renderSection();
    type("コメントを書く", "最後");
    click("投稿する");

    await screen.findByText("コメント3");
    expect(
      screen
        .getAllByRole("article")
        .map((a) => a.querySelector("p")!.textContent),
    ).toEqual(["コメント1", "コメント2", "コメント3", "最後"]);
    expect(count()).toBe("4件");
  });

  it("続きが多いときは5ページまで読み込み、残りは「続きのコメントを見る」で読める", async () => {
    // 1ページに1件ずつ、id 1〜10 のコメントがある記事
    const handlers: Record<string, Handler> = {
      [LIST]: list([comment(1)], 10, 1),
      [POST]: () => ({
        status: 201,
        json: { data: comment(99, { user: ME, body: "最後" }) },
      }),
    };
    for (let id = 1; id < 10; id++) {
      handlers[`${LIST}?after=${id}`] = list([comment(id + 1)], 11, id + 1);
    }
    const calls = stubApi(handlers);
    await renderSection();
    type("コメントを書く", "最後");
    click("投稿する");

    const more = await screen.findByRole("button", {
      name: "続きのコメントを見る（あと4件）",
    });
    expect(calls.filter((c) => c.key.includes("?after="))).toHaveLength(5);
    expect(screen.getByText("最後")).toBeTruthy();

    fireEvent.click(more);
    await screen.findByText("コメント7");
    expect(calls.at(-1)!.key).toBe(`${LIST}?after=6`);
    // 投稿したコメントは、あとから読み込んだものより下に並ぶ
    expect(screen.getAllByRole("article").at(-1)!.textContent).toContain(
      "最後",
    );
  });

  it("続きを読み込んでいる間も、次のコメントを書ける", async () => {
    stubApi({
      [LIST]: list([comment(1)], 3, 1),
      [POST]: () => ({
        status: 201,
        json: { data: comment(9, { user: ME, body: "最後" }) },
      }),
    });
    await renderSection();
    // 続きの読み込みだけを、終わらないようにする
    const stubbed = fetch;
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
      url.includes("?after=") ? new Promise(() => {}) : stubbed(url, init),
    );
    type("コメントを書く", "最後");
    click("投稿する");

    const button = await screen.findByRole("button", { name: "投稿する" });
    expect((button as HTMLButtonElement).disabled).toBe(false);
    expect(
      (screen.getByLabelText("コメントを書く") as HTMLTextAreaElement).value,
    ).toBe("");
    expect(
      (
        screen.getByRole("button", {
          name: "読み込んでいます...",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("続きを読み込めなくても、投稿はできたことにする", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stubApi({
      [LIST]: list([comment(1)], 3, 1),
      [POST]: () => ({
        status: 201,
        json: { data: comment(9, { user: ME, body: "最後" }) },
      }),
      [`${LIST}?after=1`]: () => ({ status: 500 }),
    });
    await renderSection();
    type("コメントを書く", "最後");
    click("投稿する");

    expect(await screen.findByText("コメントを投稿しました。")).toBeTruthy();
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(
      await screen.findByRole("button", {
        name: "続きのコメントを見る（あと2件）",
      }),
    ).toBeTruthy();
    warn.mockRestore();
  });

  it("空・1001文字以上は、送らずに誤りを出す。絵文字は1文字と数える", async () => {
    const calls = stubApi({
      [LIST]: list([]),
      [POST]: () => ({ status: 201, json: { data: comment(9) } }),
    });
    await renderSection();

    click("投稿する");
    expect(screen.getByText("内容を入力してください。")).toBeTruthy();
    type("コメントを書く", "あ".repeat(1001));
    click("投稿する");
    expect(screen.getByText("1000文字以内で入力してください。")).toBeTruthy();
    expect(screen.getByText("1001 / 1000")).toBeTruthy();
    expect(calls.filter((c) => c.key === POST)).toHaveLength(0);

    type("コメントを書く", "😀".repeat(1000));
    click("投稿する");
    await waitFor(() =>
      expect(calls.filter((c) => c.key === POST)).toHaveLength(1),
    );
  });

  it.each([
    [429, "短い時間に何度も送信されました"],
    [401, "サインインの期限が切れています"],
    [409, "メールアドレスの確認が済んでいません"],
    [500, "うまく処理できませんでした"],
  ])("%s のときは日本語で伝え、入力した内容を残す", async (status, message) => {
    stubApi({
      [LIST]: list([]),
      [POST]: () => ({ status, json: { message: "English message" } }),
    });
    await renderSection();
    type("コメントを書く", "残る内容");
    click("投稿する");

    expect(await screen.findByText(new RegExp(message))).toBeTruthy();
    expect(screen.queryByText(/English/)).toBeNull();
    expect(
      (screen.getByLabelText("コメントを書く") as HTMLTextAreaElement).value,
    ).toBe("残る内容");
  });
});

describe("返信", () => {
  const thread = comment(1, { replies: [reply(2, 1, { user: AUTHOR })] });

  it("コメントに返信すると、同じ段の最後に足す", async () => {
    const calls = stubApi({
      [LIST]: list([thread]),
      [POST]: () => ({
        status: 201,
        json: { data: reply(9, 1, { user: ME, body: "どうも" }) },
      }),
    });
    await renderSection();
    choose("さくらさんのコメント", "さくらさんに返信");

    const textarea = screen.getByLabelText("さくらさんへの返信");
    expect((textarea as HTMLTextAreaElement).value).toBe("");
    expect(document.activeElement).toBe(textarea);
    type("さくらさんへの返信", "どうも");
    click("返信する");

    expect(await screen.findByText("どうも")).toBeTruthy();
    expect(calls.at(-1)!.body).toEqual({ body: "どうも", parent_id: 1 });
    expect(screen.queryByLabelText("さくらさんへの返信")).toBeNull();
    expect(count()).toBe("3件");
  });

  it("返信への返信には、名前を入れておく", async () => {
    stubApi({ [LIST]: list([thread]) });
    await renderSection();
    choose("TAKUO2000さんの返信", "TAKUO2000さんに返信");

    expect(
      (screen.getByLabelText("TAKUO2000さんへの返信") as HTMLTextAreaElement)
        .value,
    ).toBe("@TAKUO2000 ");
  });

  it("書きかけの返信は、ほかの返信ボタンを押しても消えない", async () => {
    stubApi({ [LIST]: list([thread]) });
    await renderSection();
    choose("さくらさんのコメント", "さくらさんに返信");
    // まだ何も書いていなければ、返信先を変える
    choose("TAKUO2000さんの返信", "TAKUO2000さんに返信");
    type("TAKUO2000さんへの返信", "@TAKUO2000 書きかけ");
    choose("さくらさんのコメント", "さくらさんに返信");

    const textarea = screen.getByLabelText("TAKUO2000さんへの返信");
    expect((textarea as HTMLTextAreaElement).value).toBe("@TAKUO2000 書きかけ");
    expect(document.activeElement).toBe(textarea);
  });

  it("返信先が先に消されていたら、そのことを伝える", async () => {
    stubApi({
      [LIST]: list([thread]),
      [POST]: () => ({
        status: 422,
        json: { message: "x", errors: { parent_id: ["x"] } },
      }),
    });
    await renderSection();
    choose("さくらさんのコメント", "さくらさんに返信");
    type("さくらさんへの返信", "a");
    click("返信する");

    expect(
      await screen.findByText("返信先のコメントは、すでに削除されています。"),
    ).toBeTruthy();
  });
});

describe("編集と削除", () => {
  const mine = comment(1, { user: ME, replies: [reply(2, 1)] });

  /** 「…」を開いたときに並ぶ操作の文字 */
  const actionsOf = (owner: string) => {
    const toggle = screen.getByRole("button", { name: `${owner}の操作` });
    fireEvent.click(toggle);
    const texts = within(toggle.parentElement!)
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    fireEvent.click(toggle);
    return texts;
  };

  it("操作は「…」に畳んでおき、編集と削除は自分のコメントにだけ出す", async () => {
    stubApi({ [LIST]: list([mine]) });
    await renderSection();

    expect(
      screen.queryByRole("button", { name: "このコメントを編集" }),
    ).toBeNull();
    expect(actionsOf("みかんさんのコメント")).toEqual(["返信", "編集", "削除"]);
    expect(actionsOf("さくらさんの返信")).toEqual(["返信"]);
  });

  it("管理者は、他人のコメントを削除できるが、編集はできない", async () => {
    stubApi({ [LIST]: list([mine]) });
    await renderSection({ ...ME, id: 1, role: "admin" });

    expect(actionsOf("みかんさんのコメント")).toEqual(["返信", "削除"]);
    expect(actionsOf("さくらさんの返信")).toEqual(["返信", "削除"]);
  });

  it("「…」は、外側を押す・Esc・フォーカスの移動で閉じる", async () => {
    stubApi({ [LIST]: list([mine]) });
    await renderSection();
    const toggle = screen.getByRole("button", {
      name: "みかんさんのコメントの操作",
    });
    const isOpen = () => toggle.getAttribute("aria-expanded") === "true";

    fireEvent.click(toggle);
    expect(isOpen()).toBe(true);
    fireEvent.pointerDown(screen.getByText("コメント1"));
    expect(isOpen()).toBe(false);

    fireEvent.click(toggle);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(toggle);

    fireEvent.click(toggle);
    fireEvent.focusIn(screen.getByLabelText("コメントを書く"));
    expect(isOpen()).toBe(false);
  });

  it("編集すると、内容が変わり「編集済み」が付く。返信は残る", async () => {
    const calls = stubApi({
      [LIST]: list([mine]),
      "PATCH /api/comments/1": () => ({
        json: {
          data: {
            ...mine,
            body: "直した",
            edited_at: "2026-12-31T00:00:00Z",
            replies: [],
          },
        },
      }),
    });
    await renderSection();
    choose("みかんさんのコメント", "このコメントを編集");
    expect(
      (screen.getByLabelText("コメントを編集") as HTMLTextAreaElement).value,
    ).toBe("コメント1");
    type("コメントを編集", "直した");
    click("保存する");

    const article = await screen.findByRole("article", {
      name: "みかんさんのコメント",
    });
    await waitFor(() => expect(article.textContent).toContain("直した"));
    expect(article.textContent).toContain("編集済み");
    expect(calls.at(-1)!.body).toEqual({ body: "直した" });
    expect(screen.getByText("返信2")).toBeTruthy();
  });

  it("編集をやめると、元の内容に戻る", async () => {
    stubApi({ [LIST]: list([mine]) });
    await renderSection();
    choose("みかんさんのコメント", "このコメントを編集");
    type("コメントを編集", "途中");
    click("キャンセル");

    expect(
      within(
        screen.getByRole("list", { name: /返信/ }).parentElement!,
      ).getByText("コメント1"),
    ).toBeTruthy();
  });

  it("返信の付いたコメントは、返信も消えることを伝えてから、まとめて消す", async () => {
    const calls = stubApi({
      [LIST]: list([mine, comment(3)]),
      "DELETE /api/comments/1": () => ({ status: 204 }),
    });
    await renderSection();
    choose("みかんさんのコメント", "このコメントを削除");

    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("コメントを削除しますか？");
    expect(dialog.textContent).toContain("返信1件も、一緒に消えます");
    expect(calls).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole("button", { name: "削除する" }));

    await waitFor(() => expect(count()).toBe("1件"));
    expect(screen.queryByText("返信2")).toBeNull();
    expect(screen.getByText("コメント3")).toBeTruthy();
  });

  it("返信を消すときは、返信も消える注意は出さず、元のコメントは残す", async () => {
    stubApi({
      [LIST]: list([comment(1, { replies: [reply(2, 1, { user: ME })] })]),
      "DELETE /api/comments/2": () => ({ status: 204 }),
    });
    await renderSection();
    choose("みかんさんの返信", "このコメントを削除");

    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("返信を削除しますか？");
    expect(dialog.textContent).not.toContain("一緒に消えます");
    fireEvent.click(within(dialog).getByRole("button", { name: "削除する" }));

    await waitFor(() => expect(count()).toBe("1件"));
    expect(screen.getByText("コメント1")).toBeTruthy();
  });

  it("すでに消されていたら（404）消えたことにし、ほかの失敗では残して伝える", async () => {
    let status = 500;
    stubApi({
      [LIST]: list([mine]),
      "DELETE /api/comments/1": () => ({ status, json: {} }),
    });
    await renderSection();
    const remove = () => {
      choose("みかんさんのコメント", "このコメントを削除");
      fireEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: "削除する",
        }),
      );
    };

    remove();
    expect(await screen.findByText(/うまく処理できませんでした/)).toBeTruthy();
    expect(count()).toBe("2件");

    status = 404;
    remove();
    await waitFor(() => expect(count()).toBe("0件"));
  });
});
