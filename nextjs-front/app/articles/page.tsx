import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Header from "../components/Header";
import Footer from "../components/Footer";
import ArticleSortSwitch from "../components/ArticleSortSwitch";
import { VerticalArticleCard } from "../components/ArticleCard";
import { SITE_DATA } from "@/app/constants/siteData";
import Pagination from "../components/ui/Pagination";
import {
  ARTICLES_PER_PAGE,
  fetchArticles,
  toArticlesHref,
  toPageNumber,
  toSortOrder,
} from "@/app/lib/articles";

type ArticlesListPageProps = {
  searchParams: Promise<{ sort?: string | string[]; page?: string | string[] }>;
};

export async function generateMetadata({
  searchParams,
}: ArticlesListPageProps): Promise<Metadata> {
  const page = toPageNumber((await searchParams).page);

  // ページとして読めない値は、本体が404にする。正のURLは無いので canonical を付けない
  if (page === null) {
    return { title: "記事一覧" };
  }

  return {
    // 2ページ目以降は、検索結果に同じ title が並ばないようにページを添える
    title: page === 1 ? "記事一覧" : `記事一覧（${page}ページ目）`,
    // ページごとに載っている記事が違うので、正のURLもページごとにする（1ページ目は ?page=1 を付けない）。
    // 並び順（?sort=）は入れない。並べ方が違うだけで、すべてのページを合わせれば載る記事は同じなので、
    // 新着順のページを正とする
    alternates: { canonical: toArticlesHref({ page }) },
  };
}

export default async function ArticlesListPage({
  searchParams,
}: ArticlesListPageProps) {
  const { sort, page } = await searchParams;
  const currentSort = toSortOrder(sort);
  const currentPage = toPageNumber(page);

  if (currentPage === null) {
    notFound();
  }

  const { data: articles, meta } = await fetchArticles({
    sort: currentSort,
    perPage: ARTICLES_PER_PAGE,
    page: currentPage,
  });

  // 最後のページより先（?page=999）は404にする。記事が1件も無いときも last_page は1なので、1ページ目は通る
  if (currentPage > meta.last_page) {
    notFound();
  }

  return (
    <>
      <Header />
      <main className="mx-auto h-auto w-full max-w-5xl px-5 pt-8 pb-16 sm:px-4 sm:pb-18">
        <div className="mb-9 flex flex-col gap-4.5 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3">
            <h1 className="font-pixel text-3xl leading-tight font-bold">
              Articles
            </h1>
            <p className="text-sm text-gray-700 md:text-base">
              {SITE_DATA.articles.lead}
            </p>
          </div>
          <ArticleSortSwitch current={currentSort} />
        </div>

        {/* カードの枠と影は外側にはみ出す（右と下は 8px）ので、その分より広く間を空ける */}
        <div className="grid gap-x-7 gap-y-7.5 px-1 sm:grid-cols-2 sm:gap-y-8 sm:px-0 lg:grid-cols-3">
          {articles.map((article, index) => (
            <VerticalArticleCard
              key={article.id}
              title={article.title}
              author={article.user.name}
              summary={article.summary}
              image={article.header_image}
              href={`/articles/${article.id}`}
              category={article.category}
              tags={article.tags}
              publishedAt={article.published_at}
              likeCount={article.like_count}
              priority={index < 3}
            />
          ))}
        </div>

        {/* 1ページに収まるときは出さない */}
        {meta.last_page > 1 && (
          <div className="mt-10 sm:mt-12">
            <Pagination
              currentPage={currentPage}
              lastPage={meta.last_page}
              hrefFor={(target) =>
                toArticlesHref({ sort: currentSort, page: target })
              }
            />
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
