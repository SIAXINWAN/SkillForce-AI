<?php

namespace App\Http\Resources;

use App\Services\AssessmentMediaUrl;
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
            'qualification_status' => $this->qualificationStatus(),
            'required_assessment_failure' => $this->requiredAssessmentFailure(),
            'assessments_submitted_at' => $this->assessments_submitted_at?->toISOString(),
            'assessments_locked' => $this->areAssessmentsLocked(),
            // Internal notes are only visible to the company
            'company_notes' => $this->when($isCompany, $this->company_notes),
            // Students only see the interview while the status is "interviewing"
            'interview' => $this->when(
                $this->interview_at !== null && ($isCompany || $this->status === 'interviewing'),
                fn () => [
                    'at' => $this->interview_at->toISOString(),
                    'details' => $this->interview_details,
                ]
            ),
            'resume' => $this->resume_path ? ['name' => $this->resume_original_name] : null,

            'job' => $this->whenLoaded('jobVacancy', fn () => [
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

            'student' => $this->whenLoaded('student', fn () => [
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
                fn () => $this->assessmentResults->map(function ($r) use ($isCompany) {
                    $pivot = $this->jobVacancy?->assessmentModules?->firstWhere('id', $r->assessment_module_id)?->pivot;
                    $capturedFrames = $r->raw_result['captured_frames'] ?? [];
                    $frameUrls = [];
                    if (is_array($capturedFrames)) {
                        foreach ($capturedFrames as $index => $frame) {
                            if (! is_array($frame)) {
                                continue;
                            }
                            $url = AssessmentMediaUrl::for($r, 'frame', $index);
                            if ($url) {
                                $frameUrls[] = [
                                    'url' => $url,
                                    'stage' => $frame['stage'] ?? 'Proof',
                                    'time' => $frame['time_sec'] ?? null,
                                ];
                            }
                        }
                    }
                    $aiEvaluation = $r->raw_result['ai_evaluation'] ?? null;
                    if (is_array($aiEvaluation)) {
                        $aiEvaluation['video_url'] = AssessmentMediaUrl::for($r, 'video');
                        $aiEvaluation['keyframe_urls'] = $frameUrls;
                    }

                    return [
                        'id' => $r->id,
                        'assessment_module_id' => $r->assessment_module_id,
                        'module_name' => $r->assessmentModule?->name,
                        'pass_threshold' => $r->assessmentModule?->pass_threshold !== null
                            ? (float) $r->assessmentModule->pass_threshold
                            : null,
                        'weight' => $pivot ? (int) $pivot->weight : 1,
                        'is_required' => $pivot ? (bool) $pivot->is_required : true,
                        'assessment_type' => $r->assessmentModule?->assessment_type ?? (! empty($r->assessmentModule?->sop_sequence) ? 'sop_sequence' : 'single_action'),
                        'prediction_confidence' => (float) $r->prediction_confidence,
                        'skillcam_score' => $r->skillcam_score !== null ? (float) $r->skillcam_score : null,
                        'machine_score' => isset($r->raw_result['machine_score']) ? (float) $r->raw_result['machine_score'] : null,
                        'scoring_diagnostic' => $isCompany ? ($r->raw_result['scoring_diagnostic'] ?? null) : null,
                        'target_action_verification' => $isCompany ? ($r->raw_result['target_action_verification'] ?? null) : null,
                        'target_action_evidence' => $isCompany ? ($r->raw_result['target_action_evidence'] ?? null) : null,
                        'vlm_status' => $r->raw_result['vlm_status'] ?? 'completed',
                        'vlm_quality_score' => isset($r->raw_result['vlm_quality_score']) ? (float) $r->raw_result['vlm_quality_score'] : null,
                        'sop_verification_status' => $r->raw_result['sop_verification_status'] ?? null,
                        'completion_verification_status' => $r->raw_result['completion_verification_status'] ?? null,
                        'completion_verification' => $r->raw_result['completion_verification']
                            ?? ($r->raw_result['ai_evaluation']['completion_verification'] ?? null),
                        'scoring_rubrics' => $r->raw_result['scoring_rubrics'] ?? ($r->raw_result['ai_evaluation']['rubric_scores'] ?? []),
                        'passed' => $r->passed !== null ? (bool) $r->passed : null,
                        'processing_diagnostic' => $this->when($isCompany, function () use ($r) {
                            $raw = $r->raw_result ?? [];
                            $attempts = $raw['attempt_history'] ?? [];
                            $lastAttempt = is_array($attempts) && $attempts !== [] ? end($attempts) : [];
                            $error = $raw['vlm_error'] ?? $raw['pending_review_reason'] ?? $lastAttempt['error'] ?? null;
                            $status = $raw['vlm_status'] ?? null;

                            if (! $error && $status === 'pending_review') {
                                $error = 'AI completed the assessment but could not verify it confidently enough to produce a final score.';
                            }

                            return $status === 'pending_review' || $error ? [
                                'stage' => ($raw['inference_status'] ?? null) === 'failed'
                                    ? 'SkillCam video inference'
                                    : ($error ? 'AI video evaluation' : 'AI verification'),
                                'message' => $error,
                                'failed_at' => $lastAttempt['completed_at'] ?? $r->completed_at?->toISOString(),
                            ] : null;
                        }),
                        'manual_review' => $this->when($isCompany, $r->raw_result['manual_review'] ?? null),
                        'evidence_url' => AssessmentMediaUrl::for($r, 'evidence'),
                        'video_url' => AssessmentMediaUrl::for($r, 'video'),
                        'captured_frames' => $frameUrls,
                        'timeline' => $r->raw_result['timeline'] ?? [],
                        'sop' => $r->raw_result['sop'] ?? null,
                        'ai_evaluation' => $aiEvaluation,
                        'completed_at' => $r->completed_at?->toISOString(),
                    ];
                })->values()
            ),

            // Newest first. Students only see events that notified them; the company sees everything
            'timeline' => $this->whenLoaded('events', fn () => $this->timeline($isCompany)),

            'created_at' => $this->created_at?->toISOString(),
        ];
    }

    private function qualificationStatus(): string
    {
        $this->loadMissing('jobVacancy.assessmentModules', 'assessmentResults');
        $requiredModules = $this->jobVacancy?->assessmentModules
            ?->filter(fn ($module) => (bool) ($module->pivot->is_required ?? false)) ?? collect();

        $hasPending = false;
        foreach ($requiredModules as $module) {
            $result = $this->assessmentResults->firstWhere('assessment_module_id', $module->id);
            if (
                ! $result
                || $result->passed === null
                || in_array($result->raw_result['vlm_status'] ?? null, ['processing', 'pending_review'], true)
            ) {
                $hasPending = true;

                continue;
            }
            if (! $result->passed) {
                return 'not_qualified';
            }
        }

        return $hasPending ? 'pending' : 'qualified';
    }

    private function requiredAssessmentFailure(): ?array
    {
        $this->loadMissing('jobVacancy.assessmentModules', 'assessmentResults.assessmentModule');
        $requiredModules = $this->jobVacancy?->assessmentModules
            ?->filter(fn ($module) => (bool) ($module->pivot->is_required ?? false)) ?? collect();

        foreach ($requiredModules as $module) {
            $result = $this->assessmentResults->firstWhere('assessment_module_id', $module->id);
            if ($result && $result->passed === false) {
                return [
                    'module_name' => $module->name,
                    'reason' => 'This required assessment was not passed. A high overall score does not override the required-assessment gate.',
                ];
            }
        }

        return null;
    }

    private function timeline(bool $isCompany): array
    {
        if (! $isCompany) {
            return $this->events->where('notify_student', true)->map(fn ($e) => [
                'id' => $e->id,
                'title' => $e->title,
                'message' => $e->message,
                'created_at' => $e->created_at?->toISOString(),
            ])->values()->all();
        }

        return $this->events->map(fn ($e) => [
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
