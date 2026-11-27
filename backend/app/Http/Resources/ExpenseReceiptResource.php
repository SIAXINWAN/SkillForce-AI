<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ExpenseReceiptResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->assignment?->title ?? null,
            'assignment_id' => $this->assignment_id,
            'student_id' => $this->student_id,
            'student_name' => $this->student?->name ?? null,
            'amount' => (float) $this->amount,
            'expense_date' => $this->expense_date->format('Y-m-d'),
            'description' => $this->description,
            'receipt_file' => $this->receipt_file,
            'receipt_file_url' => $this->receipt_file ? url("storage/{$this->receipt_file}") : null,
            'status' => $this->status,
            'company_notes' => $this->company_notes,
            'payment_id' => $this->payment_id,
            'payment_proof_file' => $this->payment?->payment_proof_file,
            'payment_proof_url' => $this->payment?->payment_proof_file ? url("storage/{$this->payment->payment_proof_file}") : null,
            'student_confirmed_at' => $this->student_confirmed_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
