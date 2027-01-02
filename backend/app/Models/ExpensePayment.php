<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ExpensePayment extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'paid_at' => 'datetime',
        ];
    }

    public function company()
    {
        return $this->belongsTo(User::class, 'company_id');
    }

    public function receipts()
    {
        return $this->hasMany(ExpenseReceipt::class, 'payment_id');
    }
}
