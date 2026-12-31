<?php

use App\Http\Requests\GetImageUploadUrlRequest;
use App\Models\Article;
use App\Models\Category;
use App\Models\Reaction;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    // ヘッダー画像が必須なので、記事を作成・更新するテストは必ずストレージを触る
    useMinioStorage();
    $this->storage = fakeImageStorage();

    $this->adminUser = User::factory()->create(['role' => 'admin']);
    $this->subAdminUser = User::factory()->create(['role' => 'admin']);
    $this->generalUser = User::factory()->create(['role' => 'user']);
    $this->category = Category::create(['name' => 'テスト']);
    $this->tags = Tag::insert([
        ['name' => 'Laravel', 'created_at' => now(), 'updated_at' => now()],
        ['name' => 'PHP',     'created_at' => now(), 'updated_at' => now()],
    ]);
});

test('adminユーザーが記事を投稿できる', function () {
    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => 'テスト記事',
            'summary' => 'テスト概要',
            'body' => 'テスト本文',
            'status' => 'published',
            'tags' => Tag::pluck('id')->toArray(),
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment(['title' => 'テスト記事'])
        ->assertJsonFragment(['status' => 'published']);

    $this->assertDatabaseHas('articles', [
        'title' => 'テスト記事',
        'user_id' => $this->adminUser->id,
    ]);
});

test('投稿のレスポンスは編集フォームを復元できる形で返る', function () {
    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => 'テスト記事',
            'summary' => 'テスト概要',
            'body' => 'テスト本文',
            'status' => 'draft',
            'tags' => Tag::pluck('id')->toArray(),
            'header_image_key' => pendingImageKey(),
        ]);

    // 投稿後に続けて更新できるよう、updateと同じ項目が揃っている必要がある
    $response->assertStatus(201)
        ->assertJsonStructure([
            'data' => [
                'id',
                'title',
                'summary',
                'body',
                'status',
                'published_at',
                'category' => ['id', 'name'],
                'tags',
                'header_image_key',
                'header_image_url',
            ],
        ]);

    // ヘッダー画像のキーは一時置き場ではなく本置き場のものが返る
    expect($response->json('data.header_image_key'))->toStartWith('images/');
});

test('投稿のレスポンスをそのまま使って同じ記事を更新できる', function () {
    $bodyKey = pendingImageKey();

    $created = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '下書き記事',
            'summary' => '概要',
            'body' => "本文 ![](/{$bodyKey})",
            'status' => 'draft',
            'header_image_key' => pendingImageKey(),
        ])->assertStatus(201);

    // 画面が保存後に持ち越す値（本文と本置き場のヘッダー画像キー）で下書きのまま続けて保存する
    $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$created->json('data.id'), [
            'category_id' => $this->category->id,
            'title' => '書き足した下書き記事',
            'summary' => '概要',
            'body' => $created->json('data.body'),
            'status' => 'draft',
            'header_image_key' => $created->json('data.header_image_key'),
        ])->assertStatus(200);

    // 保存を繰り返しても記事は1件のまま、画像の参照も増えない
    expect(Article::count())->toBe(1);
    $article = Article::first();
    expect($article->title)->toBe('書き足した下書き記事');
    expect($article->images()->count())->toBe(2);
    expect($article->body)->toContain('images/');
    // 一時置き場のキーは本置き場のものに書き換わっている
    expect($article->body)->not->toContain($bodyKey);
});

test('adminユーザーがdraftで記事を投稿できる', function () {
    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '下書き記事',
            'summary' => 'テスト概要',
            'body' => 'テスト本文',
            'status' => 'draft',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment(['status' => 'draft']);

    $this->assertDatabaseHas('articles', [
        'title' => '下書き記事',
        'published_at' => null,
    ]);
});

test('new_tagsで新規タグが作成される', function () {
    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '新規タグ記事',
            'summary' => 'テスト概要',
            'body' => 'テスト本文',
            'status' => 'published',
            'new_tags' => ['Vue'],
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment(['name' => 'Vue']);

    $this->assertDatabaseHas('tags', ['name' => 'Vue']);
});

test('論理削除済みタグと同名のnew_tagsを送ると復活して再利用される', function () {
    $tag = Tag::create(['name' => 'Vue']);
    $tag->delete();

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '復活タグ記事',
            'summary' => 'テスト概要',
            'body' => 'テスト本文',
            'status' => 'published',
            'new_tags' => ['Vue'],
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment(['id' => $tag->id, 'name' => 'Vue']);

    $this->assertDatabaseHas('tags', ['id' => $tag->id, 'name' => 'Vue', 'deleted_at' => null]);
    expect(Tag::withTrashed()->where('name', 'Vue')->count())->toBe(1);
});

test('大文字小文字違いで既存タグに一致した場合は表記が更新される', function () {
    $tag = Tag::create(['name' => 'rEact']);

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '表記統一記事',
            'summary' => 'テスト概要',
            'body' => 'テスト本文',
            'status' => 'published',
            'new_tags' => ['React'],
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment(['id' => $tag->id, 'name' => 'React']);

    $this->assertDatabaseHas('tags', ['id' => $tag->id, 'name' => 'React']);
    expect(Tag::withTrashed()->whereRaw('LOWER(name) = ?', ['react'])->count())->toBe(1);
});

test('タグ一括取得後に別プロセスが同名タグを先に作成していても一意制約違反にならず既存タグを使う（TOCTOU対策）', function () {
    // 一括SELECTでは見つからず、Tag::create()実行の直前に別リクエストが同名タグを作成した状況を再現
    Tag::creating(function () {
        DB::table('tags')->insert([
            'name' => 'Rust',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    });

    try {
        $response = $this->actingAs($this->adminUser)
            ->postJson('/api/articles', [
                'category_id' => $this->category->id,
                'title' => '競合タグ記事',
                'summary' => 'テスト概要',
                'body' => 'テスト本文',
                'status' => 'published',
                'new_tags' => ['Rust'],
                'header_image_key' => pendingImageKey(),
            ]);
    } finally {
        Tag::flushEventListeners();
    }

    $response->assertStatus(201)
        ->assertJsonFragment(['name' => 'Rust']);

    expect(Tag::withTrashed()->where('name', 'Rust')->count())->toBe(1);
});

test('new_tagsの全角スペースは正規化され既存タグと同一視される', function () {
    Tag::create(['name' => 'Vue']);

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '全角スペース記事',
            'summary' => 'テスト概要',
            'body' => 'テスト本文',
            'status' => 'published',
            'new_tags' => ['　Vue'], // 先頭に全角スペース
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment(['name' => 'Vue']);

    expect(Tag::withTrashed()->where('name', 'Vue')->count())->toBe(1);
});

test('new_tags内で表記ゆれが重複している場合は1件にまとめられる', function () {
    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '重複タグ記事',
            'summary' => 'テスト概要',
            'body' => 'テスト本文',
            'status' => 'published',
            'new_tags' => ['React', 'react', '　React', ' React '],
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(201);

    expect(Tag::withTrashed()->whereRaw('LOWER(name) = ?', ['react'])->count())->toBe(1);

    $article = Article::where('title', '重複タグ記事')->first();
    expect($article->tags)->toHaveCount(1);
});

test('一般ユーザーは記事を投稿できない', function () {
    $response = $this->actingAs($this->generalUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(403);
});

test('未認証ユーザーは記事を投稿できない', function () {
    $response = $this->postJson('/api/articles', [
        'category_id' => $this->category->id,
        'title' => '記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'header_image_key' => pendingImageKey(),
    ]);

    $response->assertStatus(401);
});

test('必須項目が欠けている場合はバリデーションエラーになる', function () {
    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', []);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['category_id', 'title', 'summary', 'body', 'status']);
});

test('存在しないcategory_idはバリデーションエラーになる', function () {
    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => 9999,
            'title' => '記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['category_id']);
});

test('new_tagsが空白のみの場合はバリデーションエラーになる', function () {
    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'new_tags' => [' ', '　', ''],
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['new_tags.0', 'new_tags.1', 'new_tags.2']);
});

test('header_image_keyと本文中の画像が記事画像として保存される', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $headerKey = 'tmp/11111111-1111-4111-8111-111111111111.png';
    $bodyKey = 'tmp/22222222-2222-4222-8222-222222222222.png';
    $storage->put($headerKey)->put($bodyKey);

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '画像付き記事',
            'summary' => 'テスト概要',
            'body' => "テスト本文 ![](http://localhost:9002/test-bucket/{$bodyKey})",
            'status' => 'published',
            'header_image_key' => $headerKey,
        ]);

    $response->assertStatus(201);

    $article = Article::where('title', '画像付き記事')->first();

    // 一時置き場から本置き場へ移されたキーが保存される
    $this->assertDatabaseHas('article_images', [
        'article_id' => $article->id,
        'object_key' => 'images/11111111-1111-4111-8111-111111111111.png',
        'type' => 'header',
    ]);
    $this->assertDatabaseHas('article_images', [
        'article_id' => $article->id,
        'object_key' => 'images/22222222-2222-4222-8222-222222222222.png',
        'type' => 'body',
    ]);

    // 本文中の参照も本置き場のURLに書き換わる
    expect($article->body)->toBe(
        'テスト本文 ![](http://localhost:9002/test-bucket/images/22222222-2222-4222-8222-222222222222.png)'
    );

    // ストレージ側も一時置き場には残らない
    expect($storage->keys())->toBe([
        'images/11111111-1111-4111-8111-111111111111.png',
        'images/22222222-2222-4222-8222-222222222222.png',
    ]);
});

test('同じ本文画像が複数回貼られていても一度だけ移動して保存される', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $bodyKey = 'tmp/33333333-3333-4333-8333-333333333333.png';
    $storage->put($bodyKey);

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '同じ画像を2回貼った記事',
            'summary' => 'テスト概要',
            'body' => "![](/{$bodyKey}) と ![](/{$bodyKey})",
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(201);

    $article = Article::where('title', '同じ画像を2回貼った記事')->first();
    expect($article->images->where('type', 'body'))->toHaveCount(1);
    expect($article->body)->not->toContain('tmp/');
});

test('ヘッダー画像と本文に同じ一時置き場の画像を使っても保存できる', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = 'tmp/44444444-4444-4444-8444-444444444444.png';
    $storage->put($key);

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => 'ヘッダーと本文に同じ画像を使った記事',
            'summary' => 'テスト概要',
            'body' => "![](/{$key})",
            'status' => 'published',
            'header_image_key' => $key,
        ]);

    $response->assertStatus(201);

    $published = 'images/44444444-4444-4444-8444-444444444444.png';
    $article = Article::where('title', 'ヘッダーと本文に同じ画像を使った記事')->first();
    expect($response->json('data.header_image_key'))->toBe($published);
    expect($article->body)->toContain($published)->not->toContain('tmp/');
    expect($article->images->where('type', 'header')->pluck('object_key')->all())->toBe([$published]);
    expect($article->images->where('type', 'body')->pluck('object_key')->all())->toBe([$published]);
    expect($storage->keys())->toBe([$published]);
});

test('存在しない一時置き場のheader_image_keyはバリデーションエラーになる', function () {
    useMinioStorage();
    fakeImageStorage();

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => 'アップロードしていないヘッダー画像の記事',
            'summary' => 'テスト概要',
            'body' => '本文',
            'status' => 'published',
            // 形式は正しいが、アップロードされていない（または期限切れで消えた）キー
            'header_image_key' => 'tmp/55555555-5555-4555-8555-555555555555.png',
        ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);
    expect(Article::where('title', 'アップロードしていないヘッダー画像の記事')->exists())->toBeFalse();
});

test('本文に存在しない一時置き場の画像があるとバリデーションエラーになる', function () {
    useMinioStorage();
    fakeImageStorage();

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => 'アップロードしていない本文画像の記事',
            'summary' => 'テスト概要',
            'body' => '![](/tmp/66666666-6666-4666-8666-666666666666.png)',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['body']);
    expect(Article::where('title', 'アップロードしていない本文画像の記事')->exists())->toBeFalse();
});

test('本文の画像が見つからないときは、ヘッダー画像も動かさずにバリデーションエラーになる', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $headerKey = 'tmp/77777777-7777-4777-8777-777777777777.png';
    $storage->put($headerKey);

    $payload = [
        'category_id' => $this->category->id,
        'title' => '本文の画像だけ見つからない記事',
        'summary' => 'テスト概要',
        'body' => '![](/tmp/88888888-8888-4888-8888-888888888888.png)',
        'status' => 'published',
        'header_image_key' => $headerKey,
    ];

    $this->actingAs($this->adminUser)->postJson('/api/articles', $payload)
        ->assertStatus(422)
        ->assertJsonValidationErrors(['body']);

    // ヘッダー画像は一時置き場に残っている（本置き場に移っていない）
    expect($storage->keys())->toBe([$headerKey]);

    // 本文を直して同じヘッダー画像で送り直すと、保存できる
    $payload['body'] = '画像なしの本文';
    $this->actingAs($this->adminUser)->postJson('/api/articles', $payload)
        ->assertStatus(201);
});

test('アップロードされた画像が上限より大きいとバリデーションエラーになり、一時置き場から消される', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = 'tmp/99999999-9999-4999-8999-999999999999.png';
    // 署名付きURLは大きさを縛れないので、申告より大きいファイルが置かれうる
    $storage->put($key, size: GetImageUploadUrlRequest::MAX_FILE_SIZE_BYTES + 1, type: 'image/png');

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '大きすぎる画像の記事',
            'summary' => 'テスト概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => $key,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);

    expect($storage->keys())->toBe([]);
});

test('アップロードされた画像の種類がキーの拡張子と違うとバリデーションエラーになり、一時置き場から消される', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = 'tmp/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png';
    // image/png と申告して発行した URL に、HTML を置かれた場合
    $storage->put($key, type: 'text/html');

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '画像でないファイルを貼った記事',
            'summary' => 'テスト概要',
            'body' => "![](/{$key})",
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['body']);

    expect($storage->keys())->not->toContain($key)
        ->and(collect($storage->keys())->filter(fn ($k) => str_starts_with($k, 'images/'))->all())->toBe([]);
});

test('種類を画像と偽っても、中身が画像でなければバリデーションエラーになり、一時置き場から消される', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = 'tmp/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png';
    // Content-Type は PUT する人が自由に決められるので、HTML を image/png と名乗って置ける
    $storage->put($key, type: 'image/png', head: '<html><body>');

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '画像と偽ったファイルの記事',
            'summary' => 'テスト概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => $key,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);

    expect($storage->keys())->toBe([]);
});

test('確かめたあとに画像を差し替えられたら、本置き場に移さずにバリデーションエラーになる', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = 'tmp/cccccccc-cccc-4ccc-8ccc-cccccccccccc.png';
    $storage->put($key);
    // 確かめたあと、移す直前に、署名付きURLで別のファイルを置き直された場合
    $storage->beforeMove = fn (string $from) => $storage->put($from, type: 'image/png', head: '<html><body>');

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '差し替えられた画像の記事',
            'summary' => 'テスト概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => $key,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);

    // 差し替えられた中身は確かめていないので、一時置き場からも消す
    expect($storage->keys())->toBe([]);
});

test('JPEG・PNG・WebP・GIF の画像はどれも保存できる', function (string $extension) {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = "tmp/dddddddd-dddd-4ddd-8ddd-dddddddddddd.{$extension}";
    $storage->put($key);

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => "{$extension} の画像の記事",
            'summary' => 'テスト概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => $key,
        ])
        ->assertStatus(201);

    expect($storage->keys())->toBe(["images/dddddddd-dddd-4ddd-8ddd-dddddddddddd.{$extension}"]);
})->with(['jpg', 'png', 'webp', 'gif']);

test('画像の大きさは 1 バイト以上 5MB 以下だけを受け付ける', function (int $size, int $status) {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = 'tmp/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.png';
    $storage->put($key, size: $size);

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => "{$size} バイトの画像の記事",
            'summary' => 'テスト概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => $key,
        ])
        ->assertStatus($status);
})->with([
    '0 バイト' => [0, 422],
    'ちょうど 5MB' => [GetImageUploadUrlRequest::MAX_FILE_SIZE_BYTES, 201],
    '5MB + 1 バイト' => [GetImageUploadUrlRequest::MAX_FILE_SIZE_BYTES + 1, 422],
]);

test('中身がその種類の画像でなければ、どの種類でもバリデーションエラーになる', function (string $extension) {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = "tmp/12121212-1212-4121-8121-121212121212.{$extension}";
    // Content-Type はキーの拡張子に合わせて申告し、中身だけ HTML にする
    $storage->put($key, head: '<html><body>');

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => "中身が {$extension} でない記事",
            'summary' => 'テスト概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => $key,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);

    expect($storage->keys())->toBe([]);
})->with(['jpg', 'png', 'webp', 'gif']);

test('Content-Type は大文字や付加情報を含めて完全に一致したときだけ受け付ける', function (string $type) {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = 'tmp/13131313-1313-4131-8131-131313131313.png';
    // ブラウザは File.type（image/png）をそのまま送るので、ほかの書き方は受け付けない仕様にする
    $storage->put($key, type: $type, head: "\x89PNG\r\n\x1a\n\0\0\0\0");

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => "Content-Type が {$type} の記事",
            'summary' => 'テスト概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => $key,
        ])
        ->assertStatus(422);
})->with(['image/PNG', 'image/png; charset=binary']);

test('先頭を読む前に差し替えられたら、バリデーションエラーになり、一時置き場から消される', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = 'tmp/14141414-1414-4141-8141-141414141414.png';
    $storage->put($key);
    // HEAD で確かめたあと、先頭を読む前に置き直された場合
    $storage->beforeReadHead = function (string $k) use ($storage) {
        $storage->beforeReadHead = null;
        $storage->put($k, type: 'image/png', head: '<html><body>');
    };

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '先頭を読む前に差し替えられた記事',
            'summary' => 'テスト概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => $key,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);

    expect($storage->keys())->toBe([]);
});

test('コピーの途中で差し替えが見つかったら、先にコピーした画像を消し、ほかの一時置き場の画像は残す', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $headerKey = 'tmp/15151515-1515-4151-8151-151515151515.png';
    $bodyKey = 'tmp/16161616-1616-4161-8161-161616161616.png';
    $storage->put($headerKey)->put($bodyKey);
    // ヘッダー画像のコピーのあと、本文の画像をコピーする直前に、本文の画像を置き直された場合
    $storage->beforeMove = function (string $from) use ($storage, $bodyKey) {
        if ($from === $bodyKey) {
            $storage->put($bodyKey, type: 'image/png', head: '<html><body>');
        }
    };

    $payload = [
        'category_id' => $this->category->id,
        'title' => 'コピーの途中で差し替えられた記事',
        'summary' => 'テスト概要',
        'body' => "![](/{$bodyKey})",
        'status' => 'published',
        'header_image_key' => $headerKey,
    ];

    $this->actingAs($this->adminUser)->postJson('/api/articles', $payload)
        ->assertStatus(422)
        ->assertJsonValidationErrors(['body']);

    // 本置き場には何も残らず、ヘッダー画像は一時置き場に残る（差し替えられた本文の画像は消す）
    expect($storage->keys())->toBe([$headerKey]);

    // 本文を直して同じヘッダー画像で送り直すと、保存できる
    $storage->beforeMove = null;
    $payload['body'] = '画像なしの本文';
    $this->actingAs($this->adminUser)->postJson('/api/articles', $payload)->assertStatus(201);
});

test('DB の保存が失敗したら、本置き場にコピーした画像を消し、一時置き場は残して送り直せる', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $headerKey = 'tmp/18181818-1818-4181-8181-181818181818.png';
    $bodyKey = 'tmp/19191919-1919-4191-8191-191919191919.png';
    $storage->put($headerKey)->put($bodyKey);

    // 画像のコピーのあと、記事を作るところで DB が一度だけ失敗する
    $failed = false;
    Article::creating(function () use (&$failed) {
        if (! $failed) {
            $failed = true;
            throw new RuntimeException('DB の障害');
        }
    });

    $payload = [
        'category_id' => $this->category->id,
        'title' => 'DB の保存が一度失敗する記事',
        'summary' => 'テスト概要',
        'body' => "![](/{$bodyKey})",
        'status' => 'published',
        'header_image_key' => $headerKey,
    ];

    $this->actingAs($this->adminUser)->postJson('/api/articles', $payload)->assertStatus(500);

    expect($storage->keys())->toBe([$headerKey, $bodyKey]);

    // 同じ内容で送り直すと保存でき、一時置き場は消える
    $this->actingAs($this->adminUser)->postJson('/api/articles', $payload)->assertStatus(201);

    expect($storage->keys())->toBe([
        'images/18181818-1818-4181-8181-181818181818.png',
        'images/19191919-1919-4191-8191-191919191919.png',
    ]);
});

test('コピーが S3 の障害で失敗したら、先にコピーした画像を消し、一時置き場は残す', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $headerKey = 'tmp/20202020-2020-4202-8202-202020202020.png';
    $bodyKey = 'tmp/21212121-2121-4212-8212-212121212121.png';
    $storage->put($headerKey)->put($bodyKey);
    // ヘッダー画像のコピーのあと、本文の画像のコピーで S3 が失敗する
    $storage->failCopy = function (string $from) use ($bodyKey) {
        if ($from === $bodyKey) {
            throw new RuntimeException('S3 の障害');
        }
    };

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => 'コピーが失敗する記事',
            'summary' => 'テスト概要',
            'body' => "![](/{$bodyKey})",
            'status' => 'published',
            'header_image_key' => $headerKey,
        ])
        ->assertStatus(500);

    expect($storage->keys())->toBe([$headerKey, $bodyKey]);
});

test('不正な画像を消すのに失敗しても、バリデーションエラー（422）を返す', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = 'tmp/22222222-2222-4222-8222-222222222223.png';
    $storage->put($key, type: 'image/png', head: '<html><body>');
    $storage->failDelete = fn () => throw new RuntimeException('S3 の障害');

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '消せない不正な画像の記事',
            'summary' => 'テスト概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => $key,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);
});

test('ヘッダー画像と本文で同じ画像を使っても、確かめるのは一度だけ', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $key = 'tmp/17171717-1717-4171-8171-171717171717.png';
    $storage->put($key);

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '同じ画像を確かめる回数の記事',
            'summary' => 'テスト概要',
            'body' => "![](/{$key}) ![](/{$key})",
            'status' => 'published',
            'header_image_key' => $key,
        ])
        ->assertStatus(201);

    expect($storage->metadataCalls[$key])->toBe(1);
});

test('記事の更新でも、不正な画像はバリデーションエラーになり、記事は変わらない', function () {
    useMinioStorage();
    $storage = fakeImageStorage();

    $created = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '更新する記事',
            'summary' => '概要',
            'body' => '元の本文',
            'status' => 'draft',
            'header_image_key' => pendingImageKey(),
        ])->assertStatus(201);

    $key = 'tmp/ffffffff-ffff-4fff-8fff-ffffffffffff.png';
    $storage->put($key, type: 'image/png', head: '<html><body>');

    $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$created->json('data.id'), [
            'category_id' => $this->category->id,
            'title' => '更新する記事',
            'summary' => '概要',
            'body' => "![](/{$key})",
            'status' => 'draft',
            'header_image_key' => $created->json('data.header_image_key'),
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['body']);

    expect(Article::first()->body)->toBe('元の本文')
        ->and($storage->keys())->not->toContain($key);
});

test('アプリが発行した形式でないheader_image_keyはバリデーションエラーになる', function () {
    useMinioStorage();

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => '../images/secret.png',
        ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);
});

test('本文に他の記事の画像キーを書いても自分の記事の画像にはならない', function () {
    useMinioStorage();
    fakeImageStorage();
    $otherKey = 'images/44444444-4444-4444-8444-444444444444.png';

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '他人の画像を書いた記事',
            'summary' => '概要',
            'body' => "本文 ![](http://localhost:9002/test-bucket/{$otherKey})",
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    // 本文の見た目は変えない（コードブロック内の例示などを壊さないため）が、
    // この記事の画像としては登録しないので images:prune の保護対象にもならない
    $response->assertStatus(201);

    $article = Article::where('title', '他人の画像を書いた記事')->first();
    expect($article->images->where('type', 'body'))->toHaveCount(0);
    expect($article->body)->toContain($otherKey);
});

test('本置き場のキーを直接指定するheader_image_keyは拒否される', function () {
    useMinioStorage();
    fakeImageStorage();

    $response = $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            // 他人の記事が使っている本置き場のキーを横取りできないこと
            'header_image_key' => 'images/44444444-4444-4444-8444-444444444444.png',
        ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);
});

// index
test('記事一覧が取得できる', function () {
    $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '公開記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->getJson('/api/articles');

    $response->assertStatus(200)
        ->assertJsonStructure(['data', 'meta' => ['current_page', 'total']])
        ->assertJsonFragment(['title' => '公開記事']);
});

test('記事一覧のレスポンス構造が正しい', function () {
    $tag = Tag::first();
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '構造確認記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $article->headerImage()->create(['object_key' => 'images/66666666-6666-4666-8666-666666666666.png', 'type' => 'header']);
    $article->tags()->sync([$tag->id]);

    $response = $this->getJson('/api/articles');

    $response->assertStatus(200)
        ->assertJsonStructure([
            'data' => [
                '*' => [
                    'id',
                    'title',
                    'summary',
                    'header_image',
                    'published_at',
                    'updated_at',
                    'user' => ['id', 'name'],
                    'category' => ['id', 'name'],
                    'tags' => [['id', 'name']],
                ],
            ],
            'meta' => ['current_page', 'last_page', 'total'],
        ])
        ->assertJsonMissing(['body' => '本文'])
        ->assertJsonMissing(['status' => 'published'])
        ->assertJsonMissing(['pivot']);
});

test('draft記事は一覧に含まれない', function () {
    $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '下書き記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'draft',
    ]);

    $response = $this->getJson('/api/articles');

    $response->assertStatus(200)
        ->assertJsonMissing(['title' => '下書き記事']);
});

test('keywordでタイトル検索できる', function () {
    $this->adminUser->articles()->createMany([
        ['category_id' => $this->category->id, 'title' => 'Laravel入門', 'summary' => '概要', 'body' => '本文', 'status' => 'published', 'published_at' => now()],
        ['category_id' => $this->category->id, 'title' => 'PHP基礎',    'summary' => '概要', 'body' => '本文', 'status' => 'published', 'published_at' => now()],
    ]);

    $response = $this->getJson('/api/articles?keyword=Laravel');

    $response->assertStatus(200)
        ->assertJsonFragment(['title' => 'Laravel入門'])
        ->assertJsonMissing(['title' => 'PHP基礎']);
});

test('categoriesで絞り込める', function () {
    $other = Category::create(['name' => '別カテゴリ']);

    $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '対象記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $this->adminUser->articles()->create([
        'category_id' => $other->id,
        'title' => '別カテゴリ記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->getJson('/api/articles?categories[]='.$this->category->id);

    $response->assertStatus(200)
        ->assertJsonFragment(['title' => '対象記事'])
        ->assertJsonMissing(['title' => '別カテゴリ記事']);
});

test('tagsで絞り込める', function () {
    $tags = Tag::all();

    $articleWithTag = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => 'タグあり記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $articleWithTag->tags()->sync([$tags->first()->id]);

    $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => 'タグなし記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->getJson('/api/articles?tags[]='.$tags->first()->id);

    $response->assertStatus(200)
        ->assertJsonFragment(['title' => 'タグあり記事'])
        ->assertJsonMissing(['title' => 'タグなし記事']);
});

test('author_idで絞り込める', function () {
    $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '管理者の記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $this->generalUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '一般ユーザーの記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->getJson('/api/articles?author_id='.$this->adminUser->id);

    $response->assertStatus(200)
        ->assertJsonFragment(['title' => '管理者の記事'])
        ->assertJsonMissing(['title' => '一般ユーザーの記事']);
});

test('sort=latestで公開日降順になる', function () {
    $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '古い記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now()->subDay(),
    ]);
    $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '新しい記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->getJson('/api/articles?sort=latest');

    $titles = collect($response->json('data'))->pluck('title');
    expect($titles->first())->toBe('新しい記事');
});

test('sort=popularでreaction数降順になる', function () {
    $articleA = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => 'reaction少ない記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $articleB = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => 'reaction多い記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now()->subDay(),
    ]);

    Reaction::create(['user_id' => $this->generalUser->id, 'article_id' => $articleB->id, 'type' => 'like']);

    $response = $this->getJson('/api/articles?sort=popular');

    $titles = collect($response->json('data'))->pluck('title');
    expect($titles->first())->toBe('reaction多い記事');
});

test('like_countはlike以外のreactionを数えない', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => 'reaction種別の記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    Reaction::create(['user_id' => $this->generalUser->id, 'article_id' => $article->id, 'type' => Reaction::TYPE_LIKE]);
    Reaction::create(['user_id' => $this->generalUser->id, 'article_id' => $article->id, 'type' => Reaction::TYPE_BAD]);
    Reaction::create(['user_id' => $this->generalUser->id, 'article_id' => $article->id, 'type' => Reaction::TYPE_BOOKMARK]);

    $index = collect($this->getJson('/api/articles')->json('data'))
        ->firstWhere('title', 'reaction種別の記事');
    expect($index['like_count'])->toBe(1);

    $this->getJson("/api/articles/{$article->id}")
        ->assertJsonPath('data.like_count', 1);
});

// 削除用テスト
test('自分の投稿記事を削除', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '削除する記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->actingAs($this->adminUser)
        ->deleteJson('/api/articles/'.$article->id);

    $response->assertStatus(204);
    $this->assertSoftDeleted('articles', ['id' => $article->id]);
});

test('他ユーザの記事は削除できない', function () {
    $article = $this->subAdminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => 'subAdominUserが作った記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->actingAs($this->adminUser)
        ->deleteJson('/api/articles/'.$article->id);

    $response->assertStatus(403);
    $this->assertDatabaseHas('articles', ['id' => $article->id]);
});

test('未認証ユーザーは記事を削除できない', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '削除できない記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->deleteJson('/api/articles/'.$article->id);

    $response->assertStatus(401);
    $this->assertDatabaseHas('articles', ['id' => $article->id]);
});

test('存在しない記事の削除は404になる', function () {
    // authorize()内でfindしていた頃は、exists検証に到達せず403を返していた
    $response = $this->actingAs($this->adminUser)
        ->deleteJson('/api/articles/999999');

    $response->assertStatus(404);
});

test('論理削除済み記事の削除は404になる', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '削除済み記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $article->delete();

    $response = $this->actingAs($this->adminUser)
        ->deleteJson('/api/articles/'.$article->id);

    $response->assertStatus(404);
});

test('一般ユーザーは記事を削除できない', function () {
    $article = $this->generalUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '一般ユーザーの記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    // 書き手本人であっても、投稿できるロールでなければミドルウェアで弾かれる
    $response = $this->actingAs($this->generalUser)
        ->deleteJson('/api/articles/'.$article->id);

    $response->assertStatus(403);
    $this->assertDatabaseHas('articles', ['id' => $article->id]);
});

// 記事表示show（記事ページ）
test('未認証でも表示可能', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '公開記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->getJson('/api/articles/'.$article->id);

    $response->assertStatus(200)
        ->assertJsonFragment(['title' => '公開記事'])
        // summaryとupdated_atは、フロントが記事ページの説明文（meta description）と構造化データに使う
        ->assertJsonFragment(['summary' => '概要'])
        ->assertJsonStructure(['data' => ['id', 'title', 'summary', 'body', 'published_at', 'updated_at', 'user', 'category', 'tags', 'like_count', 'images']]);
});

test('記事が非公開の場合表示不可', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '非表示記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'draft',
        'published_at' => null,
    ]);

    $response = $this->getJson('/api/articles/'.$article->id);

    $response->assertStatus(404);
});

test('記事が削除されている場合も非表示', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '非表示記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $article->delete();

    $response = $this->getJson('/api/articles/'.$article->id);

    $response->assertStatus(404);
});

test('そもそも記事がない場合も非表示', function () {
    $response = $this->getJson('/api/articles/1');

    $response->assertStatus(404);
});

// 記事更新update
test('自分の投稿記事を更新できる', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '更新前タイトル',
        'summary' => '更新前概要',
        'body' => '更新前本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '更新後タイトル',
            'summary' => '更新後概要',
            'body' => '更新後本文',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(200)
        ->assertJsonFragment(['title' => '更新後タイトル'])
        ->assertJsonStructure([
            'data' => [
                'id',
                'title',
                'summary',
                'body',
                'status',
                'published_at',
                'category' => ['id', 'name'],
                'tags',
                'header_image_key',
                'header_image_url',
            ],
        ]);

    $this->assertDatabaseHas('articles', [
        'id' => $article->id,
        'title' => '更新後タイトル',
        'body' => '更新後本文',
    ]);
});

test('draft記事も本人であれば更新できる', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '下書き記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'draft',
    ]);

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '下書きのまま更新',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'draft',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(200)
        ->assertJsonFragment(['status' => 'draft']);

    $this->assertDatabaseHas('articles', [
        'id' => $article->id,
        'title' => '下書きのまま更新',
        'published_at' => null,
    ]);
});

test('draftからpublishedへの更新でpublished_atが設定される', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '公開する記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'draft',
    ]);

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '公開する記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(200);
    expect($article->fresh()->published_at)->not->toBeNull();
});

test('公開済み記事を更新してもpublished_atは初回公開日のまま維持される', function () {
    $publishedAt = now()->subDays(3);
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '公開済み記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => $publishedAt,
    ]);

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '公開済み記事を編集',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(200);
    expect($article->fresh()->published_at->timestamp)->toBe($publishedAt->timestamp);
});

test('更新時にリクエストへ含めなかったタグは外れる', function () {
    $tags = Tag::all();
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => 'タグ付き記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $article->tags()->sync($tags->pluck('id')->toArray());

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => 'タグ付き記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'tags' => [$tags->first()->id],
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(200);
    expect($article->fresh()->tags->pluck('id')->toArray())->toBe([$tags->first()->id]);
});

test('更新時にtagsを空で送ると全てのタグが外れる', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => 'タグ付き記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $article->tags()->sync(Tag::pluck('id')->toArray());

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => 'タグ付き記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(200);
    expect($article->fresh()->tags)->toHaveCount(0);
});

test('更新時のnew_tagsで新規タグが作成され記事に紐づく', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => 'タグ追加記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => 'タグ追加記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'new_tags' => ['Svelte'],
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(200)
        ->assertJsonFragment(['name' => 'Svelte']);

    $this->assertDatabaseHas('tags', ['name' => 'Svelte']);
    expect($article->fresh()->tags->pluck('name')->toArray())->toBe(['Svelte']);
});

test('更新時にヘッダー画像が差し替えられ、旧画像は論理削除される', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $oldKey = 'images/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png';
    $newTmpKey = 'tmp/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png';
    $newKey = 'images/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png';
    $storage->put($oldKey)->put($newTmpKey);

    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '画像差し替え記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $oldImage = $article->images()->create(['object_key' => $oldKey, 'type' => 'header']);

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '画像差し替え記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => $newTmpKey,
        ]);

    $response->assertStatus(200)
        ->assertJsonFragment(['header_image_key' => $newKey]);

    $this->assertSoftDeleted('article_images', ['id' => $oldImage->id]);
    $this->assertDatabaseHas('article_images', [
        'article_id' => $article->id,
        'object_key' => $newKey,
        'type' => 'header',
        'deleted_at' => null,
    ]);

    // 旧画像の実体は消さない（参照が外れた分は images:prune が回収する）
    expect($storage->keys())->toBe([$oldKey, $newKey]);
});

test('更新時にヘッダー画像を据え置くと同じキーのまま行も増えない', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $headerKey = 'images/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png';
    $storage->put($headerKey);

    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '据え置き記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $image = $article->images()->create(['object_key' => $headerKey, 'type' => 'header']);

    $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '据え置き記事（更新後）',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            // 変更しない場合はGETで返ってきた本置き場のキーがそのまま送られてくる
            'header_image_key' => $headerKey,
        ]);

    expect($article->images()->count())->toBe(1);
    expect($article->images()->first()->id)->toBe($image->id);
});

test('更新で本文から画像を消すと参照が外れる', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $keptTmp = 'tmp/cccccccc-cccc-4ccc-8ccc-cccccccccccc.png';
    $removedTmp = 'tmp/dddddddd-dddd-4ddd-8ddd-dddddddddddd.png';
    $kept = 'images/cccccccc-cccc-4ccc-8ccc-cccccccccccc.png';
    $removed = 'images/dddddddd-dddd-4ddd-8ddd-dddddddddddd.png';
    $storage->put($keptTmp)->put($removedTmp);

    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '本文画像の記事',
        'summary' => '概要',
        'body' => "![](/{$keptTmp}) ![](/{$removedTmp})",
        'status' => 'published',
        'published_at' => now(),
    ]);
    $article->images()->createMany([
        ['object_key' => $kept, 'type' => 'body'],
        ['object_key' => $removed, 'type' => 'body'],
    ]);
    // 作成時の移動を再現しておく
    $storage->move($keptTmp, $kept);
    $storage->move($removedTmp, $removed);

    $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '本文画像の記事',
            'summary' => '概要',
            // 片方だけ残した本文を送る
            'body' => "![](http://localhost:9002/test-bucket/{$kept})",
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ])->assertStatus(200);

    expect($article->images()->where('type', 'body')->pluck('object_key')->all())->toBe([$kept]);
    $this->assertSoftDeleted('article_images', ['object_key' => $removed]);
});

test('更新で本文に画像を足すと一時置き場から移されて参照が増える', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $tmpKey = 'tmp/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.png';
    $key = 'images/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.png';
    $storage->put($tmpKey);

    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '画像を足す記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '画像を足す記事',
            'summary' => '概要',
            'body' => "本文 ![](http://localhost:9002/test-bucket/{$tmpKey})",
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ])->assertStatus(200);

    expect($article->images()->where('type', 'body')->pluck('object_key')->all())->toBe([$key]);
    // 本文中の参照も本置き場に書き換わる
    expect($article->fresh()->body)->toContain($key);
    expect($article->fresh()->body)->not->toContain('tmp/');
    expect($storage->keys())->toContain($key);
});

test('更新時にheader_image_keyを省略するとバリデーションエラーになる', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $image = $article->images()->create([
        'object_key' => 'images/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png',
        'type' => 'header',
    ]);

    // フロントの送り忘れでヘッダー画像が黙って外れないよう、必須にしている
    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
        ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);

    $this->assertDatabaseHas('article_images', ['id' => $image->id, 'deleted_at' => null]);
});

test('header_image_keyにnullを指定するとバリデーションエラーになる', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    // ヘッダー画像の削除は認めない（画像なしの記事は存在しない前提）
    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => null,
        ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['header_image_key']);
});

test('publishedからdraftへ戻してもpublished_atは維持される', function () {
    $publishedAt = now()->subDays(3);
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '公開済み記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => $publishedAt,
    ]);

    $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '下書きに戻した記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'draft',
            'header_image_key' => pendingImageKey(),
        ])->assertStatus(200);

    $article->refresh();

    // 再公開したときに初回公開日へ戻せるよう、下書きに戻しても消さない
    expect($article->status)->toBe('draft');
    expect($article->published_at->timestamp)->toBe($publishedAt->timestamp);
});

test('他ユーザの記事は更新できない', function () {
    $article = $this->subAdminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => 'subAdminUserが作った記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '乗っ取りタイトル',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(403);
    $this->assertDatabaseHas('articles', ['id' => $article->id, 'title' => 'subAdminUserが作った記事']);
});

test('存在しない記事の更新は404になる', function () {
    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/9999', [
            'category_id' => $this->category->id,
            'title' => '記事',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(404);
});

test('論理削除済み記事の更新は404になる', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '削除済み記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);
    $article->delete();

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '復活させたいタイトル',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(404);
});

test('一般ユーザーは記事を更新できない', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '更新されない記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->actingAs($this->generalUser)
        ->putJson('/api/articles/'.$article->id, [
            'category_id' => $this->category->id,
            'title' => '更新後タイトル',
            'summary' => '概要',
            'body' => '本文',
            'status' => 'published',
            'header_image_key' => pendingImageKey(),
        ]);

    $response->assertStatus(403);
    $this->assertDatabaseHas('articles', ['id' => $article->id, 'title' => '更新されない記事']);
});

test('未認証ユーザーは記事を更新できない', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '更新されない記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->putJson('/api/articles/'.$article->id, [
        'category_id' => $this->category->id,
        'title' => '更新後タイトル',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'header_image_key' => pendingImageKey(),
    ]);

    $response->assertStatus(401);
    $this->assertDatabaseHas('articles', ['id' => $article->id, 'title' => '更新されない記事']);
});

test('更新時に必須項目が欠けている場合はバリデーションエラーになる', function () {
    $article = $this->adminUser->articles()->create([
        'category_id' => $this->category->id,
        'title' => '記事',
        'summary' => '概要',
        'body' => '本文',
        'status' => 'published',
        'published_at' => now(),
    ]);

    $response = $this->actingAs($this->adminUser)
        ->putJson('/api/articles/'.$article->id, []);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['category_id', 'title', 'summary', 'body', 'status']);
});

test('保存済みのキーは実行時の設定に従った表示用URLになる', function () {
    useMinioStorage();
    $storage = fakeImageStorage();
    $tmpKey = 'tmp/55555555-5555-4555-8555-555555555555.png';
    $storage->put($tmpKey);

    $this->actingAs($this->adminUser)
        ->postJson('/api/articles', [
            'category_id' => $this->category->id,
            'title' => '画像付き記事',
            'summary' => 'テスト概要',
            'body' => 'テスト本文',
            'status' => 'published',
            'header_image_key' => $tmpKey,
        ])->assertStatus(201);

    $article = Article::where('title', '画像付き記事')->first();
    $key = 'images/55555555-5555-4555-8555-555555555555.png';

    // DBはキーだけを持つので、同じレコードでも設定を変えればURLが切り替わる
    expect($this->getJson("/api/articles/{$article->id}")->json('data.images.0.url'))
        ->toBe("http://localhost:9002/test-bucket/{$key}");

    // 本番相当の設定に差し替える（クライアントはインスタンス内で使い回されるため作り直す）
    useProductionS3Storage();
    fakeImageStorage();

    expect($this->getJson("/api/articles/{$article->id}")->json('data.images.0.url'))
        ->toBe("https://prod-bucket.s3.ap-northeast-1.amazonaws.com/{$key}");
});

test('いいね数と公開日時が同じ記事が並んでも、ページ送りで重複や抜けが出ない', function (string $sort) {
    $articles = Article::factory()->count(12)->published('2026-12-01 00:00:00')->create();

    $ids = collect(range(1, 4))->flatMap(
        fn (int $page) => $this->getJson("/api/articles?sort={$sort}&per_page=3&page={$page}")
            ->assertOk()
            ->json('data.*.id')
    );

    expect($ids->all())->toBe($articles->pluck('id')->sortDesc()->values()->all());
})->with(['latest', 'popular']);

test('人気順は、いいね数が同じなら公開日時の新しい順に並べる', function () {
    $old = Article::factory()->published('2026-11-01 00:00:00')->create();
    $liked = Article::factory()->published('2026-10-01 00:00:00')->create();
    $new = Article::factory()->published('2026-12-01 00:00:00')->create();
    $older = Article::factory()->published('2026-09-01 00:00:00')->create();
    Reaction::create(['user_id' => User::factory()->create()->id, 'article_id' => $liked->id, 'type' => Reaction::TYPE_LIKE]);

    $this->getJson('/api/articles?sort=popular')->assertOk()
        ->assertJsonPath('data.*.id', [$liked->id, $new->id, $old->id, $older->id]);
});
