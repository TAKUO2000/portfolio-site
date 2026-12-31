"use client";

import clsx from "clsx";
import Image from "next/image";
import { useRef, useState } from "react";

import CommentForm from "@/app/components/comments/CommentForm";
import { formatDateTime } from "@/app/lib/formatDate";
import type { Comment, User } from "@/app/types/models";

/** コメントを書いた人の名前。退会した人は user が null になる */
export function commentUserName(comment: Comment): string {
  return comment.user?.name ?? "退会したユーザー";
}

/** コメントの要素の id。書き込んだあとに、そのコメントへ移るのに使う */
export function commentElementId(commentId: number): string {
  return `comment-${commentId}`;
}

interface CommentHandlers {
  onEdit: (comment: Comment, body: string) => Promise<void>;
  onDelete: (comment: Comment) => void;
}

interface CommentThreadProps extends CommentHandlers {
  comment: Comment;
  /** 記事を書いた人の id。「筆者」の印を付ける */
  articleAuthorId: number;
  /** 書き込めるユーザー。サインインしていない・メール未確認のときは null（返信などのボタンを出さない） */
  writer: User | null;
  onReply: (parent: Comment, body: string) => Promise<void>;
}

/** コメント1件と、それに付いた返信。返信は1段だけ */
export default function CommentThread({
  comment,
  articleAuthorId,
  writer,
  onReply,
  ...handlers
}: CommentThreadProps) {
  // 返信先。コメント本体か、同じ段の返信のどれか
  const [replyTarget, setReplyTarget] = useState<Comment | null>(null);
  const replyFormRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef("");
  const replies = comment.replies ?? [];

  /** 返信は1段に並ぶので、返信への返信には、だれ宛てか分かるよう名前を入れておく */
  const mention = (target: Comment): string =>
    target.id !== comment.id && target.user && target.user.id !== writer?.id
      ? `@${target.user.name} `
      : "";

  function openReply(target: Comment) {
    // 書きかけの返信があれば、返信先を変えて消してしまわないよう、その入力欄へ戻る
    if (
      replyTarget &&
      draftRef.current.trim() !== mention(replyTarget).trim()
    ) {
      replyFormRef.current?.querySelector("textarea")?.focus();
      return;
    }
    draftRef.current = mention(target);
    setReplyTarget(target);
  }

  const itemProps = {
    articleAuthorId,
    writer,
    onReply: openReply,
    ...handlers,
  };

  return (
    <li className="border-b-2 border-dotted border-gray-300 pt-5 pb-3 md:pt-6 md:pb-4">
      <CommentItem comment={comment} {...itemProps} />
      {replies.length > 0 && (
        <ol
          aria-label={`${commentUserName(comment)}さんのコメントへの返信`}
          className="relative mt-3 flex flex-col gap-3.5 pl-4.5 md:gap-4 md:pl-8"
        >
          <ReplyRail />
          {replies.map((reply) => (
            <li key={reply.id}>
              <CommentItem comment={reply} isReply {...itemProps} />
            </li>
          ))}
        </ol>
      )}
      {replyTarget && writer && (
        <div
          ref={replyFormRef}
          className="relative mt-4 flex flex-col gap-2.5 pb-1 pl-4.5 md:pl-8"
        >
          <ReplyRail />
          <p className="text-sm font-bold">
            {commentUserName(replyTarget)}さんへの返信
          </p>
          <CommentForm
            key={replyTarget.id}
            label={`${commentUserName(replyTarget)}さんへの返信`}
            submitLabel="返信する"
            rows={3}
            initialBody={mention(replyTarget)}
            onDraftChange={(body) => {
              draftRef.current = body;
            }}
            onSubmit={async (body) => {
              await onReply(comment, body);
              setReplyTarget(null);
            }}
            onCancel={() => {
              const target = replyTarget;
              setReplyTarget(null);
              document.getElementById(commentElementId(target.id))?.focus();
            }}
          />
        </div>
      )}
    </li>
  );
}

/** 返信がひとまとまりだと分かるように、左に引くドットの点線 */
function ReplyRail() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-y-0 left-0 w-1 bg-[repeating-linear-gradient(180deg,#c9bfae_0_4px,transparent_4px_8px)]"
    />
  );
}

interface CommentItemProps extends CommentHandlers {
  comment: Comment;
  isReply?: boolean;
  articleAuthorId: number;
  writer: User | null;
  onReply: (target: Comment) => void;
}

function CommentItem({
  comment,
  isReply = false,
  articleAuthorId,
  writer,
  onReply,
  onEdit,
  onDelete,
}: CommentItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const elementRef = useRef<HTMLElement>(null);
  const name = commentUserName(comment);
  const isMine = writer !== null && comment.user?.id === writer.id;
  // 編集は本人だけ。削除は、荒らしに対応する管理者もできる（APIの CommentPolicy と同じ）
  const canDelete = isMine || writer?.role === "admin";

  const closeEditor = () => {
    setIsEditing(false);
    elementRef.current?.focus();
  };

  return (
    <article
      ref={elementRef}
      id={commentElementId(comment.id)}
      tabIndex={-1}
      aria-label={`${name}さんの${isReply ? "返信" : "コメント"}`}
      // md未満は、画面の下に固定した目次・いいねのバーに隠れない位置で止める
      className="flex scroll-mt-8 scroll-mb-24 flex-col gap-2 outline-none"
    >
      <div className="flex items-center gap-2.5">
        <Avatar
          isAuthor={comment.user?.id === articleAuthorId}
          isWithdrawn={comment.user === null}
          className={isReply ? "size-7" : "size-8"}
        />
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-gray-600">
          <span
            className={clsx(
              "text-[15px] font-bold wrap-anywhere",
              comment.user && "text-foreground",
            )}
          >
            {name}
          </span>
          {comment.user?.id === articleAuthorId && (
            <span className="bg-[#6f5a41] px-1.5 py-px text-white">筆者</span>
          )}
          <time dateTime={comment.created_at}>
            {formatDateTime(comment.created_at)}
          </time>
          {comment.edited_at && <span>編集済み</span>}
        </div>
      </div>

      {isEditing ? (
        <CommentForm
          label="コメントを編集"
          submitLabel="保存する"
          rows={4}
          initialBody={comment.body}
          onSubmit={async (body) => {
            await onEdit(comment, body);
            closeEditor();
          }}
          onCancel={closeEditor}
        />
      ) : (
        <>
          {/* 文字としてそのまま出す（HTML やリンクとして解釈させない）。改行は残す */}
          <p className="text-[15px] leading-[1.75] wrap-anywhere whitespace-pre-wrap text-gray-800 md:text-base">
            {comment.body}
          </p>
          {writer && (
            <div className="flex gap-2 text-sm md:gap-3">
              <TextButton
                label={`${name}さんに返信`}
                onClick={() => onReply(comment)}
              >
                返信
              </TextButton>
              {isMine && (
                <TextButton
                  label="このコメントを編集"
                  onClick={() => setIsEditing(true)}
                >
                  編集
                </TextButton>
              )}
              {canDelete && (
                <TextButton
                  label="このコメントを削除"
                  onClick={() => onDelete(comment)}
                  className="text-red-700"
                >
                  削除
                </TextButton>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}

function TextButton({
  label,
  onClick,
  className = "text-gray-700",
  children,
}: {
  /** 同じ文字のボタンが並ぶので、読み上げでは、どのコメントの操作かも伝える */
  label: string;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      // 指で押しやすいよう、md未満は押せる範囲を 44px にする
      className={`h-11 min-w-11 cursor-pointer text-left underline decoration-gray-400 underline-offset-4 hover:decoration-current md:h-8 ${className}`}
    >
      {children}
    </button>
  );
}

/** 書いた人の印。記事の筆者はサイトのアイコン、ほかの人は共通の人型のドット絵。名前が隣にあるので読み上げない */
function Avatar({
  isAuthor,
  isWithdrawn,
  className,
}: {
  isAuthor: boolean;
  isWithdrawn: boolean;
  className: string;
}) {
  if (isAuthor) {
    return (
      <Image
        src="/HeaderIconPixel.png"
        alt=""
        width={32}
        height={32}
        unoptimized
        className={`shrink-0 bg-white [image-rendering:pixelated] ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={clsx(
        "flex shrink-0 items-center justify-center",
        isWithdrawn ? "bg-gray-400" : "bg-pixel-shadow",
        className,
      )}
    >
      <svg viewBox="0 0 8 8" shapeRendering="crispEdges" className="size-6">
        <path
          fill="#fff"
          d="M3 1h2v1H3zM2 2h4v2H2zM3 4h2v1H3zM1 6h6v2H1zM2 5h4v1H2z"
        />
      </svg>
    </span>
  );
}
