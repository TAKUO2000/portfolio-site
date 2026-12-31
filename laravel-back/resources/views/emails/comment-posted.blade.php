{{-- テキストのメールなので、HTML のエスケープはしない --}}
記事に{{ $comment->parent_id === null ? 'コメント' : '返信' }}が付きました。

記事：{!! $comment->article->title !!}
{!! $url !!}

書いた人：{!! $comment->user?->name ?? '退会したユーザー' !!}

内容：
{!! $comment->body !!}
