<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Worker extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['start_date' => 'date'];
    }

    public function company()
    {
        return $this->belongsTo(User::class, 'company_id');
    }
    public function student()
    {
        return $this->belongsTo(User::class, 'student_id');
    }
    public function application()
    {
        return $this->belongsTo(Application::class);
    }
    public function assignments()
    {
        return $this->hasMany(OrderAssignment::class);
    }
}
