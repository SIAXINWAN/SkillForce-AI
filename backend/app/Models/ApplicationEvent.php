<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ApplicationEvent extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'notify_student' => 'boolean',
            'notify_company' => 'boolean',
            'read_at' => 'datetime',
            'company_read_at' => 'datetime',
        ];
    }

    public function application()
    {
        return $this->belongsTo(Application::class);
    }
}
