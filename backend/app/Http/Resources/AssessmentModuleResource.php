<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssessmentModuleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'instruction' => $this->instruction,
            'evaluation_scope' => $this->evaluation_scope,
            'duration_seconds' => $this->duration_seconds,
            'pass_threshold' => (float) $this->pass_threshold,
            'status' => $this->status,
            'assessment_type' => $this->assessment_type ?? (!empty($this->sop_sequence) ? 'sop_sequence' : 'single_action'),
            'evaluation_engine' => $this->evaluation_engine ?? 'teachable_machine',
            'target_label' => $this->target_label ?: $this->aiModel?->target_label,
            'scoring_rubrics' => $this->scoring_rubrics ?? [],
            'sop_sequence' => $this->sop_sequence ?? [],
            'attempt_limit' => $this->attempt_limit ?? 'one',
            'result_policy' => $this->attempt_limit === 'many' ? ($this->result_policy ?? 'highest') : null,
            'notify_student_before_retake' => (bool) ($this->notify_student_before_retake ?? false),
            'ai_model' => $this->whenLoaded('aiModel', fn() => $this->aiModel ? [
                'id' => $this->aiModel->id,
                'name' => $this->aiModel->name,
                'target_label' => $this->aiModel->target_label,
                'labels' => $this->aiModel->labels ?? [],
            ] : null),
            'jobs_count' => $this->whenCounted('jobVacancies'),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
