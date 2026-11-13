<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AiModel extends Model
{
    protected $guarded = [];

    public function ownerCompany()
    {
        return $this->belongsTo(User::class, 'owner_company_id');
    }

    public function assessmentModules()
    {
        return $this->hasMany(AssessmentModule::class);
    }
}
