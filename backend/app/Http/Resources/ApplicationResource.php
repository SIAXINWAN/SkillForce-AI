<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ApplicationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isCompany = (bool) $request->user()?->isCompany();

        return [
            'id' => $this->id,
            // Students never see the internal "hold_kiv" status
            'status' => (! $isCompany && $this->status === 'hold_kiv') ? 'pending' : $this->status,
            'cover_note' => $this->cover_note,
            'job_match_percent' => $this->job_match_percent !== null ? (float) $this->job_match_percent : null,
            'assessments_submitted_at' => $this->assessments_submitted_at?->toISOString(),
            'assessments_locked' => $this->areAssessmentsLocked(),
            // Internal notes are only visible to the company
            'company_notes' => $this->when($isCompany, $this->company_notes),
            // Students only see the interview while the status is "interviewing"
            'interview' => $this->when(
                $this->interview_at !== null && ($isCompany || $this->status === 'interviewing'),
                fn() => [
                    'at' => $this->interview_at->toISOString(),
                    'details' => $this->interview_details,
                ]
            ),
            'resume' => $this->resume_path ? ['name' => $this->resume_original_name] : null,

            'job' => $this->whenLoaded('jobVacancy', fn() => [
                'id' => $this->jobVacancy->id,
                'title' => $this->jobVacancy->title,
                'employment_type' => $this->jobVacancy->employment_type,
                'contract_duration' => $this->jobVacancy->contract_duration ? (int) $this->jobVacancy->contract_duration : null,
                'company_name' => $this->jobVacancy->company?->companyProfile?->company_name
                    ?? $this->jobVacancy->company?->name,
                'has_assessment_modules' => (bool) ($this->jobVacancy->relationLoaded('assessmentModules')
                    ? $this->jobVacancy->assessmentModules->isNotEmpty()
                    : $this->jobVacancy->assessmentModules()->exists()),
                'assessment_modules_count' => (int) ($this->jobVacancy->relationLoaded('assessmentModules')
                    ? $this->jobVacancy->assessmentModules->count()
                    : $this->jobVacancy->assessmentModules()->count()),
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
                $this->assessmentResults->map(function ($r) use ($isCompany) {
                    $pivot = $this->jobVacancy?->assessmentModules?->firstWhere('id', $r->assessment_module_id)?->pivot;
                    return [
                        'id' => $r->id,
                        'assessment_module_id' => $r->assessment_module_id,
                        'module_name' => $r->assessmentModule?->name,
                        'pass_threshold' => $r->assessmentModule?->pass_threshold !== null
                            ? (float) $r->assessmentModule->pass_threshold
                            : null,
                        'weight' => $pivot ? (int) $pivot->weight : 1,
                        'is_required' => $pivot ? (bool) $pivot->is_required : true,
                        'assessment_type' => $r->assessmentModule?->assessment_type ?? (!empty($r->assessmentModule?->sop_sequence) ? 'sop_sequence' : 'single_action'),
                        'prediction_confidence' => (float) $r->prediction_confidence,
                        'skillcam_score' => $r->skillcam_score !== null ? (float) $r->skillcam_score : null,
                        'machine_score' => isset($r->raw_result['machine_score']) ? (float) $r->raw_result['machine_score'] : null,
                        'vlm_status' => $r->raw_result['vlm_status'] ?? 'completed',
                        'vlm_quality_score' => isset($r->raw_result['vlm_quality_score']) ? (float) $r->raw_result['vlm_quality_score'] : null,
                        'sop_verification_status' => $r->raw_result['sop_verification_status'] ?? null,
                        'completion_verification_status' => $r->raw_result['completion_verification_status'] ?? null,
                        'completion_verification' => $r->raw_result['completion_verification']
                            ?? ($r->raw_result['ai_evaluation']['completion_verification'] ?? null),
                        'scoring_rubrics' => $r->raw_result['scoring_rubrics'] ?? ($r->raw_result['ai_evaluation']['rubric_scores'] ?? []),
                        'passed' => $r->passed !== null ? (bool) $r->passed : null,
                        'manual_review' => $this->when($isCompany, $r->raw_result['manual_review'] ?? null),
                        'evidence_url' => $r->evidence_path ? url('storage/' . $r->evidence_path) : null,
                        'video_url' => $r->raw_result['video_url'] ?? (!empty($r->raw_result['video_path']) ? url('storage/' . $r->raw_result['video_path']) : null),
                        'timeline' => $r->raw_result['timeline'] ?? [],
                        'sop' => $r->raw_result['sop'] ?? null,
                        'ai_evaluation' => $r->raw_result['ai_evaluation'] ?? null,
                        'completed_at' => $r->completed_at?->toISOString(),
                    ];
                })->values()
            ),

            // Newest first. Students only see events that notified them; the company sees everything
            'timeline' => $this->whenLoaded('events', fn() => $this->timeline($isCompany)),

            'created_at' => $this->created_at?->toISOString(),
        ];
    }

    private function timeline(bool $isCompany): array
    {
        if (! $isCompany) {
            return $this->events->where('notify_student', true)->map(fn($e) => [
                'id' => $e->id,
                'title' => $e->title,
                'message' => $e->message,
                'created_at' => $e->created_at?->toISOString(),
            ])->values()->all();
        }

        return $this->events->map(fn($e) => [
            'id' => $e->id,
            'type' => $e->type,
            'from_status' => $e->from_status,
            'to_status' => $e->to_status,
            'title' => $e->title,
            'message' => $e->message,
            'notify_student' => (bool) $e->notify_student,
            'created_at' => $e->created_at?->toISOString(),
        ])->values()->all();
    }
}
