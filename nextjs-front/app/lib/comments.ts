"use client";

import {
  API_BASE_URL,
  getApiErrorMessage,
  getCsrfToken,
} from "@/app/auth/authClient";
import type { Comment } from "@/app/types/models";

/**
 * 記事のコメントのAPI。
 *
 * 記事のページのキャッシュに含めると、新しいコメントがすぐに出ないので、ブラウザから取りに行く。
 * 読むのはログイン不要。書くのは、Cookieのセッションで認証する
 */

/** 本文の上限。API（laravel-back の HasCommentValidationRules）と合わせる */
export const COMMENT_MAX_LENGTH = 1000;

/** 絵文字なども1文字と数える（APIの数え方に合わせる） */
export function countCharacters(text: string): number {
  return [...text].length;
}

export interface CommentPage {
  comments: Comment[];
  /** 続きを取るときに after に渡す値。続きが無ければ null */
  nextAfter: number | null;
  /** 記事に付いたコメントの数。返信も含む */
  total: number;
}

export async function fetchComments(
  articleId: number,
  after?: number,
): Promise<CommentPage> {
  const query = after === undefined ? "" : `?after=${after}`;
  const response = await fetch(
    `${API_BASE_URL}/api/articles/${articleId}/comments${query}`,
    { headers: { Accept: "application/json" } },
  );
  if (!response.ok) throw new Error("コメントを読み込めませんでした。");

  const { data, meta } = await response.json();
  return { comments: data, nextAfter: meta.next_after, total: meta.total };
}

/** parentId を渡すと、そのコメントへの返信になる */
export async function postComment(
  articleId: number,
  body: string,
  parentId: number | null = null,
): Promise<Comment> {
  const response = await send("POST", `/api/articles/${articleId}/comments`, {
    body,
    parent_id: parentId,
  });
  return (await response.json()).data;
}

export async function updateComment(
  commentId: number,
  body: string,
): Promise<Comment> {
  const response = await send("PATCH", `/api/comments/${commentId}`, { body });
  return (await response.json()).data;
}

export async function deleteComment(commentId: number): Promise<void> {
  await send("DELETE", `/api/comments/${commentId}`);
}

/** 書き込みの API を呼ぶ。失敗したら、画面にそのまま出せる日本語の文でエラーにする */
async function send(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  payload?: object,
): Promise<Response> {
  const failedMessage =
    "通信に失敗しました。通信の状態を確かめて、もう一度お試しください。";

  let response: Response;
  try {
    const xsrfToken = await getCsrfToken();
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: "include",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "X-XSRF-TOKEN": xsrfToken,
      },
      body: payload && JSON.stringify(payload),
    });
  } catch {
    throw new Error(failedMessage);
  }

  // ほかのタブなどで先に消されていても、消えた結果は同じなので成功にする
  if (response.ok || (method === "DELETE" && response.status === 404)) {
    return response;
  }

  const responseBody = await response.json().catch(() => null);
  throw new Error(
    errorMessage(response.status, responseBody) ??
      getApiErrorMessage(response.status, responseBody, failedMessage),
  );
}

/** API の英語の文をそのまま出さないよう、コメントに合わせた文に置き換えるもの */
function errorMessage(
  status: number,
  responseBody: { errors?: Record<string, string[]> } | null,
): string | null {
  if (status === 401) {
    return "サインインの期限が切れています。内容を控えてから、サインインし直してください。";
  }
  if (status === 409) return "メールアドレスの確認が済んでいません。";
  if (status === 403) return "このコメントは変更できません。";
  if (status === 404) return "コメントか記事が、すでに削除されています。";
  if (status === 422 && responseBody?.errors?.parent_id) {
    return "返信先のコメントは、すでに削除されています。";
  }
  if (status >= 500) {
    return "うまく処理できませんでした。時間をおいてもう一度お試しください。";
  }
  return null;
}
