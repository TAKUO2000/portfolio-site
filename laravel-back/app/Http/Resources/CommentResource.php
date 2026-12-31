<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CommentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'         => $this->id,
            'parent_id'  => $this->parent_id,
            'body'       => $this->body,
            // だれでも読めるので、書いた人は id と名前だけを返す。退会した人は null
            'user'       => $this->user ? ['id' => $this->user->id, 'name' => $this->user->name] : null,
            'created_at' => $this->created_at,
            'edited_at'  => $this->edited_at,
            // 返信には返信が付かないので、返信のときは返さない
            'replies'    => $this->when(
                $this->parent_id === null,
                fn () => self::collection($this->replies),
            ),
        ];
    }
}
