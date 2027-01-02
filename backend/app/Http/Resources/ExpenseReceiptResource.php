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
            'company' => $this->whenLoaded('assignment', fn () => [
                'id' => $this->assignment?->worker?->company_id,
                'name' => $this->assignment?->worker?->company?->companyProfile?->company_name
                    ?? $this->assignment?->worker?->company?->name
                    ?? 'Company',
            ]),
            'assignment_id' => $this->assignment_id,
            'student_id' => $this->student_id,
            'student_name' => $this->student?->name ?? null,
            'amount' => (float) $this->amount,
            'expense_date' => $this->expense_date->format('Y-m-d'),
            'description' => $this->description,
            'receipt_file' => $this->receipt_file,
            'receipt_file_url' => null,
            'status' => $this->status,
            'company_notes' => $this->company_notes,
            'payment_id' => $this->payment_id,
            'payment_proof_file' => $this->payment?->payment_proof_file,
            'payment_proof_url' => null,
            'student_confirmed_at' => $this->student_confirmed_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
