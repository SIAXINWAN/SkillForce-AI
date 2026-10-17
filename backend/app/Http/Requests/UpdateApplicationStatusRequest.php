<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateApplicationStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'in:pending,shortlisted,interviewing,hold_kiv,hired,rejected'],
            'company_notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
