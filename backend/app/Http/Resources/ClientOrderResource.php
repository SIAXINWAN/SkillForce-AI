<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ClientOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'client_name' => $this->client_name,
            'client_contact' => $this->client_contact,
            'title' => $this->title,
            'description' => $this->description,
            'location' => $this->location,
            'scheduled_date' => $this->scheduled_date?->format('Y-m-d'),
            'deadline' => $this->deadline?->format('Y-m-d'),
            'status' => $this->status,
            'assignments_count' => $this->whenCounted('assignments'),
            'assignments' => $this->whenLoaded(
                'assignments',
                fn() =>
                AssignmentResource::collection($this->assignments)->resolve()
            ),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
