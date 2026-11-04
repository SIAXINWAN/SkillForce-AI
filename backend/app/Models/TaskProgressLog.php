<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TaskProgressLog extends Model
{
    protected $guarded = [];

    public function orderAssignment()
    {
        return $this->belongsTo(OrderAssignment::class);
    }

    public function proofFiles()
    {
        return $this->hasMany(TaskProofFile::class);
    }
}
