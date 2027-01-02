<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AssessmentModule extends Model
{
    protected $guarded = [];

    protected $casts = [
        'sop_sequence' => 'array',
        'scoring_rubrics' => 'array',
        'duration_seconds' => 'integer',
        'pass_threshold' => 'float',
    ];

    /**
     * Check if this module uses the Video VLM evaluation engine (Gemini native video).
     */
    public function usesVideoVlm(): bool
    {
        return ($this->evaluation_engine ?? 'teachable_machine') === 'video_vlm';
    }

    public function ownerCompany()
    {
        return $this->belongsTo(User::class, 'owner_company_id');
    }

    public function aiModel()
    {
        return $this->belongsTo(AiModel::class);
    }

    public function jobVacancies()
    {
        return $this->belongsToMany(JobVacancy::class, 'job_assessment_modules')
            ->withPivot('weight', 'is_required')->withTimestamps();
    }
}
