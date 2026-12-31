<?php

use App\Mail\CommentPosted;
use App\Models\Article;
use App\Models\Comment;
use App\Models\User;
use App\Services\CommentService;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    config(['mail.contact_to' => 'owner@example.com', 'app.frontend_url' => 'https://front.test']);

    $this->admin = User::factory()->create(['role' => 'admin']);
    $this->reader = User::factory()->create(['role' => 'user', 'name' => '読者']);
    $this->article = Article::factory()->for($this->admin)->create(['title' => 'テスト記事']);
    $this->url = "/api/articles/{$this->article->id}/comments";
});

describe('一覧', function () {
    test('ログインなしで、コメントと返信を古い順に読める', function () {
        $first = Comment::factory()->for($this->article)->for($this->reader)->create(['body' => '1つ目']);
        $second = Comment::factory()->for($this->article)->create(['body' => '2つ目']);
        $replyA = Comment::factory()->replyTo($first)->create(['body' => '返信A']);
        $replyB = Comment::factory()->replyTo($first)->create(['body' => '返信B']);
        Comment::factory()->create(['body' => 'ほかの記事のコメント']);

        $response = $this->getJson($this->url)->assertOk();

        expect($response->json('data.*.id'))->toBe([$first->id, $second->id])
            ->and($response->json('data.0.replies.*.id'))->toBe([$replyA->id, $replyB->id])
            ->and($response->json('data.1.replies'))->toBe([])
            ->and($response->json('meta'))->toBe(['next_after' => null, 'total' => 4]);
    });

    test('書いた人は id と名前だけを返す', function () {
        Comment::factory()->for($this->article)->for($this->reader)->create();

        $response = $this->getJson($this->url)->assertOk();

        expect($response->json('data.0.user'))->toBe(['id' => $this->reader->id, 'name' => '読者'])
            ->and($response->getContent())->not->toContain($this->reader->email);
    });

    test('20件ごとに区切り、続きを取っている間に前のコメントが消えても抜けない', function () {
        $comments = Comment::factory()->count(CommentService::PER_PAGE + 5)->for($this->article)->for($this->reader)->create();

        $firstPage = $this->getJson($this->url)->assertOk();
        expect($firstPage->json('data'))->toHaveCount(20)
            ->and($firstPage->json('meta.next_after'))->toBe($comments[19]->id)
            ->and($firstPage->json('meta.total'))->toBe(25);

        $comments[0]->delete();
        $comments[19]->delete();

        $nextPage = $this->getJson("{$this->url}?after={$firstPage->json('meta.next_after')}")->assertOk();
        expect($nextPage->json('data.*.id'))->toBe($comments->slice(20)->pluck('id')->values()->all())
            ->and($nextPage->json('meta.next_after'))->toBeNull();
    });

    test('ちょうど20件のときは、続きなしにする', function () {
        Comment::factory()->count(20)->for($this->article)->for($this->reader)->create();

        $this->getJson($this->url)->assertOk()->assertJsonPath('meta.next_after', null);
    });

    test('after が数字でなければ 422', function () {
        $this->getJson("{$this->url}?after=abc")->assertUnprocessable();
    });

    test('退会した人のコメントは残し、書いた人を null にする', function (string $method) {
        Comment::factory()->for($this->article)->for($this->reader)->create(['body' => '残る']);

        $this->reader->{$method}();

        $this->getJson($this->url)->assertOk()
            ->assertJsonPath('data.0.body', '残る')
            ->assertJsonPath('data.0.user', null);
    })->with(['論理削除' => 'delete', '物理削除' => 'forceDelete']);
});

describe('投稿', function () {
    test('コメントできる', function () {
        $response = $this->actingAs($this->reader)
            ->postJson($this->url, ['body' => "  はじめまして。\n<script>alert(1)</script>  "])
            ->assertCreated();

        // HTML として解釈させないのは画面の役目なので、文字のまま保存して返す
        expect($response->json('data'))->toMatchArray([
            'parent_id' => null,
            'body'      => "はじめまして。\n<script>alert(1)</script>",
            'user'      => ['id' => $this->reader->id, 'name' => '読者'],
            'edited_at' => null,
            'replies'   => [],
        ]);
        $this->assertDatabaseHas('comments', ['article_id' => $this->article->id, 'user_id' => $this->reader->id]);
    });

    test('コメントに返信できる', function () {
        $parent = Comment::factory()->for($this->article)->create();

        $response = $this->actingAs($this->reader)
            ->postJson($this->url, ['body' => '返信', 'parent_id' => $parent->id])
            ->assertCreated()
            ->assertJsonPath('data.parent_id', $parent->id);

        // 返信には返信が付かないので、replies は返さない
        expect($response->json('data'))->not->toHaveKey('replies');
    });

    test('返信への返信は、同じ段に並べる', function () {
        $parent = Comment::factory()->for($this->article)->create();
        $reply = Comment::factory()->replyTo($parent)->create();

        $this->actingAs($this->reader)
            ->postJson($this->url, ['body' => '返信への返信', 'parent_id' => $reply->id])
            ->assertCreated()
            ->assertJsonPath('data.parent_id', $parent->id);
    });

    test('ほかの記事のコメントや、無いコメントには返信できない', function () {
        $other = Comment::factory()->create();

        foreach ([$other->id, 999999] as $parentId) {
            $this->actingAs($this->reader)
                ->postJson($this->url, ['body' => '返信', 'parent_id' => $parentId])
                ->assertUnprocessable()
                ->assertOnlyJsonValidationErrors('parent_id');
        }
    });

    test('空・長すぎる・文字列でないコメントは受け付けない', function (mixed $body) {
        $this->actingAs($this->reader)->postJson($this->url, ['body' => $body])
            ->assertUnprocessable()
            ->assertOnlyJsonValidationErrors('body');

        $this->assertDatabaseCount('comments', 0);
    })->with(['空' => '', '空白だけ' => "  \n ", '1001文字' => str_repeat('あ', 1001), '配列' => [['a']]]);

    test('1000文字までは受け付ける', function () {
        $this->actingAs($this->reader)->postJson($this->url, ['body' => str_repeat('あ', 1000)])->assertCreated();
    });

    test('未ログインは 401、メールアドレスが未確認なら 409', function () {
        $this->postJson($this->url, ['body' => 'a'])->assertUnauthorized();
        $this->actingAs(User::factory()->unverified()->create())
            ->postJson($this->url, ['body' => 'a'])->assertConflict();

        $this->assertDatabaseCount('comments', 0);
    });

    test('コメントと返信を合わせて、1分に5回までに制限される', function () {
        $parent = Comment::factory()->for($this->article)->create();

        foreach ([null, $parent->id, null, $parent->id, null] as $parentId) {
            $this->actingAs($this->reader)
                ->postJson($this->url, ['body' => 'a', 'parent_id' => $parentId])->assertCreated();
        }
        $this->actingAs($this->reader)->postJson($this->url, ['body' => 'a'])->assertTooManyRequests();

        // ほかの人と、読むことには影響しない
        $this->getJson($this->url)->assertOk();
        $this->actingAs(User::factory()->create())->postJson($this->url, ['body' => 'a'])->assertCreated();
    });

    test('1日に50回までに制限される', function () {
        foreach (range(1, 50) as $i) {
            $this->actingAs($this->reader)->postJson($this->url, ['body' => 'a'])->assertCreated();
            $this->travel(1)->minutes();
        }

        $this->actingAs($this->reader)->postJson($this->url, ['body' => 'a'])->assertTooManyRequests();
    });
});

describe('管理者への通知', function () {
    test('コメントと返信が付いたら、管理者にメールで知らせる', function () {
        $parent = Comment::factory()->for($this->article)->create();

        $this->actingAs($this->reader)->postJson($this->url, ['body' => '感想 <b> & 質問'])->assertCreated();
        $this->actingAs($this->reader)->postJson($this->url, ['body' => '返信', 'parent_id' => $parent->id])->assertCreated();

        Mail::assertSentCount(2);
        Mail::assertSent(CommentPosted::class, function (CommentPosted $mail) {
            if (! $mail->hasSubject('【コメント】テスト記事')) {
                return false;
            }
            $mail->assertSeeInText('感想 <b> & 質問');
            $mail->assertSeeInText('書いた人：読者');
            $mail->assertSeeInText("https://front.test/articles/{$this->article->id}");

            return $mail->hasTo('owner@example.com');
        });
        Mail::assertSent(CommentPosted::class, fn ($mail) => $mail->hasSubject('【返信】テスト記事'));
    });

    test('管理者が自分で書いたものは知らせない', function () {
        $this->actingAs($this->admin)->postJson($this->url, ['body' => '管理者のコメント'])->assertCreated();

        Mail::assertNothingSent();
    });

    test('メールが送れなくても書き込みは残り、失敗を記録する', function () {
        Exceptions::fake();
        Mail::shouldReceive('to->send')->andThrow(new RuntimeException('SES に送れない'));

        $this->actingAs($this->reader)->postJson($this->url, ['body' => 'a'])->assertCreated();

        $this->assertDatabaseCount('comments', 1);
        Exceptions::assertReported(RuntimeException::class);
    });
});

describe('編集', function () {
    beforeEach(function () {
        $this->comment = Comment::factory()->for($this->article)->for($this->reader)->create(['body' => '元の内容']);
    });

    test('書いた本人が編集でき、編集した日時が付く', function () {
        $this->freezeSecond();

        $this->actingAs($this->reader)
            ->patchJson("/api/comments/{$this->comment->id}", ['body' => '直した内容'])
            ->assertOk()
            ->assertJsonPath('data.body', '直した内容')
            ->assertJsonPath('data.edited_at', now()->toJSON());
    });

    test('同じ内容で保存しても「編集済み」にしない', function () {
        $this->actingAs($this->reader)
            ->patchJson("/api/comments/{$this->comment->id}", ['body' => '元の内容'])
            ->assertOk()
            ->assertJsonPath('data.edited_at', null);
    });

    test('他人のコメントは、管理者でも編集できない', function () {
        foreach ([$this->admin, User::factory()->create()] as $user) {
            // 内容に誤りがあっても、403 だけを返す
            foreach (['書き換え', ''] as $body) {
                $this->actingAs($user)
                    ->patchJson("/api/comments/{$this->comment->id}", ['body' => $body])->assertForbidden();
            }
        }

        expect($this->comment->fresh()->body)->toBe('元の内容');
    });

    test('返信先は変えられない', function () {
        $other = Comment::factory()->for($this->article)->create();

        $this->actingAs($this->reader)
            ->patchJson("/api/comments/{$this->comment->id}", ['body' => 'a', 'parent_id' => $other->id])
            ->assertOk()
            ->assertJsonPath('data.parent_id', null);
    });

    test('空にはできない', function () {
        $this->actingAs($this->reader)
            ->patchJson("/api/comments/{$this->comment->id}", ['body' => ''])->assertUnprocessable();
    });

    test('未ログインは 401', function () {
        $this->patchJson("/api/comments/{$this->comment->id}", ['body' => 'a'])->assertUnauthorized();
    });
});

describe('削除', function () {
    beforeEach(function () {
        $this->comment = Comment::factory()->for($this->article)->for($this->reader)->create();
    });

    test('書いた本人と管理者が削除できる', function (string $who) {
        $this->actingAs($this->{$who})->deleteJson("/api/comments/{$this->comment->id}")->assertNoContent();

        $this->assertDatabaseCount('comments', 0);
    })->with(['reader', 'admin']);

    test('返信の付いたコメントを消すと、返信もすべて消える', function () {
        Comment::factory()->count(2)->replyTo($this->comment)->create();
        $other = Comment::factory()->for($this->article)->create();

        $this->actingAs($this->reader)->deleteJson("/api/comments/{$this->comment->id}")->assertNoContent();

        expect(Comment::pluck('id')->all())->toBe([$other->id]);
    });

    test('返信だけを消しても、元のコメントは残る', function () {
        $reply = Comment::factory()->replyTo($this->comment)->for($this->reader)->create();

        $this->actingAs($this->reader)->deleteJson("/api/comments/{$reply->id}")->assertNoContent();

        expect(Comment::pluck('id')->all())->toBe([$this->comment->id]);
    });

    test('他人は 403、未ログインは 401、無いコメントは 404', function () {
        $this->deleteJson("/api/comments/{$this->comment->id}")->assertUnauthorized();
        $this->actingAs(User::factory()->create());
        $this->deleteJson("/api/comments/{$this->comment->id}")->assertForbidden();
        $this->deleteJson('/api/comments/999999')->assertNotFound();

        $this->assertDatabaseCount('comments', 1);
    });
});

describe('公開していない記事', function () {
    test('下書きに戻した記事では、読む・書く・編集はできないが、本人は消せる', function () {
        $comment = Comment::factory()->for($this->article)->for($this->reader)->create();
        $this->article->update(['status' => 'draft']);

        $this->getJson($this->url)->assertNotFound();
        $this->actingAs($this->reader);
        $this->postJson($this->url, ['body' => 'a'])->assertNotFound();
        $this->patchJson("/api/comments/{$comment->id}", ['body' => 'a'])->assertNotFound();
        $this->deleteJson("/api/comments/{$comment->id}")->assertNoContent();
    });

    test('記事を削除すると、コメントも読めなくなる', function () {
        Comment::factory()->for($this->article)->create();
        $this->article->delete();

        $this->getJson($this->url)->assertNotFound();
    });
});

test('コメントの投稿・編集・削除で、記事の updated_at は変わらない', function () {
    $before = $this->article->fresh()->updated_at;
    $this->travel(1)->hours();
    $this->actingAs($this->reader);

    $id = $this->postJson($this->url, ['body' => 'a'])->assertCreated()->json('data.id');
    $this->patchJson("/api/comments/{$id}", ['body' => 'b'])->assertOk();
    $this->deleteJson("/api/comments/{$id}")->assertNoContent();

    expect($this->article->fresh()->updated_at->equalTo($before))->toBeTrue();
});
