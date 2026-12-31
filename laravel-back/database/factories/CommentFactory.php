<?php

namespace Database\Factories;

use App\Models\Article;
use App\Models\Comment;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Comment>
 */
class CommentFactory extends Factory
{
    public function definition(): array
    {
        return [
            'article_id' => Article::factory(),
            'user_id'    => User::factory(),
            'parent_id'  => null,
            'body'       => fake()->realText(50),
            'edited_at'  => null,
        ];
    }

    /** 指定したコメントへの返信にする */
    public function replyTo(Comment $parent): static
    {
        return $this->state(fn () => [
            'article_id' => $parent->article_id,
            'parent_id'  => $parent->id,
        ]);
    }
}
