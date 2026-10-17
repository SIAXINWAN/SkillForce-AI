<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ApplicationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status,
            'cover_note' => $this->cover_note,
            'job_match_percent' => $this->job_match_percent !== null ? (float) $this->job_match_percent : null,
            // Internal notes are only visible to the company
            'company_notes' => $this->when($request->user()?->isCompany(), $this->company_notes),

            'job' => $this->whenLoaded('jobVacancy', fn() => [
                'id' => $this->jobVacancy->id,
                'title' => $this->jobVacancy->title,
                'employment_type' => $this->jobVacancy->employment_type,
                'company_name' => $this->jobVacancy->company?->companyProfile?->company_name
                    ?? $this->jobVacancy->company?->name,
            ]),

            'student' => $this->whenLoaded('student', fn() => [
                'id' => $this->student->id,
                'name' => $this->student->name,
                'email' => $this->student->email,
                'phone' => $this->student->studentProfile?->phone,
                'institution' => $this->student->studentProfile?->institution,
                'programme' => $this->student->studentProfile?->programme,
                'graduation_year' => $this->student->studentProfile?->graduation_year,
                'skills' => $this->student->studentProfile?->skills ?? [],
            ]),

            'assessment_results' => $this->whenLoaded(
                'assessmentResults',
                fn() =>
                $this->assessmentResults->map(fn($r) => [
                    'assessment_module_id' => $r->assessment_module_id,
                    'module_name' => $r->assessmentModule?->name,
                    'prediction_confidence' => (float) $r->prediction_confidence,
                    'skillcam_score' => (float) $r->skillcam_score,
                    'passed' => (bool) $r->passed,
                    'completed_at' => $r->completed_at?->toISOString(),
                ])->values()
            ),

            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
