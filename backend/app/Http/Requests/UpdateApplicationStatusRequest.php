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
            // Required when moving to "interviewing" (ISO 8601 with time zone, e.g. 2026-11-01T10:00:00+08:00)
            'interview_at' => ['required_if:status,interviewing', 'nullable', 'date'],
            'interview_details' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
