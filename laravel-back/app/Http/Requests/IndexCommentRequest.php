<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class IndexCommentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            // この id より後のコメントを返す。前の応答の meta.next_after をそのまま渡す
            'after' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
