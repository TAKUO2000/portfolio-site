<?php

namespace App\Mail;

use App\Models\Comment;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * 記事にコメントか返信が付いたことを、運営者に知らせるメール。
 * 本番にはキューのワーカーがいないため、ShouldQueue は付けない（付けると送られない）
 */
class CommentPosted extends Mailable
{
    public function __construct(public Comment $comment) {}

    public function envelope(): Envelope
    {
        $kind = $this->comment->parent_id === null ? 'コメント' : '返信';

        return new Envelope(subject: "【{$kind}】{$this->comment->article->title}");
    }

    public function content(): Content
    {
        return new Content(
            text: 'emails.comment-posted',
            with: ['url' => config('app.frontend_url') . "/articles/{$this->comment->article_id}"],
        );
    }
}
