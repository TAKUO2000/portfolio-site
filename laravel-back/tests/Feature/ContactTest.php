<?php

use App\Mail\ContactReceived;
use App\Models\Contact;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Mail;

function contactPayload(array $overrides = []): array
{
    return [
        'name'    => '山田 太郎',
        'email'   => 'taro@example.com',
        'subject' => '記事について',
        'body'    => "はじめまして。\n記事の <b> の説明について & 質問です。",
        ...$overrides,
    ];
}

beforeEach(function () {
    config(['mail.contact_to' => 'owner@example.com']);
});

test('ログインなしで問い合わせると、内容が保存され、運営者にメールが届く', function () {
    Mail::fake();

    $this->postJson('/api/contact', contactPayload())->assertNoContent();

    $this->assertDatabaseCount('contacts', 1);
    $this->assertDatabaseHas('contacts', contactPayload());
    Mail::assertSent(ContactReceived::class, function (ContactReceived $mail) {
        return $mail->hasTo('owner@example.com')
            && $mail->hasReplyTo('taro@example.com', '山田 太郎')
            && $mail->hasSubject('【お問い合わせ】記事について');
    });
    // 問い合わせた人への自動返信はしない（他人のアドレスを入れて、迷惑メールの送信に使われないように）
    Mail::assertSentCount(1);
});

test('メールの本文に、入力した内容をそのまま載せる', function () {
    $mail = new ContactReceived(Contact::create(contactPayload()));

    $mail->assertSeeInText('山田 太郎');
    $mail->assertSeeInText('taro@example.com');
    $mail->assertSeeInText("はじめまして。\n記事の <b> の説明について & 質問です。");
});

test('件名は無くてもよい', function (?string $subject) {
    Mail::fake();

    $this->postJson('/api/contact', contactPayload(['subject' => $subject]))->assertNoContent();

    $this->assertDatabaseHas('contacts', ['subject' => null]);
    Mail::assertSent(ContactReceived::class, fn ($mail) => $mail->hasSubject('【お問い合わせ】件名なし'));
})->with([null, '']);

test('入力に誤りがあると、保存も送信もしない', function (array $overrides, string $field) {
    Mail::fake();

    $this->postJson('/api/contact', contactPayload($overrides))
        ->assertUnprocessable()
        ->assertOnlyJsonValidationErrors($field);

    $this->assertDatabaseCount('contacts', 0);
    Mail::assertNothingSent();
})->with([
    '名前が空'             => [['name' => ''], 'name'],
    '名前が空白だけ'       => [['name' => '   '], 'name'],
    '名前が長すぎる'       => [['name' => str_repeat('あ', 101)], 'name'],
    '名前に改行がある'     => [['name' => "太郎\r\nBcc: a@example.com"], 'name'],
    'メールアドレスが空'   => [['email' => ''], 'email'],
    'メールアドレスの形式' => [['email' => 'taro@'], 'email'],
    '件名が長すぎる'       => [['subject' => str_repeat('あ', 101)], 'subject'],
    '件名に改行がある'     => [['subject' => "件名\nBcc: a@example.com"], 'subject'],
    '内容が空'             => [['body' => ''], 'body'],
    '内容が長すぎる'       => [['body' => str_repeat('あ', 5001)], 'body'],
    '内容が文字列でない'   => [['body' => ['a']], 'body'],
]);

test('エラーの文には、フォームの見出しと同じ項目名を出す', function () {
    $response = $this->postJson('/api/contact', ['email' => 'taro@example.com']);

    expect($response->json('errors.name.0'))->toContain('名前')
        ->and($response->json('errors.body.0'))->toContain('内容');
});

test('ハニーポットに値が入っていたら、成功したように見せて捨てる', function () {
    Mail::fake();

    $this->postJson('/api/contact', contactPayload(['website' => 'https://spam.example.com']))
        ->assertNoContent();

    $this->assertDatabaseCount('contacts', 0);
    Mail::assertNothingSent();
});

test('ハニーポットが空のまま送られてきたら、普通に受け付ける', function () {
    Mail::fake();

    $this->postJson('/api/contact', contactPayload(['website' => '']))->assertNoContent();

    $this->assertDatabaseCount('contacts', 1);
});

test('メールが送れなくても、内容は残り、失敗を記録する', function () {
    Exceptions::fake();
    Mail::shouldReceive('to->send')->andThrow(new RuntimeException('SES に送れない'));

    $this->postJson('/api/contact', contactPayload())->assertNoContent();

    $this->assertDatabaseCount('contacts', 1);
    Exceptions::assertReported(fn (RuntimeException $e) => $e->getMessage() === 'SES に送れない');
});

test('同じ IP からは1分に5回までに制限される', function () {
    Mail::fake();

    foreach (range(1, 5) as $i) {
        $this->postJson('/api/contact', contactPayload())->assertNoContent();
    }

    $this->postJson('/api/contact', contactPayload())->assertTooManyRequests();
    $this->assertDatabaseCount('contacts', 5);

    // 会員登録など、ほかの API の回数には影響しない
    $this->postJson(route('password.email'), [])->assertUnprocessable();
});

test('同じ IP からは1日に20回までに制限される', function () {
    Mail::fake();

    foreach (range(1, 20) as $i) {
        $this->postJson('/api/contact', contactPayload())->assertNoContent();
        $this->travel(1)->minutes();
    }

    $this->postJson('/api/contact', contactPayload())->assertTooManyRequests();

    $this->travel(1)->days();
    $this->postJson('/api/contact', contactPayload())->assertNoContent();
});
