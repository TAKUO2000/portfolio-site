<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreContactRequest extends FormRequest
{
    /** ハニーポットの項目名。画面では人に見えないようにしておき、値が入っていれば自動投稿とみなす */
    public const HONEYPOT = 'website';

    public function authorize(): bool
    {
        // ログインしていなくても送れる
        return true;
    }

    public function rules(): array
    {
        // 名前と件名はメールのヘッダーに入るため、改行を受け付けない
        return [
            'name'    => ['required', 'string', 'max:100', 'not_regex:/[\r\n]/'],
            'email'   => ['required', 'string', 'email', 'max:255'],
            'subject' => ['nullable', 'string', 'max:100', 'not_regex:/[\r\n]/'],
            'body'    => ['required', 'string', 'max:5000'],
        ];
    }

    /** エラーの文に出す項目名を、フォームの見出しに合わせる */
    public function attributes(): array
    {
        return [
            'name'    => '名前',
            'email'   => 'メールアドレス',
            'subject' => '件名',
            'body'    => '内容',
        ];
    }

    public function isSpam(): bool
    {
        return $this->filled(self::HONEYPOT);
    }
}
