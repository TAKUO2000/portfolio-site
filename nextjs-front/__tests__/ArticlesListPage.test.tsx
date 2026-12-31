import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import ArticlesListPage, { generateMetadata } from "@/app/articles/page";
import type { ArticleIndexResponse } from "@/app/types/models";

const { fetchArticles, notFound } = vi.hoisted(() => ({
  fetchArticles: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
}));

vi.mock("next/navigation", () => ({ notFound }));
// URLの組み立てとページ番号の読み取りは本物を使い、APIの呼び出しだけ差し替える
vi.mock("@/app/lib/articles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/articles")>()),
  fetchArticles,
}));
// ページ送りだけを確かめるので、ヘッダー・フッター・カードは描かない
vi.mock("@/app/components/Header", () => ({ default: () => null }));
vi.mock("@/app/components/Footer", () => ({ default: () => null }));
vi.mock("@/app/components/ArticleCard", () => ({
  VerticalArticleCard: () => null,
}));

afterEach(() => {
  cleanup();
  fetchArticles.mockReset();
  notFound.mockClear();
});

/** APIが返す一覧。記事の中身は見ないので空にする */
function respondWith(currentPage: number, lastPage: number) {
  const response: ArticleIndexResponse = {
    data: [],
    links: { first: "", last: "", prev: null, next: null },
    meta: {
      current_page: currentPage,
      last_page: lastPage,
      per_page: 15,
      total: 15 * lastPage,
    },
  };
  fetchArticles.mockResolvedValue(response);
}

async function renderPage(query: { sort?: string; page?: string }) {
  render(await ArticlesListPage({ searchParams: Promise.resolve(query) }));
}

function pageLinkHrefs() {
  const nav = screen.getByRole("navigation", { name: "ページ送り" });
  return [...nav.querySelectorAll("a")].map((link) =>
    link.getAttribute("href"),
  );
}

describe("記事一覧のページ送り", () => {
  it("指定が無ければ、1ページ目を15件で取得する", async () => {
    respondWith(1, 3);

    await renderPage({});

    expect(fetchArticles).toHaveBeenCalledWith({
      sort: "latest",
      perPage: 15,
      page: 1,
    });
  });

  it("?page= のページを、並び順と合わせて取得する", async () => {
    respondWith(2, 3);

    await renderPage({ sort: "popular", page: "2" });

    expect(fetchArticles).toHaveBeenCalledWith({
      sort: "popular",
      perPage: 15,
      page: 2,
    });
  });

  it("ページ送りのリンクは、1ページ目に ?page=1 を付けない", async () => {
    respondWith(2, 3);

    await renderPage({ page: "2" });

    // 前へ・1・2・3・次へ
    expect(pageLinkHrefs()).toEqual([
      "/articles",
      "/articles",
      "/articles?page=2",
      "/articles?page=3",
      "/articles?page=3",
    ]);
  });

  it("ページ送りのリンクに、今の並び順を引き継ぐ", async () => {
    respondWith(1, 2);

    await renderPage({ sort: "popular" });

    // 1・2・次へ
    expect(pageLinkHrefs()).toEqual([
      "/articles?sort=popular",
      "/articles?sort=popular&page=2",
      "/articles?sort=popular&page=2",
    ]);
  });

  it("1ページに収まるときは、ページ送りを出さない", async () => {
    respondWith(1, 1);

    await renderPage({});

    expect(screen.queryByRole("navigation", { name: "ページ送り" })).toBeNull();
  });

  it.each([["abc"], ["0"], ["-1"]])(
    "ページとして読めない値（?page=%s）は、APIを呼ばずに404にする",
    async (page) => {
      await expect(renderPage({ page })).rejects.toThrow();

      expect(notFound).toHaveBeenCalled();
      expect(fetchArticles).not.toHaveBeenCalled();
    },
  );

  it("最後のページより先は404にする", async () => {
    respondWith(999, 3);

    await expect(renderPage({ page: "999" })).rejects.toThrow();

    expect(notFound).toHaveBeenCalled();
  });
});

describe("記事一覧の metadata", () => {
  async function metadataFor(query: { sort?: string; page?: string }) {
    return generateMetadata({ searchParams: Promise.resolve(query) });
  }

  it("1ページ目は、title にページを付けず、canonical を /articles にする", async () => {
    expect(await metadataFor({})).toEqual({
      title: "記事一覧",
      alternates: { canonical: "/articles" },
    });
    // ?page=1 を付けて開いても、正のURLは /articles
    expect((await metadataFor({ page: "1" })).alternates?.canonical).toBe(
      "/articles",
    );
  });

  // 1ページ目を正にすると、2ページ目以降にしか載っていない記事へのリンクが評価されにくい
  it("2ページ目以降は、title にページを添え、canonical をそのページにする", async () => {
    expect(await metadataFor({ page: "2" })).toEqual({
      title: "記事一覧（2ページ目）",
      alternates: { canonical: "/articles?page=2" },
    });
  });

  it("canonical に並び順は入れない", async () => {
    const metadata = await metadataFor({ sort: "popular", page: "2" });

    expect(metadata.alternates?.canonical).toBe("/articles?page=2");
  });

  it("ページとして読めない値のときは、canonical を付けない", async () => {
    expect(await metadataFor({ page: "abc" })).toEqual({ title: "記事一覧" });
  });

  it("2ページ目以降も noindex にしない", async () => {
    expect((await metadataFor({ page: "2" })).robots).toBeUndefined();
  });
});
