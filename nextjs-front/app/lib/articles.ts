import { notFound } from "next/navigation";

import { getApiBaseUrl } from "@/app/lib/apiBaseUrl";
import type {
  ArticleDetail,
  ArticleIndexResponse,
  ArticleSummary,
} from "@/app/types/models";

export type SortOrder = "latest" | "popular";

/**
 * 記事一覧のキャッシュに付けるタグ。記事が公開・更新・削除されると、
 * APIから app/api/revalidate が呼ばれ、このタグのキャッシュを捨てる
 */
export const ARTICLES_CACHE_TAG = "articles";

/**
 * 記事一覧のキャッシュを時間で作り直す間隔（秒）。
 * いいねでは再検証を呼ばないため、人気順やいいね数はこの間隔で追いつく
 */
const ARTICLES_REVALIDATE_SECONDS = 3600;

/** 全件を取るときの1ページの件数。APIが受け付ける上限（IndexArticleRequestのper_page） */
const ARTICLES_MAX_PER_PAGE = 100;

/** 記事一覧（/articles）の1ページに並べる件数 */
export const ARTICLES_PER_PAGE = 15;

/** クエリ文字列など外から来た値をsortに落とす。未知の値は既定のlatestにする */
export function toSortOrder(value: string | string[] | undefined): SortOrder {
  return value === "popular" ? "popular" : "latest";
}

/**
 * クエリ文字列の page をページ番号に落とす。指定が無ければ1ページ目。
 *
 * 1以上の整数として読めない値（abc、0、-1、1.5、02、?page=1&page=2）は null を返す。
 * 呼ぶ側で404にする。1ページ目に寄せると、同じ内容が別のURLでも出てしまう。
 */
export function toPageNumber(
  value: string | string[] | undefined,
): number | null {
  if (value === undefined) return 1;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;

  const page = Number(value);
  // 桁が多すぎる値は、APIの検証（integer）で弾かれてエラー画面になるので、ここで止める
  return Number.isSafeInteger(page) ? page : null;
}

/**
 * 記事一覧のURLを作る。既定の値（新着順・1ページ目）はクエリに付けない。
 * 同じ内容のページが、クエリの有無で別のURLにならないようにする。
 */
export function toArticlesHref({
  sort = "latest",
  page = 1,
}: {
  sort?: SortOrder;
  page?: number;
}): string {
  const params = new URLSearchParams();
  if (sort !== "latest") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));

  const query = params.toString();
  return query === "" ? "/articles" : `/articles?${query}`;
}

/**
 * 公開記事の一覧を取得する。
 *
 * サーバーコンポーネントからの利用を想定している。結果はNext.jsのデータキャッシュに載せ、
 * 記事の変更時（タグによる再検証）と一定時間ごとに取り直す。
 */
export async function fetchArticles({
  sort,
  perPage,
  page,
}: {
  sort: SortOrder;
  perPage?: number;
  page?: number;
}): Promise<ArticleIndexResponse> {
  const params = new URLSearchParams({ sort });
  if (perPage !== undefined) {
    params.set("per_page", String(perPage));
  }
  if (page !== undefined) {
    params.set("page", String(page));
  }

  const res = await fetch(`${getApiBaseUrl()}/api/articles?${params}`, {
    headers: { Accept: "application/json" },
    next: {
      tags: [ARTICLES_CACHE_TAG],
      revalidate: ARTICLES_REVALIDATE_SECONDS,
    },
  });

  if (!res.ok) {
    throw new Error(`記事一覧の取得に失敗しました。(status: ${res.status})`);
  }

  return res.json();
}

/** 公開記事をすべて取得する（サイトマップ用）。APIのページを最後までたどる */
export async function fetchAllArticles(): Promise<ArticleSummary[]> {
  const articles: ArticleSummary[] = [];

  for (let page = 1, lastPage = 1; page <= lastPage; page++) {
    const res = await fetchArticles({
      sort: "latest",
      perPage: ARTICLES_MAX_PER_PAGE,
      page,
    });
    articles.push(...res.data);
    lastPage = res.meta.last_page;
  }

  return articles;
}

/**
 * 公開記事を1件取得する。
 *
 * 記事ページの本体とgenerateMetadataの両方から呼ぶ。同じURL・オプションのfetchは
 * 1回の表示の中で結果が共有されるため、APIへのリクエストは1回で済む。
 * 存在しない記事や下書き（APIが404を返す）はエラー画面ではなく404にする。
 */
export async function fetchArticle(id: string): Promise<ArticleDetail> {
  // idはURLから来る値。「../tags」のような値をそのままパスに入れるとAPIの別の口を呼べてしまうので、
  // 数字だけを通す（APIも数字以外は404にしている）
  if (!/^\d+$/.test(id)) {
    notFound();
  }

  const res = await fetch(`${getApiBaseUrl()}/api/articles/${id}`, {
    headers: { Accept: "application/json" },
  });

  if (res.status === 404) {
    notFound();
  }
  if (!res.ok) {
    throw new Error(`記事の取得に失敗しました。(status: ${res.status})`);
  }
  return (await res.json()).data;
}
