<?php

namespace App\Services;

use App\Models\Article;
use App\Models\Comment;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

class CommentService
{
    /** 1回に返すコメントの数（返信は数えない） */
    public const PER_PAGE = 20;

    /**
     * 古い順のコメント。返信は一緒に全部付ける。
     *
     * ページ番号ではなく「この id より後」で区切る。ページ番号だと、読んでいる間に前のコメントが
     * 消されたときに、続きが1件ずつずれて抜けるため
     *
     * @return array{comments: Collection<int, Comment>, next_after: int|null, total: int}
     */
    public function index(int $articleId, int $after): array
    {
        $article = $this->findPublished($articleId);

        // 続きがあるかを知るため、1件多く取る
        $comments = Comment::query()
            ->with(['user', 'replies.user'])
            ->where('article_id', $article->id)
            ->whereNull('parent_id')
            ->where('id', '>', $after)
            ->orderBy('id')
            ->limit(self::PER_PAGE + 1)
            ->get();
        $hasMore = $comments->count() > self::PER_PAGE;
        $comments = $comments->take(self::PER_PAGE);

        return [
            'comments'   => $comments,
            'next_after' => $hasMore ? $comments->last()->id : null,
            // 見出しに出す件数。返信も数える
            'total'      => Comment::query()->where('article_id', $article->id)->count(),
        ];
    }

    /** @param array{body: string, parent_id?: int|null} $data */
    public function store(User $user, int $articleId, array $data): Comment
    {
        $article = $this->findPublished($articleId);

        return Comment::create([
            'article_id' => $article->id,
            'user_id'    => $user->id,
            'parent_id'  => $this->topLevelId($data['parent_id'] ?? null),
            'body'       => $data['body'],
        ]);
    }

    public function update(Comment $comment, string $body): Comment
    {
        // 公開をやめた記事のコメントは読めないので、編集もできない（404）
        $this->findPublished($comment->article_id);

        // 同じ内容で保存しただけなら「編集済み」にしない
        if ($comment->body !== $body) {
            $comment->update(['body' => $body, 'edited_at' => now()]);
        }

        return $comment;
    }

    /**
     * 返信は、外部キーの cascade で一緒に消える。
     * 公開をやめた記事のコメントも、本人が消したいときに消せるよう、記事の状態は見ない
     */
    public function delete(Comment $comment): void
    {
        $comment->delete();
    }

    /** 返信は1段だけなので、返信への返信は、その親のコメントへの返信にする */
    private function topLevelId(?int $parentId): ?int
    {
        if ($parentId === null) {
            return null;
        }

        $parent = Comment::query()->findOrFail($parentId);

        return $parent->parent_id ?? $parent->id;
    }

    /** 記事詳細と同じく、下書き・論理削除済みの記事は存在しない扱い(404)にする */
    private function findPublished(int $articleId): Article
    {
        return Article::query()->where('status', 'published')->findOrFail($articleId);
    }
}
