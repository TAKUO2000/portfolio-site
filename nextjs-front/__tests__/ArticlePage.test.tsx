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
// 構造化データだけを確かめるので、本文・目次・ヘッダー・フッターは描かない
vi.mock("react-markdown", () => ({ default: () => null }));
vi.mock("@/app/components/ui/ArticleSidebar", () => ({ default: () => null }));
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

async function renderArticleJsonLd() {
  const page = await ArticlePage({ params: Promise.resolve({ id: "12" }) });
  const { container } = render(page);
  const script = container.querySelector('script[type="application/ld+json"]');
  return JSON.parse(script!.innerHTML);
}

describe("記事のページの構造化データ", () => {
  // 記事を書けるのは管理者（サイトの運営者）だけなので、著者の紹介は About のページにする
  it("著者は、記事のユーザー名と About のページで伝える", async () => {
    const data = await renderArticleJsonLd();

    expect(data.author).toEqual({
      "@type": "Person",
      name: "TAKUO2000",
      url: "https://takuosblog.com/about",
    });
  });
});
