<?php

namespace App\Providers;

use App\Services\ImageStorage;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // 画像1件ごとに表示用URLを組み立てるため、内部のS3Clientを使い回せるようにする
        $this->app->singleton(ImageStorage::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        ResetPassword::createUrlUsing(function (object $notifiable, string $token) {
            // FEの再設定画面（nextjs-front/app/auth/password-reset/[token]）へのリンク
            return config('app.frontend_url')."/auth/password-reset/$token?email=".urlencode($notifiable->getEmailForPasswordReset());
        });

        // 問い合わせ（POST /api/contact）。throttle:5,1 のように数字で書くと、同じ書き方の会員登録などと
        // 回数を共有してしまうため、専用の制限にする。少しずつ送り続けられないよう、1日の上限も付ける
        RateLimiter::for('contact', fn (Request $request) => [
            Limit::perMinute(5)->by('minute:' . $request->ip()),
            Limit::perDay(20)->by('day:' . $request->ip()),
        ]);

        // コメントと返信の投稿（合わせて数える）。ログインが要るので、ユーザーごとに数える
        RateLimiter::for('comments', fn (Request $request) => [
            Limit::perMinute(5)->by('minute:' . $request->user()->id),
            Limit::perDay(50)->by('day:' . $request->user()->id),
        ]);
        // コメントの編集と削除。何件かを続けて直したり消したりできるよう、投稿より緩くする
        RateLimiter::for('comment-changes', fn (Request $request) => Limit::perMinute(30)->by($request->user()->id));
    }
}
