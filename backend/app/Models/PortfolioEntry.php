<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PortfolioEntry extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['completed_at' => 'datetime'];
    }

    public function student()
    {
        return $this->belongsTo(User::class, 'student_id');
    }
    public function company()
    {
        return $this->belongsTo(User::class, 'company_id');
    }
    public function orderAssignment()
    {
        return $this->belongsTo(OrderAssignment::class);
    }
}
