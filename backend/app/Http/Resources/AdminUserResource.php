<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminUserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'status' => $this->status,
            'institution' => $this->studentProfile?->institution,
            'programme' => $this->studentProfile?->programme,
            'company_name' => $this->companyProfile?->company_name,
            'industry' => $this->companyProfile?->industry,
            'applications_count' => $this->when(
                $this->role === 'student',
                fn () => (int) $this->applications_count
            ),
            'jobs_count' => $this->when(
                $this->role === 'company',
                fn () => (int) $this->job_vacancies_count
            ),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}