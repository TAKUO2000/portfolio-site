import type { MetadataRoute } from "next";

import { fetchAllArticles } from "@/app/lib/articles";
import { getSiteUrl } from "@/app/lib/site";

/**
 * トップ・記事一覧・Works・About・Contact・プライバシーポリシー・利用規約・公開している記事を載せる。
 *
 * 記事はfetchArticlesと同じタグ付きのキャッシュで取るので、記事の公開・更新・削除
 * （app/api/revalidate）と一定時間ごとに作り直される。
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const articles = await fetchAllArticles();

  // トップと記事一覧は、いちばん新しく変わった記事の日時を最終更新日にする（ISO 8601のUTCなので文字列で比べられる）
  const latestModified = articles
    .map((article) => article.updated_at)
    .sort()
    .at(-1);

  return [
    { url: siteUrl, lastModified: latestModified },
    { url: `${siteUrl}/articles`, lastModified: latestModified },
    // 中身はコードに書いていて、更新日を持たないので、最終更新日は付けない
    { url: `${siteUrl}/works` },
    { url: `${siteUrl}/about` },
    { url: `${siteUrl}/contact` },
    { url: `${siteUrl}/privacy` },
    { url: `${siteUrl}/terms` },
    ...articles.map((article) => ({
      url: `${siteUrl}/articles/${article.id}`,
      lastModified: article.updated_at,
    })),
  ];
}
