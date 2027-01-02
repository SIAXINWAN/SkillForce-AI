<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PayExpenseReceiptsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $receiptsId = $this->input('receipts_id');
        if ($receiptsId !== null && !is_array($receiptsId)) {
            $this->merge(['receipts_id' => [$receiptsId]]);
        }
    }

    public function rules(): array
    {
        return [
            'receipts_id' => ['required', 'array'],
            'receipts_id.*' => ['required', 'integer', 'exists:expense_receipts,id'],
            'payment_proof_file' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ];
    }

    public function messages(): array
    {
        return [
            'receipts_id.required' => 'At least one receipt must be selected.',
            'receipts_id.*.required' => 'Each receipt ID is required.',
            'receipts_id.*.integer' => 'Receipt ID must be a valid integer.',
            'receipts_id.*.exists' => 'One or more receipt IDs do not exist.',
            'payment_proof_file.required' => 'Payment proof file is required.',
            'payment_proof_file.file' => 'Payment proof must be a file.',
            'payment_proof_file.mimes' => 'Payment proof must be an image or PDF.',
            'payment_proof_file.max' => 'Payment proof file size must not exceed 5MB.',
        ];
    }
}
