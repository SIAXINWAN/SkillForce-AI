<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $job = $this->application?->jobVacancy;
        $isCompany = $request->user()?->role === 'company';
        $read = $isCompany ? ($this->company_read_at !== null) : ($this->read_at !== null);

        return [
            'id' => $this->id,
            'type' => $this->type,
            'title' => $this->title,
            'message' => $this->message,
            'read' => $read,
            'application_id' => $this->application_id,
            'job_title' => $job?->title,
            'company_name' => $job?->company?->companyProfile?->company_name ?? $job?->company?->name,
            'student_name' => $this->application?->student?->name,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
