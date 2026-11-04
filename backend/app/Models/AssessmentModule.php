<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AssessmentModule extends Model
{
    protected $guarded = [];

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
