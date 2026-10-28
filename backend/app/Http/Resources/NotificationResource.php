<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $job = $this->application?->jobVacancy;

        return [
            'id' => $this->id,
            'title' => $this->title,
            'message' => $this->message,
            'read' => $this->read_at !== null,
            'application_id' => $this->application_id,
            'job_title' => $job?->title,
            'company_name' => $job?->company?->companyProfile?->company_name ?? $job?->company?->name,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
