<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('article_id')->constrained()->cascadeOnDelete();
            // 退会した人のコメントは、書いた人が分からない形で残す
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            // 返信先のコメント。返信は1段だけなので、返信を親にすることはない。親を消すと返信も消える
            $table->foreignId('parent_id')->nullable()->constrained('comments')->cascadeOnDelete();
            $table->text('body');
            // 本文を書き換えた日時。「編集済み」の表示に使う（updated_at は本文以外の変更でも変わるため分ける）
            $table->timestamp('edited_at')->nullable();
            $table->timestamps();
            // 記事ごとの一覧（返信を除いて id の順）で使う
            $table->index(['article_id', 'parent_id', 'id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('comments');
    }
};
