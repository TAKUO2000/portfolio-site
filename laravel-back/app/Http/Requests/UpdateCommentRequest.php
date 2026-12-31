<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\HasCommentValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCommentRequest extends FormRequest
{
    use HasCommentValidationRules;

    public function authorize(): bool
    {
        // 書いた本人かどうかは CommentPolicy が見る。検証より先に判定し、他人には 403 だけを返す
        return $this->user()->can('update', $this->route('comment'));
    }

    public function rules(): array
    {
        return ['body' => $this->bodyRules()];
    }
}
