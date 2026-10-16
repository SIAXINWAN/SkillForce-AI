<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudentProfile extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['skills' => 'array'];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
