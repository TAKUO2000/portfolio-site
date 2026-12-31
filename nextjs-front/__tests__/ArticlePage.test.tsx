import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

import ArticlePage from "@/app/articles/[id]/page";
import type { ArticleDetail } from "@/app/types/models";

const ARTICLE: ArticleDetail = {
  id: 12,
  title: "記事のタイトル",
  summary: "記事の概要",
  body: "本文",
  published_at: "2026-11-01T00:00:00+09:00",
  updated_at: "2026-11-02T00:00:00+09:00",
  user: { id: 1, name: "TAKUO2000" },
  category: { id: 1, name: "技術" },
  tags: [],
  like_count: 0,
  images: [],
};

vi.mock("@/app/lib/articles", () => ({
  fetchArticle: vi.fn(async () => ARTICLE),
}));
// 構造化データだけを確かめるので、本文・目次・コメント・ヘッダー・フッターは描かない
vi.mock("react-markdown", () => ({ default: () => null }));
vi.mock("@/app/components/ui/ArticleSidebar", () => ({ default: () => null }));
vi.mock("@/app/components/comments/CommentSection", () => ({
  default: () => null,
}));
vi.mock("@/app/components/Header", () => ({ default: () => null }));
vi.mock("@/app/components/Footer", () => ({ default: () => null }));
// vitestではSVGRが効かずSVGがURL文字列になるため、空のコンポーネントに置き換える
vi.mock("@/public/Code.svg", () => ({ default: () => null }));
vi.mock("@/public/Controller.svg", () => ({ default: () => null }));
vi.mock("@/public/Necktie.svg", () => ({ default: () => null }));
vi.mock("@/public/ThreeDots.svg", () => ({ default: () => null }));

beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://takuosblog.com");
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

/** 記事のページに並ぶ構造化データ（BlogPosting と BreadcrumbList）のうち、指定した型のものを返す */
async function renderArticleJsonLd(type: string) {
  const page = await ArticlePage({ params: Promise.resolve({ id: "12" }) });
  const { container } = render(page);
  const scripts = container.querySelectorAll(
    'script[type="application/ld+json"]',
  );
  const all = [...scripts].map((script) => JSON.parse(script.innerHTML));
  return all.find((data) => data["@type"] === type);
}

describe("記事のページの構造化データ", () => {
  // 記事を書けるのは管理者（サイトの運営者）だけなので、著者の紹介は About のページにする
  it("著者は、記事のユーザー名と About のページで伝える", async () => {
    const data = await renderArticleJsonLd("BlogPosting");

    expect(data.author).toEqual({
      "@type": "Person",
      name: "TAKUO2000",
      url: "https://takuosblog.com/about",
    });
  });

  it("パンくずリストは、トップ > 記事一覧 > 記事のタイトル の順で、最後は記事の canonical にする", async () => {
    const data = await renderArticleJsonLd("BreadcrumbList");

    expect(
      data.itemListElement.map((item: { name: string; item: string }) => [
        item.name,
        item.item,
      ]),
    ).toEqual([
      ["トップ", "https://takuosblog.com"],
      ["記事一覧", "https://takuosblog.com/articles"],
      ["記事のタイトル", "https://takuosblog.com/articles/12"],
    ]);
  });
});
