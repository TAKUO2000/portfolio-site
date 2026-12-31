"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { getCurrentUser } from "@/app/auth/authClient";
import CommentForm from "@/app/components/comments/CommentForm";
import CommentThread, {
  commentElementId,
} from "@/app/components/comments/CommentThread";
import ConfirmDeleteModal from "@/app/components/ui/ConfirmDeleteModal";
import Toast, { nextNotice, type ToastNotice } from "@/app/components/ui/Toast";
import WindowTitleBar from "@/app/components/ui/WindowTitleBar";
import {
  type CommentPage,
  deleteComment,
  fetchComments,
  postComment,
  updateComment,
} from "@/app/lib/comments";
import { signInHref } from "@/app/lib/returnPath";
import type { Comment, User } from "@/app/types/models";

const WHITE_BUTTON =
  "pixel-border-2 pixel-press-sm flex min-h-11 max-w-full cursor-pointer items-center bg-white px-4 py-2 text-sm text-gray-700 md:px-5 [--pixel-c:var(--color-gray-300)] disabled:cursor-not-allowed disabled:opacity-50";
const BLACK_LINK =
  "pixel-card pixel-press flex h-11 items-center bg-neutral-950 px-5 text-sm whitespace-nowrap text-white [--pixel-c:var(--color-neutral-950)]";

/** 投稿したあとに、続きを自動で読み込むページ数の上限（1ページ20件） */
const MAX_PAGES_AFTER_POST = 5;

/** 同じコメントが重ならないようにまとめ、古い順（id の順）に並べる */
function mergeComments(current: Comment[], incoming: Comment[]): Comment[] {
  const byId = new Map([...current, ...incoming].map((c) => [c.id, c]));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

/** 返信も含めた数 */
function countAll(comments: Comment[]): number {
  return comments.reduce((sum, c) => sum + 1 + (c.replies?.length ?? 0), 0);
}

interface CommentSectionProps {
  articleId: number;
  articleAuthorId: number;
}

/** 記事の下のコメント欄。読むのはだれでも、書くのはメールアドレスを確認したユーザーだけ */
export default function CommentSection({
  articleId,
  articleAuthorId,
}: CommentSectionProps) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [page, setPage] = useState<CommentPage>({
    comments: [],
    nextAfter: null,
    total: 0,
  });
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  // undefined は確かめている途中、null は未サインイン
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<Comment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  // 書き込んだあとに移る要素の id。描き終わってから移る
  const [focusId, setFocusId] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(
    () =>
      fetchComments(articleId).then(
        (firstPage) => {
          setPage(firstPage);
          setStatus("ready");
        },
        () => setStatus("error"),
      ),
    [articleId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let isActive = true;
    getCurrentUser().then((currentUser) => {
      if (isActive) setUser(currentUser);
    });
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (focusId) document.getElementById(focusId)?.focus();
  }, [focusId]);

  const appendPage = (next: CommentPage) =>
    setPage((current) => ({
      comments: mergeComments(current.comments, next.comments),
      nextAfter: next.nextAfter,
      total: next.total,
    }));

  async function handleLoadMore() {
    if (page.nextAfter === null) return;
    setIsLoadingMore(true);
    try {
      appendPage(await fetchComments(articleId, page.nextAfter));
    } catch {
      setNotice(nextNotice("error", "続きのコメントを読み込めませんでした。"));
    } finally {
      setIsLoadingMore(false);
    }
  }

  async function handlePost(body: string) {
    const posted = await postComment(articleId, body);
    setPage((current) => ({
      ...current,
      comments: mergeComments(current.comments, [posted]),
      total: current.total + 1,
    }));
    setFocusId(commentElementId(posted.id));
    setNotice(nextNotice("success", "コメントを投稿しました。"));

    // 投稿は終わっているので待たない（待つと、読み込みの間、入力欄が送信中のまま使えなくなる）
    // すでに読み込んでいる途中なら、その続きに任せる
    if (page.nextAfter !== null && !isLoadingMore) {
      void loadRest(page.nextAfter);
    }
  }

  /**
   * 新しいコメントは最後に並ぶので、まだ出していない続きを、間が抜けないように読み込む。
   * コメントが多い記事で呼びすぎないよう、回数に上限を付ける（残りは「続きのコメントを見る」で読める）
   */
  async function loadRest(startAfter: number) {
    let after: number | null = startAfter;
    setIsLoadingMore(true);
    try {
      for (let i = 0; after !== null && i < MAX_PAGES_AFTER_POST; i++) {
        const next = await fetchComments(articleId, after);
        appendPage(next);
        after = next.nextAfter;
      }
    } catch (error) {
      // 投稿はできているので、画面にはエラーを出さない
      console.warn("続きのコメントを読み込めませんでした。", error);
    } finally {
      setIsLoadingMore(false);
    }
  }

  async function handleReply(parent: Comment, body: string) {
    const reply = await postComment(articleId, body, parent.id);
    setPage((current) => ({
      ...current,
      comments: current.comments.map((c) =>
        c.id === parent.id
          ? { ...c, replies: mergeComments(c.replies ?? [], [reply]) }
          : c,
      ),
      total: current.total + 1,
    }));
    setFocusId(commentElementId(reply.id));
    setNotice(nextNotice("success", "返信しました。"));
  }

  async function handleEdit(target: Comment, body: string) {
    const { body: savedBody, edited_at } = await updateComment(target.id, body);
    const apply = (c: Comment): Comment =>
      c.id === target.id ? { ...c, body: savedBody, edited_at } : c;
    setPage((current) => ({
      ...current,
      comments: current.comments.map((c) => ({
        ...apply(c),
        replies: c.replies?.map(apply),
      })),
    }));
    setNotice(nextNotice("success", "コメントを保存しました。"));
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteComment(deleteTarget.id);
      setPage((current) => {
        const comments = current.comments
          .filter((c) => c.id !== deleteTarget.id)
          .map((c) => ({
            ...c,
            replies: c.replies?.filter((r) => r.id !== deleteTarget.id),
          }));
        const removed = countAll(current.comments) - countAll(comments);
        return { ...current, comments, total: current.total - removed };
      });
      setNotice(
        nextNotice(
          "success",
          deleteTarget.parent_id === null
            ? "コメントを削除しました。"
            : "返信を削除しました。",
        ),
      );
      setDeleteTarget(null);
      // 押したボタンごと消えるので、見出しに移る
      headingRef.current?.focus({ preventScroll: true });
    } catch (error) {
      setDeleteTarget(null);
      setNotice(
        nextNotice(
          "error",
          error instanceof Error ? error.message : "削除できませんでした。",
        ),
      );
    } finally {
      setIsDeleting(false);
    }
  }

  const { comments, nextAfter, total } = page;
  const rest = total - countAll(comments);
  const writer = user && user.email_verified !== false ? user : null;
  const replyCount = deleteTarget?.replies?.length ?? 0;

  return (
    <section
      id="comments"
      aria-labelledby="comments-heading"
      className="flex scroll-mt-8 flex-col gap-4.5 md:gap-5.5"
    >
      <div className="flex items-center gap-3.5">
        <h2
          id="comments-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-xl leading-tight font-bold outline-none md:text-2xl"
        >
          コメント
          {status === "ready" && (
            <span className="ml-3 text-sm font-normal text-gray-600">
              {total}件
            </span>
          )}
        </h2>
        <div
          aria-hidden="true"
          className="h-1 flex-1 bg-[repeating-linear-gradient(90deg,var(--color-foreground)_0_4px,transparent_4px_8px)]"
        />
      </div>

      <div className="pixel-window mx-1 bg-white [--pixel-c:var(--color-foreground)] md:mx-0">
        <WindowTitleBar />
        <div className="px-4 md:px-7">
          {status === "loading" && (
            <p role="status" className="py-9 text-center text-sm text-gray-600">
              コメントを読み込んでいます...
            </p>
          )}

          {status === "error" && (
            <div
              role="alert"
              className="flex flex-col items-center gap-4.5 py-9 text-[15px] text-gray-700 md:text-base"
            >
              <p>コメントを読み込めませんでした。</p>
              <button
                type="button"
                className={WHITE_BUTTON}
                onClick={() => {
                  setStatus("loading");
                  void load();
                }}
              >
                もう一度読み込む
              </button>
            </div>
          )}

          {status === "ready" && (
            <>
              {comments.length === 0 ? (
                <Empty />
              ) : (
                <ol>
                  {comments.map((comment) => (
                    <CommentThread
                      key={comment.id}
                      comment={comment}
                      articleAuthorId={articleAuthorId}
                      writer={writer}
                      onReply={handleReply}
                      onEdit={handleEdit}
                      onDelete={setDeleteTarget}
                    />
                  ))}
                </ol>
              )}

              {nextAfter !== null && (
                <div className="flex justify-center border-b-2 border-dotted border-gray-300 py-5">
                  <button
                    type="button"
                    className={WHITE_BUTTON}
                    onClick={handleLoadMore}
                    disabled={isLoadingMore}
                  >
                    {isLoadingMore
                      ? "読み込んでいます..."
                      : `続きのコメントを見る${rest > 0 ? `（あと${rest}件）` : ""}`}
                  </button>
                </div>
              )}

              {/* サインインしているか分かるまでは、案内と入力欄が入れ替わってちらつかないよう、何も出さない */}
              {user !== undefined && (
                <div className="py-6 md:py-7">
                  {writer ? (
                    <div className="flex flex-col gap-3">
                      <h3 className="font-bold">コメントを書く</h3>
                      <CommentForm
                        label="コメントを書く"
                        submitLabel="投稿する"
                        onSubmit={handlePost}
                        note={
                          <>
                            登録した名前（{writer.name}
                            ）と一緒に公開されます。書く前に
                            {/* 読みに行っても入力した内容が消えないよう、新しいタブで開く */}
                            <Link
                              href="/terms"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#2c5aa0] underline decoration-2 underline-offset-4"
                            >
                              利用規約
                            </Link>
                            を読んでください。
                          </>
                        }
                      />
                    </div>
                  ) : (
                    <WriteGuide
                      isSignedIn={user !== null}
                      articleId={articleId}
                    />
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <ConfirmDeleteModal
        heading={
          deleteTarget && deleteTarget.parent_id !== null
            ? "返信を削除しますか？"
            : "コメントを削除しますか？"
        }
        targetTitle={deleteTarget?.body ?? null}
        isDeleting={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      >
        {replyCount > 0 && (
          <p className="pixel-border-2 mx-0.5 mt-4 bg-red-50 px-3.5 py-2.5 text-sm leading-relaxed text-red-800 [--pixel-c:var(--color-red-700)]">
            このコメントに付いた返信{replyCount}
            件も、一緒に消えます。ほかの人が書いた返信も含みます。
          </p>
        )}
        <p className="mt-3.5 text-sm text-gray-700">
          消すと、元には戻せません。
        </p>
      </ConfirmDeleteModal>
      <Toast notice={notice} onClose={() => setNotice(null)} />
    </section>
  );
}

/** 書き込めない人への案内 */
function WriteGuide({
  isSignedIn,
  articleId,
}: {
  /** サインインしていれば、書けないのはメールアドレスが未確認のため */
  isSignedIn: boolean;
  articleId: number;
}) {
  return (
    <div className="flex flex-col gap-4 md:items-center">
      <p className="text-[15px] md:text-base">
        {isSignedIn
          ? "コメントを書くには、メールアドレスの確認が必要です。"
          : "コメントを書くには、サインインが必要です。"}
      </p>
      <div className="flex flex-wrap items-center gap-5 p-1 pr-2 pb-2">
        {isSignedIn ? (
          <Link href="/auth/verify-email" className={BLACK_LINK}>
            メールアドレスを確認する
          </Link>
        ) : (
          <>
            <Link
              href={signInHref(`/articles/${articleId}#comments`)}
              className={BLACK_LINK}
            >
              サインイン
            </Link>
            <Link href="/auth/sign-up" className={WHITE_BUTTON}>
              サインアップ
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="flex flex-col items-center gap-3.5 border-b-2 border-dotted border-gray-300 pt-9 pb-8 text-center">
      {/* 吹き出しのドット絵。飾りなので読み上げない */}
      <svg
        viewBox="0 0 14 12"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className="h-15 w-17.5"
      >
        <path
          className="fill-foreground"
          d="M1 0h12v1H1zM0 1h1v7H0zM13 1h1v7h-1zM1 8h2v1H1zM6 8h7v1H6zM3 9h1v2H3zM5 9h1v1H5zM4 10h1v1H4z"
        />
        <path
          className="fill-background"
          d="M1 1h12v7H1zM3 8h3v1H3zM4 9h1v1H4z"
        />
        <path
          className="fill-pixel-shadow"
          d="M4 4h1v1H4zM7 4h1v1H7zM10 4h1v1h-1z"
        />
      </svg>
      <p className="text-[15px] leading-[1.75] text-gray-700 md:text-base">
        まだコメントはありません。
        <br />
        最初のコメントを待っています。
      </p>
    </div>
  );
}
