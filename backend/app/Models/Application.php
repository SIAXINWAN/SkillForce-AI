<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Application extends Model
{
    protected $guarded = [];

    public function jobVacancy()
    {
        return $this->belongsTo(JobVacancy::class);
    }
    public function student()
    {
        return $this->belongsTo(User::class, 'student_id');
    }
    public function assessmentResults()
    {
        return $this->hasMany(ApplicationAssessmentResult::class);
    }
    public function worker()
    {
        return $this->hasOne(Worker::class);
    }
    protected function casts(): array
    {
        return [
            'interview_at' => 'datetime',
            'assessments_submitted_at' => 'datetime',
            'skillcam_consent_at' => 'datetime',
        ];
    }

    public function isClosingDatePassed(): bool
    {
        $closingDate = $this->jobVacancy?->closing_date;
        return $closingDate ? $closingDate->copy()->endOfDay()->isPast() : false;
    }

    public function areAssessmentsLocked(): bool
    {
        if ($this->assessments_submitted_at !== null) {
            return true;
        }
        if (in_array($this->status, ['interviewing', 'hired', 'rejected', 'withdrawn'], true)) {
            return true;
        }
        return $this->isClosingDatePassed();
    }

    public function events()
    {
        return $this->hasMany(ApplicationEvent::class);
    }
}
