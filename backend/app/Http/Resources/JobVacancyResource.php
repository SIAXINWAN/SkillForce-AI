<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class JobVacancyResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'requirements' => $this->requirements,
            'location' => $this->location,
            'employment_type' => $this->employment_type,
            'contract_duration' => $this->contract_duration ? (int) $this->contract_duration : null,
            'salary_min' => $this->salary_min !== null ? (float) $this->salary_min : null,
            'salary_max' => $this->salary_max !== null ? (float) $this->salary_max : null,
            'status' => $this->status,
            'closing_date' => $this->closing_date?->format('Y-m-d'),
            'company' => $this->whenLoaded('company', fn() => [
                'id' => $this->company->id,
                'name' => $this->company->companyProfile?->company_name ?? $this->company->name,
            ]),
            'assessment_modules' => $this->whenLoaded(
                'assessmentModules',
                fn() =>
                $this->assessmentModules->map(fn($m) => [
                    'id' => $m->id,
                    'name' => $m->name,
                    'description' => $m->description,
                    'evaluation_engine' => $m->evaluation_engine ?? 'teachable_machine',
                    'weight' => (int) $m->pivot->weight,
                    'is_required' => (bool) $m->pivot->is_required,
                    'attempt_limit' => $m->pivot->attempt_limit ?? 'one',
                    'result_policy' => $m->pivot->attempt_limit === 'many' ? ($m->pivot->result_policy ?? 'last') : null,
                    'notify_student_before_retake' => (bool) ($m->pivot->notify_student_before_retake ?? false),
                ])->values()
            ),
            'applications_count' => $this->whenCounted('applications'),
            'has_applied' => $this->when(isset($this->has_applied), fn() => (bool) $this->has_applied
                || $this->applications?->contains(fn ($application) => $application->status !== 'withdrawn') === true),
            'my_application_id' => $this->whenLoaded('applications', fn() => $this->applications->firstWhere('status', '!=', 'withdrawn')?->id
                ?? $this->applications->first()?->id),
            'my_application_status' => $this->whenLoaded('applications', function () {
                $status = $this->applications->firstWhere('status', '!=', 'withdrawn')?->status;
                if (!$status) {
                    return null;
                }
                // "hold_kiv" is internal: students always see it as pending
                return $status === 'hold_kiv' ? 'pending' : $status;
            }),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
