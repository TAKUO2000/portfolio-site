<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreContactRequest;
use App\Mail\ContactReceived;
use App\Models\Contact;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Mail;
use Throwable;

/** 問い合わせフォーム。ログインしていなくても使える */
class ContactController extends Controller
{
    public function store(StoreContactRequest $request): Response
    {
        // 自動投稿には、見破ったことが分からないよう、成功したときと同じ応答を返す
        if ($request->isSpam()) {
            return response()->noContent();
        }

        $contact = Contact::create($request->validated());

        // 内容は保存できているので、メールが送れなくても受け付けたことにする。
        // エラーを返すと、同じ内容が何度も送られてしまう
        try {
            Mail::to(config('mail.contact_to'))->send(new ContactReceived($contact));
        } catch (Throwable $e) {
            report($e);
        }

        return response()->noContent();
    }
}
