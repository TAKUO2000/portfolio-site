import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fetchArticle,
  fetchArticles,
  toArticlesHref,
  toPageNumber,
} from "@/app/lib/articles";

const { notFound } = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
}));
vi.mock("next/navigation", () => ({ notFound }));

afterEach(() => {
  vi.unstubAllGlobals();
  notFound.mockClear();
});

describe("fetchArticles", () => {
  it("記事の変更時に捨てられるよう、タグと時間による作り直しを付けて取得する", async () => {
    const fetchMock = vi.fn<
      (url: string, init: RequestInit) => Promise<Response>
    >(async () => new Response(JSON.stringify({ data: [] })));
    vi.stubGlobal("fetch", fetchMock);

    await fetchArticles({ sort: "latest", perPage: 1 });

    // app/api/revalidate が捨てるタグと揃っていないと、記事を公開してもトップが変わらない
    expect(fetchMock.mock.calls[0][1].next).toEqual({
      tags: ["articles"],
      revalidate: 3600,
    });
  });
});

describe("fetchArticle", () => {
  it("記事を返す", async () => {
    const article = { id: 1, title: "記事のタイトル" };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ data: article }))),
    );

    await expect(fetchArticle("1")).resolves.toEqual(article);
  });

  it("存在しない記事や下書き（404）は、エラー画面ではなく404にする", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 404 })),
    );

    await expect(fetchArticle("999")).rejects.toThrow(
      "NEXT_HTTP_ERROR_FALLBACK;404",
    );
    expect(notFound).toHaveBeenCalled();
  });

  it.each(["../tags", "..%2Ftags", "1/../../tags", "abc", ""])(
    "数字でないid（%s）はAPIを呼ばずに404にする",
    async (id) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      await expect(fetchArticle(id)).rejects.toThrow(
        "NEXT_HTTP_ERROR_FALLBACK;404",
      );
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("APIの障害（5xx）は404にせず、エラーにする", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 500 })),
    );

    await expect(fetchArticle("1")).rejects.toThrow("(status: 500)");
    expect(notFound).not.toHaveBeenCalled();
  });
});

describe("toPageNumber", () => {
  it("指定が無ければ1ページ目にする", () => {
    expect(toPageNumber(undefined)).toBe(1);
  });

  it("1以上の整数はそのページにする", () => {
    expect(toPageNumber("1")).toBe(1);
    expect(toPageNumber("12")).toBe(12);
  });

  it.each([
    ["abc"],
    [""],
    ["0"],
    ["-1"],
    ["1.5"],
    ["02"],
    ["2abc"],
    [" 2"],
    // APIの検証（integer）を通らない大きさ
    ["99999999999999999999"],
  ])("ページとして読めない値（%j）は null にする", (value) => {
    expect(toPageNumber(value)).toBeNull();
  });

  it("page が2つ以上付いているときは null にする", () => {
    expect(toPageNumber(["1", "2"])).toBeNull();
  });
});

describe("toArticlesHref", () => {
  it("既定の値（新着順・1ページ目）はクエリに付けない", () => {
    expect(toArticlesHref({})).toBe("/articles");
    expect(toArticlesHref({ sort: "latest", page: 1 })).toBe("/articles");
  });

  it("並び順とページを付ける", () => {
    expect(toArticlesHref({ sort: "popular" })).toBe("/articles?sort=popular");
    expect(toArticlesHref({ page: 2 })).toBe("/articles?page=2");
    expect(toArticlesHref({ sort: "popular", page: 3 })).toBe(
      "/articles?sort=popular&page=3",
    );
  });
});
