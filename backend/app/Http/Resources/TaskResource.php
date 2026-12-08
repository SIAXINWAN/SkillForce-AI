<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TaskResource extends JsonResource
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
            'company' => $this->whenLoaded('clientOrder', fn() => [
                'id' => $this->clientOrder->company?->id,
                'name' => $this->clientOrder->company?->companyProfile?->company_name
                    ?? $this->clientOrder->company?->name
                    ?? 'Company',
            ]),
            'worker' => $this->whenLoaded('worker', fn() => [
                'id' => $this->worker->id,
                'student_name' => $this->worker->student?->name,
                'student_id' => $this->worker->student_id,
                'status' => $this->worker->status,
                'availability' => $this->worker->availability,
            ]),
            'reviews' => $this->whenLoaded('reviews', fn() =>
            $this->reviews->map(fn($r) => [
                'id' => $r->id,
                'decision' => $r->decision,
                'feedback' => $r->feedback,
                'rating' => $r->rating,
                'reviewed_at' => $r->reviewed_at?->toISOString(),
                'reviewer' => $r->reviewer?->name,
            ])->values()
            ),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
