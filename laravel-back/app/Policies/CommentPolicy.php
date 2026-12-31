<?php

namespace App\Policies;

use App\Models\Comment;
use App\Models\User;

/** コメントに対する操作の可否。存在チェックはルートモデルバインディングが担う（ArticlePolicy と同じ） */
class CommentPolicy
{
    /** 編集は書いた本人だけ。管理者でも、他人の発言は書き換えられない */
    public function update(User $user, Comment $comment): bool
    {
        return $this->isAuthor($user, $comment);
    }

    /** 削除は書いた本人と、荒らしに対応する管理者 */
    public function delete(User $user, Comment $comment): bool
    {
        return $this->isAuthor($user, $comment) || $user->role === 'admin';
    }

    private function isAuthor(User $user, Comment $comment): bool
    {
        return $comment->user_id === $user->id;
    }
}
