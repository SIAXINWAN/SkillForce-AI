<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateReceiptStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'company_notes' => ['required_with:status', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'company_notes.required' => 'Feedback is required when approving or rejecting.',
        ];
    }
}
