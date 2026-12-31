<?php

namespace App\Mail;

use App\Models\Contact;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * 問い合わせが届いたことを、運営者に知らせるメール。
 * 本番にはキューのワーカーがいないため、ShouldQueue は付けない（付けると送られない）
 */
class ContactReceived extends Mailable
{
    public function __construct(public Contact $contact) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            // 送信元は SES で許可した no-reply のまま、返信だけが問い合わせた人に届くようにする
            replyTo: [new Address($this->contact->email, $this->contact->name)],
            subject: '【お問い合わせ】' . ($this->contact->subject ?? '件名なし'),
        );
    }

    public function content(): Content
    {
        return new Content(text: 'emails.contact-received');
    }
}
