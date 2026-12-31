<?php

namespace App\Http\Controllers;

use App\Http\Requests\IndexCommentRequest;
use App\Http\Requests\StoreCommentRequest;
use App\Http\Requests\UpdateCommentRequest;
use App\Http\Resources\CommentResource;
use App\Mail\CommentPosted;
use App\Models\Comment;
use App\Services\CommentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Mail;

use function Illuminate\Support\defer;

/** 公開記事へのコメント。読むのはだれでも、書くのはメールアドレスを確認したユーザーだけ */
class CommentController extends Controller
{
    public function __construct(private CommentService $commentService) {}

    public function index(IndexCommentRequest $request, int $id): AnonymousResourceCollection
    {
        $result = $this->commentService->index($id, $request->integer('after'));

        return CommentResource::collection($result['comments'])->additional(['meta' => [
            'next_after' => $result['next_after'],
            'total'      => $result['total'],
        ]]);
    }

    public function store(StoreCommentRequest $request, int $id): JsonResponse
    {
        $comment = $this->commentService->store($request->user(), $id, $request->validated());

        // 管理者が自分で書いたものは知らせない。書いた人を待たせないよう、応答を返したあとに送る
        // （失敗しても書き込みには影響せず、ログに残る）
        if ($request->user()->role !== 'admin') {
            defer(fn () => Mail::to(config('mail.contact_to'))->send(new CommentPosted($comment)));
        }

        return (new CommentResource($comment))->response()->setStatusCode(201);
    }

    public function update(UpdateCommentRequest $request, Comment $comment): CommentResource
    {
        return new CommentResource(
            $this->commentService->update($comment, $request->validated()['body'])
        );
    }

    public function destroy(Comment $comment): Response
    {
        Gate::authorize('delete', $comment);

        $this->commentService->delete($comment);

        return response()->noContent();
    }
}
