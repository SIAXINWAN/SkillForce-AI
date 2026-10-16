<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClientOrder extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['scheduled_date' => 'date', 'deadline' => 'date'];
    }

    public function company()
    {
        return $this->belongsTo(User::class, 'company_id');
    }
    public function assignments()
    {
        return $this->hasMany(OrderAssignment::class);
    }
}
