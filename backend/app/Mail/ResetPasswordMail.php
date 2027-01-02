<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ResetPasswordMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public string $resetUrl
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: '[Talentry] Reset Your Password',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.reset_password',
            text: 'emails.plain.reset_password',
            with: [
                'recipientName' => $this->user->name,
                'resetUrl' => $this->resetUrl,
                'expiresInMinutes' => 60,
            ],
        );
    }
}
