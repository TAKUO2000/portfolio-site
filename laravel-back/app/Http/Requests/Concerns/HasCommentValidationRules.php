<?php

namespace App\Http\Requests\Concerns;

/** コメントの投稿と編集で共通の検証 */
trait HasCommentValidationRules
{
    /** @return array<int, string> */
    protected function bodyRules(): array
    {
        return ['required', 'string', 'max:1000'];
    }

    public function attributes(): array
    {
        return ['body' => 'コメント', 'parent_id' => '返信先のコメント'];
    }
}
