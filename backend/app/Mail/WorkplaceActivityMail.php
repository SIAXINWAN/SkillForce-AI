<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class WorkplaceActivityMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $emailSubject,
        public string $greetingName,
        public string $headline,
        public string $bodyMessage,
        public array $metaRows = [],
        public ?string $actionLabel = null,
        public ?string $actionUrl = null
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->emailSubject,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.workplace_activity',
            text: 'emails.plain.workplace_activity',
            with: [
                'subject' => $this->emailSubject,
                'greetingName' => $this->greetingName,
                'headline' => $this->headline,
                'bodyMessage' => $this->bodyMessage,
                'metaRows' => $this->metaRows,
                'actionLabel' => $this->actionLabel,
                'actionUrl' => $this->actionUrl,
            ],
        );
    }
}
