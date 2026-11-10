<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssignmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'details' => $this->details,
            'status' => $this->status,
            'progress_percent' => (int) $this->progress_percent,
            'dispatch_date' => $this->dispatch_date?->format('Y-m-d'),
            'dispatch_notes' => $this->dispatch_notes,
            'student_notes' => $this->student_notes,
            'submitted_at' => $this->submitted_at?->toISOString(),
            'order' => $this->whenLoaded('clientOrder', fn() => [
                'id' => $this->clientOrder->id,
                'title' => $this->clientOrder->title,
                'client_name' => $this->clientOrder->client_name,
                'status' => $this->clientOrder->status,
            ]),
            'worker' => $this->whenLoaded('worker', fn() => [
                'id' => $this->worker->id,
                'student_name' => $this->worker->student?->name,
                'status' => $this->worker->status,
                'availability' => $this->worker->availability,
            ]),
            'reviews' => $this->whenLoaded('reviews', fn() => $this->reviews->map(fn($r) => [
                'id' => $r->id,
                'decision' => $r->decision,
                'feedback' => $r->feedback,
                'rating' => $r->rating,
                'reviewed_at' => $r->reviewed_at?->toISOString(),
            ])),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
