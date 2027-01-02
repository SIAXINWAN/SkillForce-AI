<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TaskProofFile extends Model
{
    protected $guarded = [];

    public function taskProgressLog()
    {
        return $this->belongsTo(TaskProgressLog::class);
    }
}
