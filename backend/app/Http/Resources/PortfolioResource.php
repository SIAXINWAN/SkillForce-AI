<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PortfolioResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'rating' => $this->rating,
            'feedback' => $this->feedback,
            'completed_at' => $this->completed_at?->toISOString(),
            'order_assignment_id' => $this->order_assignment_id,
            'company' => $this->whenLoaded('company', fn() => [
                'id' => $this->company->id,
                'name' => $this->company->companyProfile?->company_name ?? $this->company->name,
            ]),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
