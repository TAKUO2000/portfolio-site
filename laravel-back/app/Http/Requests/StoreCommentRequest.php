<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\HasCommentValidationRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCommentRequest extends FormRequest
{
    use HasCommentValidationRules;

    public function authorize(): bool
    {
        // ログインとメールアドレスの確認は、ルートのミドルウェアが見る
        return true;
    }

    public function rules(): array
    {
        return [
            'body' => $this->bodyRules(),
            // ほかの記事のコメントには返信できない
            'parent_id' => [
                'nullable',
                'integer',
                Rule::exists('comments', 'id')->where('article_id', $this->route('id')),
            ],
        ];
    }
}
