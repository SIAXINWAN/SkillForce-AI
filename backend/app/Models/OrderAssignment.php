<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderAssignment extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['dispatch_date' => 'date', 'submitted_at' => 'datetime'];
    }

    public function clientOrder()
    {
        return $this->belongsTo(ClientOrder::class);
    }

    public function worker()
    {
        return $this->belongsTo(Worker::class);
    }

    public function reviews()
    {
        return $this->hasMany(TaskReview::class);
    }

    public function portfolioEntry()
    {
        return $this->hasOne(PortfolioEntry::class);
    }

    public function progressLogs()
    {
        return $this->hasMany(TaskProgressLog::class);
    }
}
