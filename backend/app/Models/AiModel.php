<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AiModel extends Model
{
    protected $guarded = [];

    public function assessmentModules()
    {
        return $this->hasMany(AssessmentModule::class);
    }
}
