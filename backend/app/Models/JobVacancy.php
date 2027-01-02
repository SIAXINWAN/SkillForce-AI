<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class JobVacancy extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'closing_date' => 'date',
            'contract_duration' => 'integer',
            'salary_min' => 'float',
            'salary_max' => 'float',
        ];
    }

    public function company()
    {
        return $this->belongsTo(User::class, 'company_id');
    }

    public function assessmentModules()
    {
        return $this->belongsToMany(AssessmentModule::class, 'job_assessment_modules')
            ->withPivot('weight', 'is_required', 'attempt_limit', 'result_policy', 'notify_student_before_retake')
            ->withTimestamps();
    }

    public function applications()
    {
        return $this->hasMany(Application::class);
    }
    // Open jobs that have not passed the closing date and belong to an active company
    public function scopeOpen($query)
    {
        return $query->where('status', 'open')
            ->where(fn ($q) => $q->whereNull('closing_date')->orWhereDate('closing_date', '>=', today()))
            ->whereHas('company', fn ($q) => $q->where('status', 'active'));
    }
}
