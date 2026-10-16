<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ApplicationAssessmentResult extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'raw_result' => 'array',
            'passed' => 'boolean',
            'completed_at' => 'datetime',
        ];
    }

    public function application()
    {
        return $this->belongsTo(Application::class);
    }
    public function assessmentModule()
    {
        return $this->belongsTo(AssessmentModule::class);
    }
}
