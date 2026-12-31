<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** 問い合わせフォーム（/contact）から届いた内容。保存する項目を増やすときは、プライバシーポリシーも直す */
class Contact extends Model
{
    protected $fillable = ['name', 'email', 'subject', 'body'];
}
